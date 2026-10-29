/**
 * Reproduksi & pengunci BUG-032 (Kraepelin kirim otomatis) — STAGING SAJA,
 * surat DITAHAN, peramban ke dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/kraepelin-kirim-ulang.ts
 * Attempt Kraepelin kotak yang waktunya sudah habis dibuka; `/submit` dijawab
 * 500 selama 8 detik. Kiriman otomatis harus diulang BERJEDA (≤ 4 kali),
 * bukan tiap detak metronom 100 ms.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { startAttempt } from '../../src/lib/candidate-session';
import { BASE } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  const email = `uji-audit.${Date.now()}.kirimulang@contoh.test`;
  const { session, link } = await createTestSession({ testCodes: ['KRAEPELIN_KOTAK'], invitedEmail: email, validForDays: 1, createdById: admin.id });
  const kandidat = await prisma.candidate.create({ data: { fullName: 'UJI-AUDIT — Kirim ulang', email } });
  await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
  id.sesi.push(session.id);
  id.kandidat!.push(kandidat.id);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
  const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
  await startAttempt(attempt.id);
  // milik skrip ini: waktu tes (8 menit) sudah lewat, batas server (11 menit) belum.
  // Layar menghitung waktu terpakai dari `deadlineAt` (durasi − sisa): batasnya
  // digeser sehingga 8,5 menit sudah terpakai.
  const a = await prisma.testAttempt.findUniqueOrThrow({ where: { id: attempt.id }, select: { durationSeconds: true } });
  await prisma.testAttempt.update({
    where: { id: attempt.id },
    data: { startedAt: new Date(Date.now() - 510_000), deadlineAt: new Date(Date.now() + ((a.durationSeconds ?? 660) - 510) * 1000) },
  });

  const peramban = await chromium.launch();
  const page = await peramban.newPage();
  let kirim = 0;
  let gagalkan = true;
  page.on('request', (q) => {
    if (process.env.LACAK && q.url().includes('/api/')) console.log('    →', ((Date.now() / 1000) % 1000).toFixed(1), q.method(), q.url().split('/api/')[1]);
  });
  page.on('console', (m) => { if (process.env.LACAK) console.log('    konsol', m.type(), m.text().slice(0, 100)); });
  await page.route('**/api/candidate/**/submit', async (r) => {
    kirim++;
    if (gagalkan) return r.fulfill({ status: 500, body: '{}' });
    return r.continue();
  });
  await page.goto(`${BASE}${new URL(link).pathname}/test/${attempt.id}`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
  for (let t = 0; t < 120 && kirim === 0; t++) await page.waitForTimeout(500);
  const awal = kirim;
  await page.waitForTimeout(8_000);
  const dalam8 = kirim - awal + 1;
  gagalkan = false;
  // Jeda ulang 2 → 5 → 10 dtk: kiriman ke-4 jatuh ±17 dtk sesudah yang pertama.
  for (let t = 0; t < 60 && !/\/done/.test(page.url()); t++) await page.waitForTimeout(500);
  const url = page.url();
  await peramban.close();
  const ok = dalam8 <= 4 && /\/done/.test(url);
  console.log(`  /submit dikirim ${dalam8}× dalam ±8 dtk saat server 500; sesudah pulih halaman ${/\/done/.test(url) ? 'selesai' : 'belum selesai'}`);
  console.log(`\n  ${ok ? 'sesuai ' : 'BUG    '} kiriman otomatis yang gagal diulang berjeda, lalu berhasil`);
  await prisma.$disconnect();
  process.exit(ok ? 0 : 1);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
