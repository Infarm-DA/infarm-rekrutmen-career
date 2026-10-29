/**
 * Reproduksi & pengunci BUG-024 — STAGING SAJA, surat DITAHAN, peramban ke
 * dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/runner-offline.ts
 * 1. "Mulai test sekarang" saat `/start` putus: harus muncul pesan dan tombol
 *    bisa ditekan lagi — bukan macet tanpa keterangan.
 * 2. DISC, jawaban saat `/answer` putus: pesan "dikirim ulang otomatis" muncul
 *    (sejak BUG-035 jawabannya diulang, bukan cuma diperingatkan).
 * Keduanya tanpa penolakan Promise tak tertangani (pageerror).
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { BASE } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  const email = `uji-audit.${Date.now()}.offline@contoh.test`;
  const { session, link } = await createTestSession({ testCodes: ['DISC'], invitedEmail: email, validForDays: 1, createdById: admin.id });
  const kandidat = await prisma.candidate.create({ data: { fullName: 'UJI-AUDIT — Offline', email } });
  await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
  id.sesi.push(session.id);
  id.kandidat!.push(kandidat.id);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
  const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });

  const peramban = await chromium.launch();
  const page = await peramban.newPage();
  const galat: string[] = [];
  page.on('pageerror', (e) => galat.push(e.message));
  let putusStart = true;
  let putusAnswer = true;
  await page.route('**/api/candidate/**/start', (r) => (putusStart ? r.abort('internetdisconnected') : r.continue()));
  await page.route('**/api/candidate/**/answer', (r) => (putusAnswer ? r.abort('internetdisconnected') : r.continue()));
  await page.goto(`${BASE}${new URL(link).pathname}/test/${attempt.id}`, { waitUntil: 'networkidle', timeout: 180_000 });
  const tombol = page.getByRole('button', { name: /Mulai test sekarang/ });
  await tombol.click({ timeout: 120_000 });
  await page.waitForTimeout(1_500);
  const pesanMulai = await page.getByText(/Gagal memulai test/).count();
  const tombolHidup = await tombol.isEnabled({ timeout: 2_000 }).catch(() => false);
  putusStart = false;
  let pesanJawab = -1; // -1 = tidak bisa diuji: tombol Mulai macet (bug 1)
  if (tombolHidup) {
    await tombol.click();
    await page.getByRole('radio', { name: /^Paling sesuai/ }).first().check({ timeout: 60_000 });
    await page.waitForTimeout(6_000); // dua kegagalan berturut → pesan
    pesanJawab = await page.getByText(/dikirim ulang otomatis/).count();
  }
  putusAnswer = false;
  await peramban.close();

  const hasil = [
    ['pesan saat Mulai gagal', pesanMulai > 0 && tombolHidup, `pesan=${pesanMulai} tombol aktif=${tombolHidup}`],
    ['peringatan saat jawaban gagal tersimpan', pesanJawab > 0, `muncul=${pesanJawab}`],
    ['tanpa penolakan Promise tak tertangani', galat.length === 0, galat.length ? galat.join(' | ').slice(0, 120) : 'tidak ada'],
  ] as const;
  for (const [n, ok, r] of hasil) console.log(`  ${ok ? 'sesuai ' : 'BUG    '} ${n} — ${r}`);
  await prisma.$disconnect();
  process.exit(hasil.every(([, ok]) => ok) ? 0 : 1);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
