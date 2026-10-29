/**
 * Reproduksi & pengunci BUG-035 — STAGING SAJA, surat DITAHAN, peramban ke
 * dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/simpan-offline.ts
 *
 * Untuk CFIT, DISC, PAPI, dan Belbin: kandidat menjawab TIGA soal selagi
 * koneksi putus (peramban offline ±8 detik), lalu tersambung lagi. Ketiga
 * jawaban harus tersimpan di server — dulu dikirim sekali, gagal, dan hilang
 * (E2E 29 Okt 2026: CFIT 47/50). Pesan "dikirim ulang otomatis" harus tampil
 * selama putus, dan tanpa pageerror.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium, devices, type Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { BASE } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};
const tunggu = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const JUMLAH = 3;

let tidakSesuai = 0;
function hasil(nama: string, ok: boolean, rinci: string) {
  if (!ok) tidakSesuai++;
  console.log(`  ${ok ? 'sesuai ' : 'BUG    '} ${nama} — ${rinci}`);
}

/** Menjawab soal ke-i (0-based) di layar; layar sudah di soal pertama. */
const jawab: Record<string, (page: Page, i: number) => Promise<void>> = {
  async DISC(page, i) {
    await page.getByRole('navigation', { name: 'Navigasi blok' }).getByRole('button').nth(i).click();
    const r = page.locator('input[type="radio"]:visible');
    await r.nth(0).check(); // paling sesuai: pernyataan 1
    await r.nth(3).check(); // kurang sesuai: pernyataan 2
  },
  async PAPI(page, i) {
    await page.getByRole('navigation', { name: 'Navigasi soal' }).getByRole('button').nth(i).click();
    await page.locator('button[aria-pressed]:visible').first().click();
  },
  async BELBIN(page, i) {
    await page.getByRole('navigation', { name: 'Navigasi soal' }).getByRole('button').nth(i).click();
    await page.locator('button[aria-label^="10 poin untuk"]:visible').first().click();
  },
  async CFIT(page, i) {
    await page.getByRole('navigation', { name: 'Soal bagian 1' }).getByRole('button').nth(i).click();
    await page.getByRole('button', { name: /^[a-f]$/ }).first().click();
  },
};

function lengkap(kode: string, a: unknown): boolean {
  const x = a as Record<string, unknown>;
  if (kode === 'DISC') return !!x.most && !!x.least;
  if (kode === 'PAPI') return !!x.choice;
  if (kode === 'BELBIN') return Object.values((x.allocations ?? {}) as Record<string, number>).reduce((s, n) => s + n, 0) === 10;
  return Array.isArray(x.pilihan) ? x.pilihan.length > 0 : typeof x.pilihan === 'string';
}

async function satuTes(kode: string, adminId: string) {
  const email = `uji-audit.${Date.now()}.offline-${kode.toLowerCase()}@contoh.test`;
  const { session, link } = await createTestSession({ testCodes: [kode], invitedEmail: email, validForDays: 1, createdById: adminId });
  const kandidat = await prisma.candidate.create({ data: { fullName: `UJI-AUDIT — Simpan offline ${kode}`, email } });
  await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
  id.sesi.push(session.id);
  id.kandidat!.push(kandidat.id);
  simpanId();
  const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });

  const peramban = await chromium.launch();
  const ctx = await peramban.newContext({ ...devices['Pixel 5'], locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  const galat: string[] = [];
  page.on('pageerror', (e) => galat.push(e.message));
  if (process.env.LACAK) {
    page.on('request', (q) => {
      if (q.url().endsWith('/answer')) console.log('    →', ((Date.now() / 1000) % 1000).toFixed(1), q.postData());
    });
    page.on('pageerror', (e) => console.log('    pageerror', e.stack ?? e.message));
  }
  await page.goto(`${BASE}${new URL(link).pathname}/test/${attempt.id}`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByRole('button', { name: /Mulai test sekarang/ }).click({ timeout: 120_000 });
  if (kode === 'CFIT') await page.getByRole('button', { name: /^Mulai bagian 1$/ }).click({ timeout: 120_000 });
  await tunggu(2_000);

  await ctx.setOffline(true);
  for (let i = 0; i < JUMLAH; i++) await jawab[kode](page, i);
  await tunggu(8_000); // dua kegagalan berturut (jeda 2 dtk lalu 5 dtk) → pesan
  const pesan = await page.getByText(/dikirim ulang otomatis/).count();
  await ctx.setOffline(false);

  let tersimpan: { itemNumber: number; answer: unknown }[] = [];
  for (let t = 0; t < 30; t++) {
    tersimpan = await prisma.rawResponse.findMany({
      where: { testAttemptId: attempt.id, itemNumber: { lte: JUMLAH } },
      select: { itemNumber: true, answer: true },
    });
    if (tersimpan.length >= JUMLAH && tersimpan.every((r) => lengkap(kode, r.answer))) break;
    await tunggu(1_000);
  }
  const pesanSesudah = await page.getByText(/dikirim ulang otomatis/).count();
  await peramban.close();

  console.log(`\n${kode}`);
  const utuh = tersimpan.filter((r) => lengkap(kode, r.answer)).length;
  hasil(`${JUMLAH} jawaban saat offline tersimpan setelah tersambung`, utuh === JUMLAH, `${utuh}/${JUMLAH}`);
  hasil('pesan "dikirim ulang otomatis" tampil selama putus, hilang sesudahnya', pesan > 0 && pesanSesudah === 0, `selama=${pesan} sesudah=${pesanSesudah}`);
  hasil('tanpa pageerror', galat.length === 0, galat.length ? galat.join(' | ').slice(0, 120) : 'tidak ada');
}

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  for (const kode of (process.env.KODE ?? 'CFIT,DISC,PAPI,BELBIN').split(',')) await satuTes(kode, admin.id);
  console.log(`\nid dicatat di ${BERKAS_ID}`);
  console.log(tidakSesuai ? `\n${tidakSesuai} pemeriksaan TIDAK SESUAI.` : '\nSemua sesuai.');
  await prisma.$disconnect();
  process.exit(tidakSesuai ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
