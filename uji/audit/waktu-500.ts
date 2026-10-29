/**
 * Reproduksi & pengunci BUG-002 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * peramban sungguhan ke `npm run dev:staging`.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/waktu-500.ts
 *
 * Server Next dinyalakan DI DALAM proses ini (`next({ dev: true })`) di
 * 127.0.0.1:3210 dengan folder build sendiri (.next-audit), dan ikut mati saat
 * skripnya selesai — tidak ada server yang tertinggal, dan tidak berebut folder
 * build dengan `dev:staging` yang mungkin sedang menyala. UJI_BASE = pakai
 * server yang sudah ada.
 *
 * Untuk tiap runner: sesi uji "UJI-AUDIT —" dengan profil sudah lengkap, tekan
 * "Mulai test sekarang", lalu route `/time` dipaksa menjawab galat:
 *   1. SEKALI 500  → tes TIDAK boleh berakhir di layar.
 *   2. TERUS 500   → tetap tidak berakhir, dan pesan koneksi tampil.
 *   3. 403         → BOLEH berakhir: itu jawaban definitif server.
 * Keluar 1 kalau ada yang menyimpang. Id dicatat untuk `uji/audit/bersihkan.ts`.
 */
import '../../scripts/_staging-env';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium, type Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { suratDitahan } from '../../src/lib/env';

const PORT = 3210;
const BASE = process.env.UJI_BASE ?? `http://127.0.0.1:${PORT}`;
const BERKAS_ID = 'uji/hasil/audit-ids.json';
const KODE = (process.env.KODE ?? 'DISC,PAPI,BELBIN,KRAEPELIN_KOTAK,CFIT').split(',');
const PESAN_KONEKSI = /koneksi ke server terganggu/i;

type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.kandidat ??= [];
function simpanId() {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
}

let menyimpang = 0;
function hasil(nama: string, ok: boolean, rinci: string) {
  if (!ok) menyimpang++;
  console.log(`  ${ok ? 'sesuai ' : 'BUG    '} ${nama} — ${rinci}`);
}

async function siapkanSesi(kode: string, label: string) {
  const hrd = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  const email = `uji-audit.${Date.now()}.${label}@contoh.test`;
  const { session, link } = await createTestSession({ testCodes: [kode], invitedEmail: email, validForDays: 1, createdById: hrd.id });
  const kandidat = await prisma.candidate.create({ data: { fullName: `UJI-AUDIT — ${kode} ${label}`, email } });
  await prisma.testSession.update({ where: { id: session.id }, data: { candidateId: kandidat.id, status: 'PROFILE_COMPLETED' } });
  id.sesi.push(session.id);
  id.kandidat!.push(kandidat.id);
  simpanId();
  const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: session.id } });
  return { jalur: `${new URL(link).pathname}/test/${attempt.id}` };
}

/** Membuka tes, menekan Mulai, lalu memasang galat pada `/time` sesuai skenario. */
async function jalankan(page: Page, jalur: string, galat: (ke: number) => number | null, tungguMs: number) {
  let ke = 0;
  await page.route('**/api/candidate/**/time', async (r) => {
    ke++;
    const status = galat(ke);
    if (status === null) return r.continue();
    return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ message: 'uji' }) });
  });
  await page.goto(BASE + jalur, { waitUntil: 'networkidle', timeout: 180_000 });
  // Mode dev: klik sebelum React terhidrasi tidak berbuat apa pun. Ulangi
  // sampai route `start` benar-benar menjawab.
  const tombol = page.getByRole('button', { name: /Mulai test sekarang/ });
  for (let i = 0; ; i++) {
    const mulai = page.waitForResponse((r) => r.url().endsWith('/start') && r.request().method() === 'POST', { timeout: 10_000 });
    await tombol.click({ timeout: 120_000 }).catch(() => undefined);
    if (await mulai.then(() => true, () => false)) break;
    if (i >= 5) throw new Error(`"Mulai" tidak pernah sampai ke server: ${jalur}`);
  }
  await page.waitForTimeout(tungguMs);
  return { berakhir: page.url().includes('/done'), dipanggil: ke };
}

async function nyalakanServer() {
  if (process.env.UJI_BASE) return null;
  process.env.NEXT_DIST_DIR = '.next-audit';
  process.env.APP_BASE_URL = BASE;
  process.env.NEXTAUTH_URL = BASE;
  process.env.SURAT_UJI_BERKAS = 'uji/hasil/surat-audit.jsonl';
  const { default: next } = await import('next');
  const app = next({ dev: true, dir: process.cwd(), hostname: '127.0.0.1', port: PORT });
  await app.prepare();
  const handle = app.getRequestHandler();
  const server = createServer((q, r) => void handle(q, r));
  await new Promise<void>((ok) => server.listen(PORT, '127.0.0.1', ok));
  console.log(`server uji di ${BASE} (dalam proses, .next-audit)`);
  return server;
}

async function main() {
  if (!suratDitahan()) throw new Error('Surat staging TIDAK ditahan — berhenti sebelum menulis apa pun.');
  const server = await nyalakanServer();
  const peramban = await chromium.launch();
  for (const kode of KODE) {
    console.log(`\n${kode}`);
    for (const [label, galat, tunggu] of [
      ['sekali500', (k: number) => (k === 1 ? 500 : null), 8_000],
      ['terus500', () => 500, 12_000],
      ['403', () => 403, 8_000],
    ] as const) {
      const { jalur } = await siapkanSesi(kode, label);
      const page = await peramban.newPage();
      try {
        const r = await jalankan(page, jalur, galat, tunggu);
        if (label === 'sekali500') hasil('500 sekali tidak mengakhiri tes', !r.berakhir, `berakhir=${r.berakhir}, /time dipanggil ${r.dipanggil}×`);
        if (label === 'terus500') {
          const pesan = await page.getByText(PESAN_KONEKSI).count();
          hasil('500 terus: tes tetap berjalan', !r.berakhir, `berakhir=${r.berakhir}, /time dipanggil ${r.dipanggil}×`);
          hasil('500 terus: pesan koneksi tampil', r.berakhir || pesan > 0, `pesan koneksi ${pesan > 0 ? 'tampil' : 'TIDAK tampil'}`);
        }
        if (label === '403') hasil('403 mengakhiri tes (definitif)', r.berakhir, `berakhir=${r.berakhir}`);
      } finally {
        await page.close();
      }
    }
  }
  await peramban.close();
  server?.close();
  console.log(menyimpang ? `\n${menyimpang} pemeriksaan MENYIMPANG.` : '\nSemua sesuai.');
  await prisma.$disconnect();
  process.exit(menyimpang ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
