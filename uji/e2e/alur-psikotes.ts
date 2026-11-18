/**
 * E2E alur PSIKOTES saja — STAGING SAJA, surat DIALIHKAN ke infarmdataanalyst@gmail.com.
 *
 *   npm run dev:staging              # terminal lain, .env.staging
 *   npx tsx uji/e2e/alur-psikotes.ts
 *   npm run uji:e2e:bersihkan -- --hapus
 *
 *   1. HRD login lewat formulir.
 *   2. Lowongan uji (5 psikotes aktif, tanpa prescreening) + kandidat Ketik manual → Lolos CV.
 *   3. "Kirim link psikotes" lewat email DIKLIK DUA KALI serentak → 1 sesi, 1 surat.
 *   4. Kandidat (ponsel): PAPI, DISC, Belbin lewat API kandidat; CFIT & Kraepelin
 *      lewat LAYAR dengan koneksi putus sesaat di tengah masing-masing.
 *   5. Hasil kelima tes terhitung dan tampil di Progress rekrutmen (Tinjau hasil).
 *   6. Surat: semua dialihkan ke alamat uji, total < 30. Konsol & log server bersih.
 */
import { pastikanStaging, ALAMAT_ALIHAN_UJI } from '../audit/_pengaman';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { hash } from 'bcryptjs';
import { chromium, devices, request, type APIRequestContext, type Browser, type Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { BASE, BERKAS_SURAT } from '../audit/_server';

// Keluaran tiap lari di folder BERTANGGAL sendiri (16 November 2026) — dulu selalu
// uji/hasil/e2e-psikotes, dan laporan lari sebelumnya tertimpa.
const KELUAR =
  process.env.E2E_KELUAR ?? `uji/hasil/e2e-psikotes-${new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '')}`;
const BERKAS_ID = process.env.UJI_BERKAS_ID ?? 'uji/hasil/e2e-ids.json';
const LOG_SERVER = process.env.E2E_LOG_SERVER ?? 'uji/hasil/dev-staging-e2e.log';
const AWALAN = 'UJI-AUDIT —';
const STAMP = Date.now().toString(36);
const surel = (l: string) => `uji-audit.e2e.${STAMP}.${l}@contoh.test`;

type Id = { lamaran: string[]; sesi: string[]; kandidat: string[]; hrd: string[]; penilai: string[]; lowongan: string[] };
const id: Id = existsSync(BERKAS_ID)
  ? { lamaran: [], sesi: [], kandidat: [], hrd: [], penilai: [], lowongan: [], ...JSON.parse(readFileSync(BERKAS_ID, 'utf8')) }
  : { lamaran: [], sesi: [], kandidat: [], hrd: [], penilai: [], lowongan: [] };
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};
const hasil: { n: string; ok: boolean; r: string }[] = [];
function periksa(n: string, ok: boolean, r = '') {
  hasil.push({ n, ok, r });
  console.log(`  ${ok ? 'sesuai ' : 'GAGAL  '} ${n}${r ? ` — ${r}` : ''}`);
  return ok;
}
const tunggu = (ms: number) => new Promise((ok) => setTimeout(ok, Math.max(0, ms)));
const galatKonsol: string[] = [];
const DISENGAJA = /Failed to fetch|ERR_INTERNET_DISCONNECTED|net::ERR_|NetworkError/i;
function pantau(page: Page, label: string) {
  page.on('console', (m) => {
    if (m.type() !== 'error' || DISENGAJA.test(m.text())) return;
    // Keputusan pemilik 18/11: HANYA "Permissions policy violation" dari iframe
    // pemutar YouTube (bukan dari aplikasi) yang diabaikan; dicatat di log.
    const asal = m.location().url ?? '';
    if (/^Permissions policy violation/.test(m.text()) && /^https:\/\/(www\.)?youtube(-nocookie)?\.com\//.test(asal)) {
      console.log(`  (diabaikan, iframe YouTube) ${m.text().slice(0, 120)} @ ${asal.slice(0, 80)}`);
      return;
    }
    galatKonsol.push(`[${label}] ${m.text().slice(0, 200)}${asal ? ` @ ${asal.slice(0, 80)}` : ''}`);
  });
  page.on('pageerror', (e) => {
    if (!DISENGAJA.test(e.message)) galatKonsol.push(`[${label}] pageerror ${e.message.slice(0, 200)}`);
  });
}
async function kirim<T = Record<string, unknown>>(api: APIRequestContext, url: string, badan: unknown, harap = 200) {
  const r = await api.post(url, { data: badan as Record<string, unknown>, timeout: 90_000 });
  const teks = await r.text();
  if (r.status() !== harap) throw new Error(`${url} → ${r.status()} ${teks.slice(0, 240)}`);
  return JSON.parse(teks || '{}') as T;
}
type Surat = { waktu: string; mode: string; tujuanAsli: string[]; dikirimKe: string | null; perihal: string; teks: string };
const ukuranAwalSurat = existsSync(BERKAS_SURAT) ? statSync(BERKAS_SURAT).size : 0;
const suratPutaran = (): Surat[] =>
  existsSync(BERKAS_SURAT)
    ? readFileSync(BERKAS_SURAT).subarray(ukuranAwalSurat).toString('utf8').split('\n').filter(Boolean).map((b) => JSON.parse(b) as Surat)
    : [];
const tokenDari = (link: string) => link.split('/t/')[1].split(/[?#]/)[0];

async function masukLayar(browser: Browser, email: string, sandi: string) {
  const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  pantau(page, 'hrd');
  await page.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(sandi);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await page.waitForURL(/\/hrd(\/)?$/, { timeout: 120_000 });
  return { ctx, page };
}

/** CFIT di layar ponsel: semua bagian, koneksi putus ±5 dtk di tengah bagian 1. */
async function cfitDiLayar(browser: Browser, link: string, attemptId: string, cfg: { bagian: { nomor: number; jumlahJawaban?: number }[] }) {
  const ctx = await browser.newContext({ ...devices['Pixel 5'], locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  pantau(page, 'kandidat-cfit');
  await page.goto(`${BASE}${new URL(link).pathname}/test/${attemptId}`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByRole('button', { name: /Mulai tes sekarang/ }).click({ timeout: 120_000 });
  let putus = false;
  for (const b of cfg.bagian) {
    await page.getByRole('button', { name: new RegExp(`^Mulai bagian ${b.nomor}$`) }).click({ timeout: 120_000 });
    const nav = page.getByRole('navigation', { name: `Soal bagian ${b.nomor}` }).getByRole('button');
    await nav.first().waitFor({ timeout: 60_000 });
    const n = await nav.count();
    for (let i = 0; i < n; i++) {
      if (!putus && b.nomor === 1 && i === Math.floor(n / 2)) {
        putus = true;
        await ctx.setOffline(true);
      }
      await nav.nth(i).click();
      const opsi = page.getByRole('button', { name: /^[a-f]$/ });
      for (let k = 0; k < (b.jumlahJawaban ?? 1); k++) await opsi.nth(k).click();
      if (putus && b.nomor === 1 && i === Math.floor(n / 2) + 2) {
        await tunggu(1_000);
        await ctx.setOffline(false);
      }
    }
    await page.screenshot({ path: `${KELUAR}/cfit-bagian-${b.nomor}.png`, fullPage: true });
    const terakhir = b.nomor === cfg.bagian[cfg.bagian.length - 1].nomor;
    if (!terakhir) {
      await page.getByRole('button', { name: new RegExp(`^Lanjut ke bagian ${b.nomor + 1}$`) }).click();
      await page.getByRole('button', { name: new RegExp(`^Ya, lanjut ke bagian ${b.nomor + 1}$`) }).click();
    } else {
      await page.getByRole('button', { name: /^Kirim jawaban$/ }).click();
      await page.getByRole('button', { name: /^Ya, kirim jawaban$/ }).click();
    }
  }
  for (let t = 0; t < 60 && !/\/done/.test(page.url()); t++) await tunggu(1_000);
  const selesai = /\/done/.test(page.url());
  await ctx.close();
  const jawaban = await prisma.rawResponse.count({ where: { testAttemptId: attemptId } });
  const soal = await prisma.testItem.count({ where: { testDefinition: { attempts: { some: { id: attemptId } } }, isActive: true } });
  periksa('CFIT di layar selesai (koneksi putus sesaat di bagian 1)', selesai, page.url().split('?')[0].slice(-40));
  periksa('CFIT: setiap soal terjawab tersimpan', jawaban === soal, `${jawaban}/${soal}`);
}

/** Kraepelin di layar ponsel, 8 menit, koneksi putus ±6 dtk di detik ke-60. */
async function kraepelinDiLayar(browser: Browser, link: string, attemptId: string) {
  const ctx = await browser.newContext({ ...devices['Pixel 5'], locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  pantau(page, 'kandidat-kraepelin');
  await page.goto(`${BASE}${new URL(link).pathname}/test/${attemptId}`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByRole('button', { name: /Mulai tes sekarang/ }).click({ timeout: 120_000 });
  const pindah = page.getByRole('button', { name: /^PINDAH$/i });
  await pindah.waitFor({ timeout: 60_000 });
  await page.screenshot({ path: `${KELUAR}/kraepelin-ponsel.png`, fullPage: true });
  const mulai = Date.now();
  let putus = false;
  while (Date.now() - mulai < 8 * 60_000 + 20_000 && !/\/done/.test(page.url())) {
    const d = (Date.now() - mulai) / 1000;
    if (!putus && d > 60) {
      putus = true;
      await ctx.setOffline(true);
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press(String(i)).catch(() => undefined);
        await tunggu(1_000);
      }
      await ctx.setOffline(false);
      continue;
    }
    if (d > 2 && Math.floor(d / 15) > Math.floor((d - 2) / 15)) await pindah.click().catch(() => undefined);
    else await page.keyboard.press(String(Math.floor(Math.random() * 10))).catch(() => undefined);
    await tunggu(2_000);
  }
  for (let t = 0; t < 60 && !/\/done/.test(page.url()); t++) await tunggu(1_000);
  const selesai = /\/done/.test(page.url());
  await ctx.close();
  const baris = await prisma.rawResponse.findMany({ where: { testAttemptId: attemptId }, select: { itemNumber: true }, orderBy: { itemNumber: 'asc' } });
  periksa('Kraepelin di layar selesai sendiri saat waktu habis', selesai);
  periksa('Kraepelin: jawaban urut tanpa celah walau koneksi putus', baris.length > 0 && baris.every((b, i) => b.itemNumber === i + 1), `${baris.length} soal`);
}

async function main() {
  await pastikanStaging({ server: BASE, surat: 'ALIHKAN' });
  mkdirSync(KELUAR, { recursive: true });
  const ukuranAwalLog = existsSync(LOG_SERVER) ? statSync(LOG_SERVER).size : 0;
  const t0 = Date.now();
  const browser = await chromium.launch();

  console.log('\n1. HRD login');
  const sandi = `E2E-${STAMP}-Aman!`;
  const akun = await prisma.hrdUser.create({
    data: { email: surel('hrd'), name: `${AWALAN} HRD E2E`, role: 'ADMIN', passwordHash: await hash(sandi, 12), isActive: true },
  });
  id.hrd.push(akun.id);
  simpanId();
  const layar = await masukLayar(browser, akun.email, sandi);
  periksa('login lewat formulir', true, layar.page.url());
  const hrd = await request.newContext({ baseURL: BASE, storageState: await layar.ctx.storageState() });

  console.log('\n2. Lowongan uji + kandidat → Lolos CV');
  const aktif = (await prisma.testDefinition.findMany({ where: { isActive: true }, select: { code: true } })).map((t) => t.code);
  const posisi = `${AWALAN} E2E Psikotes ${STAMP}`;
  const L = (await kirim<{ posisi: { id: string } }>(hrd, '/api/hrd/lowongan', { jabatan: 'Staff', posisi })).posisi;
  id.lowongan.push(L.id);
  simpanId();
  const diubah = async () => (await prisma.position.findUniqueOrThrow({ where: { id: L.id }, select: { updatedAt: true } })).updatedAt.toISOString();
  await kirim(hrd, `/api/hrd/lowongan/${L.id}`, { action: 'PAKET', testCodes: aktif, diubahPada: await diubah() });
  periksa('paket tes lowongan = seluruh psikotes aktif', aktif.length >= 5, aktif.join(', '));
  const K = { nama: `${AWALAN} Kandidat Psikotes`, email: surel('kandidat') };
  const lam = await kirim<{ id: string }>(hrd, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: K.nama, applicantEmail: K.email, phone: '081234567890', positionId: L.id, tahap: 'BELUM_SCREENING', paksa: true,
  });
  id.lamaran.push(lam.id);
  simpanId();
  await kirim(hrd, `/api/hrd/lamaran/${lam.id}`, { action: 'LOLOS_CV', positionId: L.id });
  const tab = await bacaTabSatuLamaran(lam.id);
  periksa('tanpa prescreening, Lolos CV langsung ke Psikotes', tab?.tab === 'PSIKOTES', String(tab?.tab));

  console.log('\n3. Kirim link psikotes lewat email — diklik dua kali serentak');
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
  const badan = { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId: lam.id, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi };
  const dua = await Promise.all([hrd.post('/api/hrd/kiriman', { data: badan }), hrd.post('/api/hrd/kiriman', { data: badan })]);
  await tunggu(2_000);
  const sesi = await prisma.testSession.findMany({ where: { invitedEmail: K.email }, select: { id: true } });
  id.sesi.push(...sesi.map((s) => s.id));
  simpanId();
  const suratK = () => suratPutaran().filter((s) => s.tujuanAsli.some((t) => t.toLowerCase() === K.email));
  periksa('dua klik → tepat 1 sesi tes', sesi.length === 1, `${sesi.length} sesi · status ${dua.map((d) => d.status()).join(',')}`);
  periksa('dua klik → tepat 1 surat undangan', suratK().length === 1, `${suratK().length} surat`);
  const link = suratK().at(-1)!.teks.match(/https?:\/\/[^\s)>"]+\/t\/[^\s)>"]+/)![0];
  periksa('tautan di surat terbuka', (await fetch(link)).status === 200);
  const sesiId = sesi[0].id;

  console.log('\n4. Kandidat mengerjakan semua tes');
  const anon = await request.newContext({ baseURL: BASE });
  await kirim(anon, `/api/candidate/${tokenDari(link)}/profile`, {
    fullName: K.nama, email: K.email, phone: '081234567890', birthDate: '1998-01-01', gender: 'FEMALE',
    address: '', major: '', positionApplied: '', lastEducation: 'S1/D4', lastEducationLainnya: '',
  });
  const c = await prisma.testSession.findUniqueOrThrow({ where: { id: sesiId }, select: { candidateId: true } });
  if (c.candidateId) id.kandidat.push(c.candidateId);
  simpanId();
  const attempts = await prisma.testAttempt.findMany({
    where: { testSessionId: sesiId },
    orderBy: { sequence: 'asc' },
    select: { id: true, testDefinitionId: true, testDefinition: { select: { code: true, config: true } } },
  });
  const api = `/api/candidate/${tokenDari(link)}`;
  for (const a of attempts) {
    const kode = a.testDefinition.code;
    if (kode === 'CFIT') {
      await cfitDiLayar(browser, link, a.id, a.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] });
      continue;
    }
    if (kode === 'KRAEPELIN_KOTAK') {
      await kraepelinDiLayar(browser, link, a.id);
      continue;
    }
    const soal = await prisma.testItem.findMany({
      where: { testDefinitionId: a.testDefinitionId, isActive: true },
      orderBy: { itemNumber: 'asc' },
      select: { id: true, itemNumber: true, options: { select: { optionKey: true }, orderBy: { optionKey: 'asc' } } },
    });
    await kirim(anon, `${api}/attempt/${a.id}/start`, {});
    const jawab = (s: (typeof soal)[number]) => {
      const o = s.options.map((x) => x.optionKey);
      const answer =
        kode === 'PAPI' ? { choice: o[s.itemNumber % 2] }
        : kode === 'DISC' ? { most: o[0], least: o[o.length - 1] }
        : { allocations: { [o[0]]: 4, [o[1]]: 3, [o[2]]: 2, [o[3]]: 1 } };
      return kirim(anon, `${api}/attempt/${a.id}/answer`, { testItemId: s.id, answer, timeSpentMs: 800 });
    };
    let i = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < soal.length) await jawab(soal[i++]); }));
    await kirim(anon, `${api}/attempt/${a.id}/submit`, {});
    periksa(`${kode} selesai`, true, `${soal.length} soal`);
  }

  console.log('\n5. Hasil di Progress rekrutmen');
  let terhitung = 0;
  for (let t = 0; t < 60; t++) {
    terhitung = await prisma.testResult.count({ where: { testAttempt: { testSessionId: sesiId }, status: 'CALCULATED' } });
    if (terhitung >= attempts.length) break;
    await tunggu(3_000);
  }
  periksa('semua hasil terhitung', terhitung === attempts.length, `${terhitung}/${attempts.length}`);
  const { page } = layar;
  await page.goto(`${BASE}/hrd/lamaran?tab=PSIKOTES&posisi=${L.id}`, { waitUntil: 'networkidle', timeout: 180_000 });
  const baris = page.getByRole('row', { name: new RegExp(K.nama) });
  // Ditunggu, bukan dibaca seketika (16 November 2026 — pola yang sama gagal di alur-lengkap).
  const tampak = (l: { waitFor: (o: { state: 'visible'; timeout: number }) => Promise<void> }) =>
    l.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
  periksa('kandidat tampil di tab Psikotes', await tampak(baris));
  await page.screenshot({ path: `${KELUAR}/progress-psikotes.png`, fullPage: true });
  await baris.getByRole('button', { name: /Tinjau hasil/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ timeout: 60_000 });
  // next dev di laptop lambat: tunggu sampai isinya termuat, bukan jeda tetap.
  await dialog.getByText(/Membaca hasil/).waitFor({ state: 'detached', timeout: 120_000 }).catch(() => undefined);
  for (const nama of ['PAPI', 'DISC', 'Belbin', 'Kraepelin', 'CFIT']) {
    periksa(`Tinjau hasil memuat ${nama}`, await tampak(dialog.getByText(new RegExp(nama)).first()));
  }
  await page.screenshot({ path: `${KELUAR}/tinjau-hasil.png`, fullPage: true });
  await layar.ctx.close();
  await browser.close();

  console.log('\n6. Surat, konsol, server');
  const semua = suratPutaran();
  periksa(`semua surat dialihkan ke ${ALAMAT_ALIHAN_UJI}`, semua.every((s) => s.mode === 'ALIHKAN' && (s.dikirimKe ?? '').toLowerCase() === ALAMAT_ALIHAN_UJI), `${semua.length} surat`);
  periksa('total surat < 30', semua.length < 30, `${semua.length}`);
  periksa('konsol peramban tanpa galat', galatKonsol.length === 0, galatKonsol.slice(0, 4).join(' | '));
  const log = existsSync(LOG_SERVER) ? readFileSync(LOG_SERVER).subarray(ukuranAwalLog).toString('utf8') : '';
  const galatServer = log.split('\n').filter((b) => /⨯|Unhandled|Error:|PrismaClient/i.test(b) && !/\[mailer:staging\]/.test(b));
  periksa('log server tanpa galat', galatServer.length === 0, galatServer.slice(0, 4).join(' | ').slice(0, 400));

  const gagal = hasil.filter((h) => !h.ok);
  const wib = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3_600_000).toISOString().slice(0, 19).replace('T', ' ');
  writeFileSync(`${KELUAR}/laporan.json`, JSON.stringify({ STAMP, menit: ((Date.now() - t0) / 60_000).toFixed(1), hasil, galatKonsol, galatServer }, null, 2));
  writeFileSync(`${KELUAR}/surat.md`, [`| Waktu (WIB) | Perihal | Tujuan asli | Dikirim ke |`, '|---|---|---|---|', ...semua.map((s) => `| ${wib(s.waktu)} | ${s.perihal} | ${s.tujuanAsli.join(', ')} | ${s.dikirimKe} |`)].join('\n'));
  console.log(`\n${hasil.length - gagal.length} sesuai, ${gagal.length} gagal · ${semua.length} surat · ${((Date.now() - t0) / 60_000).toFixed(1)} menit`);
  await prisma.$disconnect();
  process.exit(gagal.length ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
