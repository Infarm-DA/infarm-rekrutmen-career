/**
 * Uji ujung ke ujung — STAGING SAJA, surat DIALIHKAN ke infarmdataanalyst@gmail.com
 * (aturan pemilik 29 Oktober 2026; tidak ada satu pun surat ke alamat lain).
 *
 *   npm run dev:staging                                   # terminal lain, .env.staging
 *   npm run uji:e2e
 *   npm run uji:e2e:bersihkan -- --hapus
 *
 * Satu putaran (±20 menit, Kraepelin 8 menit sungguhan):
 *   1. HRD: login lewat formulir, 5 password salah → ditahan (BUG-007), keluar.
 *   2. Lowongan uji "UJI-AUDIT — E2E …": 5 psikotes + prescreening lewat
 *      aplikasi + tes teknis + 1 user pewawancara (route yang sama dengan layar).
 *   3. Lamaran dari semua jalur: Ketik manual (K1, K3), impor CSV Glints (K2),
 *      Tarik email (dijalankan; isinya milik kotak uji, tidak diproses).
 *   4. K1: Lolos CV → prescreening email → kandidat menjawab /s/ → Lanjut →
 *      link psikotes email → kandidat (ponsel) mengerjakan SEMUA tes: PAPI,
 *      DISC, Belbin, CFIT lewat API kandidat; Kraepelin kotak lewat LAYAR
 *      dengan koneksi putus sesaat (BUG-023) → hasil.
 *   5. Tambah waktu: PAPI boleh, CFIT & Kraepelin ditolak (BUG-010).
 *   6. Progress rekrutmen & Tinjau hasil di layar → tes teknis (link /t/ yang sama, alur gabung) → keputusan →
 *      interview (email) → hasil interview → penawaran → bergabung.
 *   7. K2: Tidak lolos dari Inbox, diklik dua kali → TEPAT satu surat.
 *   8. Setiap surat: dialihkan ke alamat uji, tujuan aslinya benar, tautannya
 *      terbuka; total < 30. Konsol peramban & log server tanpa galat.
 * Laporan: uji/hasil/e2e-<WIB>/laporan.json + tangkapan layar. Daftar surat untuk
 * dicocokkan di Gmail: uji/hasil/e2e-<WIB>/surat.md.
 */
import { pastikanStaging, ALAMAT_ALIHAN_UJI } from '../audit/_pengaman';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { hash } from 'bcryptjs';
import { chromium, devices, request, type APIRequestContext, type Browser, type Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { PESAN_LOGIN_DITAHAN } from '../../src/lib/batas-login';
import { BASE, BERKAS_SURAT } from '../audit/_server';
import { buatForm, simpanDrafForm, terbitkanForm } from '../../src/lib/screening-store';
import type { PertanyaanDraf } from '../../src/lib/screening';

const AWALAN = 'UJI-AUDIT —';
const STAMP = Date.now().toString(36);
/**
 * Keluaran tiap lari di folder BERTANGGAL sendiri (16 November 2026): dulu selalu
 * uji/hasil/e2e, dan laporan.json / surat.md / tangkapan layar lari sebelumnya
 * tertimpa. `E2E_KELUAR` untuk memilih folder lain.
 */
const KELUAR =
  process.env.E2E_KELUAR ?? `uji/hasil/e2e-${new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '')}`;
const BERKAS_ID = process.env.UJI_BERKAS_ID ?? 'uji/hasil/e2e-ids.json';
const LOG_SERVER = process.env.E2E_LOG_SERVER ?? 'uji/hasil/dev-staging-e2e.log';
const surel = (label: string) => `uji-audit.e2e.${STAMP}.${label}@contoh.test`;
const BATAS_SURAT = 30;

type Id = { lamaran: string[]; sesi: string[]; kandidat: string[]; hrd: string[]; penilai: string[]; lowongan: string[]; form: string[] };
const id: Id = existsSync(BERKAS_ID)
  ? { kandidat: [], hrd: [], penilai: [], lowongan: [], form: [], ...JSON.parse(readFileSync(BERKAS_ID, 'utf8')) }
  : { lamaran: [], sesi: [], kandidat: [], hrd: [], penilai: [], lowongan: [], form: [] };
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};

// ── Catatan hasil ───────────────────────────────────────────────────────────
type Butir = { langkah: string; ok: boolean; rinci: string };
const hasil: Butir[] = [];
let langkahKini = '';
function periksa(nama: string, ok: boolean, rinci = '') {
  hasil.push({ langkah: `${langkahKini} · ${nama}`, ok, rinci });
  console.log(`  ${ok ? 'sesuai ' : 'GAGAL  '} ${nama}${rinci ? ` — ${rinci}` : ''}`);
  return ok;
}
function langkah(judul: string) {
  langkahKini = judul;
  console.log(`\n${judul}`);
}
const tunggu = (ms: number) => new Promise((ok) => setTimeout(ok, Math.max(0, ms)));

// ── Galat konsol & halaman ──────────────────────────────────────────────────
const galatKonsol: string[] = [];
/** Galat yang memang disengaja uji ini (koneksi diputus). */
const DISENGAJA = /Failed to fetch|ERR_INTERNET_DISCONNECTED|net::ERR_|Load failed|NetworkError/i;
function pantau(page: Page, label: string) {
  page.on('console', (m) => {
    // Langkah 1 SENGAJA memasukkan password salah: 401 dari halaman login itu
    // yang diuji (BUG-007), bukan galat (16 November 2026).
    if (label === 'hrd-login' && /status of 401/.test(m.text())) return;
    if (m.type() === 'error' && !DISENGAJA.test(m.text())) galatKonsol.push(`[${label}] ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => {
    if (!DISENGAJA.test(e.message)) galatKonsol.push(`[${label}] pageerror ${e.message.slice(0, 200)}`);
  });
}

// ── HTTP (route & badan yang sama dengan layar) ─────────────────────────────
async function kirim<T = Record<string, unknown>>(api: APIRequestContext, url: string, badan: unknown, harap = 200) {
  const r = await api.post(url, { data: badan as Record<string, unknown>, timeout: 90_000 });
  const teks = await r.text();
  let isi: unknown = {};
  try {
    isi = JSON.parse(teks);
  } catch {
    isi = { mentah: teks.slice(0, 200) };
  }
  if (r.status() !== harap) throw new Error(`${url} ${JSON.stringify(badan).slice(0, 120)} → ${r.status()} ${teks.slice(0, 240)}`);
  return isi as T & { message?: string };
}
async function status(api: APIRequestContext, url: string, badan: unknown) {
  const r = await api.post(url, { data: badan as Record<string, unknown>, timeout: 90_000 });
  return { status: r.status(), teks: (await r.text()).slice(0, 200) };
}
async function masukApi(email: string, sandi: string) {
  const api = await request.newContext({ baseURL: BASE });
  const csrf = (await (await api.get('/api/auth/csrf')).json()) as { csrfToken: string };
  await api.post('/api/auth/callback/credentials', {
    form: { email, password: sandi, csrfToken: csrf.csrfToken, callbackUrl: `${BASE}/hrd`, json: 'true' },
  });
  const sesi = (await (await api.get('/api/auth/session')).json()) as { user?: { email?: string } };
  if (sesi.user?.email !== email) throw new Error(`login API ${email} gagal`);
  return api;
}
async function tabDari(lamaranId: string) {
  const r = await bacaTabSatuLamaran(lamaranId);
  return r ? { tab: String(r.tab), keadaan: String(r.keadaan) } : { tab: '?', keadaan: '?' };
}
async function tungguTab(lamaranId: string, tab: string, ms = 20_000) {
  const akhir = Date.now() + ms;
  let t = await tabDari(lamaranId);
  while (t.tab !== tab && Date.now() < akhir) {
    await tunggu(1_000);
    t = await tabDari(lamaranId);
  }
  return periksa(`tab ${tab}`, t.tab === tab, `${t.tab} / ${t.keadaan}`);
}

// ── Surat (JSONL dev:staging) ───────────────────────────────────────────────
type Surat = { waktu: string; mode: string; tujuanAsli: string[]; dikirimKe: string | null; perihal: string; teks: string };
const ukuranAwalSurat = existsSync(BERKAS_SURAT) ? statSync(BERKAS_SURAT).size : 0;
function suratPutaranIni(): Surat[] {
  if (!existsSync(BERKAS_SURAT)) return [];
  return readFileSync(BERKAS_SURAT).subarray(ukuranAwalSurat).toString('utf8').split('\n').filter(Boolean).map((b) => JSON.parse(b) as Surat);
}
const suratUntuk = (email: string) => suratPutaranIni().filter((s) => s.tujuanAsli.some((t) => t.toLowerCase() === email.toLowerCase()));
function tautanDi(email: string, jalur: '/t/' | '/s/' | '/u/'): string {
  const pola = new RegExp(`https?://[^\\s)>"]+${jalur.replace(/\//g, '\\/')}[^\\s)>"]+`, 'g');
  for (const s of suratUntuk(email).reverse()) {
    const m = s.teks.match(pola);
    if (m?.length) return m[m.length - 1];
  }
  throw new Error(`Tidak ada surat untuk ${email} yang memuat ${jalur}`);
}
/** Surat yang diharapkan + bukti tautannya terbuka. */
const daftarSurat: { untuk: string; harap: string; perihal: string; waktu: string; tautan: string; tautanOk: boolean | null }[] = [];
async function catatSurat(untuk: string, harap: string, jalur: '/t/' | '/s/' | '/u/' | null) {
  const s = suratUntuk(untuk).at(-1);
  if (!periksa(`surat "${harap}" untuk ${untuk.split('@')[0]}`, Boolean(s), s ? s.perihal : 'tidak ada')) {
    // Uji ulang 18/11: langkah berikutnya butuh tautan dari surat ini. Tanpa surat
    // (mis. ditolak SMTP), berhenti rapi dengan sebabnya — bukan jatuh di page.goto(null).
    if (jalur) {
      throw new Error(
        `BERHENTI RAPI: surat "${harap}" untuk ${untuk} tidak ada di ${BERKAS_SURAT}, ` +
          `jadi tautan ${jalur} untuk langkah berikutnya tidak ada. Periksa log server & mail_delivery (GAGAL?).`,
      );
    }
    return null;
  }
  let tautan = '';
  let tautanOk: boolean | null = null;
  if (jalur) {
    tautan = tautanDi(untuk, jalur);
    const r = await fetch(tautan, { redirect: 'manual' });
    tautanOk = r.status === 200;
    periksa(`tautan ${jalur} di surat terbuka`, tautanOk, `${r.status}`);
  }
  daftarSurat.push({ untuk, harap, perihal: s!.perihal, waktu: s!.waktu, tautan, tautanOk });
  return tautan || null;
}

// ── Kandidat ────────────────────────────────────────────────────────────────
const tokenDari = (link: string) => link.split('/t/')[1].split(/[?#]/)[0];
async function soalTes(testDefinitionId: string) {
  const items = await prisma.testItem.findMany({
    where: { testDefinitionId, isActive: true },
    orderBy: { itemNumber: 'asc' },
    select: { id: true, itemNumber: true, payload: true, options: { select: { optionKey: true }, orderBy: { optionKey: 'asc' } } },
  });
  return items.map((it) => ({ id: it.id, nomor: it.itemNumber, bagian: (it.payload as { bagian?: number } | null)?.bagian ?? null, opsi: it.options.map((o) => o.optionKey) }));
}
async function serentak<T>(butir: T[], fn: (b: T) => Promise<unknown>, lebar = 6) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(lebar, butir.length) }, async () => { while (i < butir.length) await fn(butir[i++]); }));
}
async function jawabScreening(anon: APIRequestContext, lamaranId: string, link: string, jenis: 'PRESCREENING' | 'UJIAN') {
  const sub = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: lamaranId, jenis },
    orderBy: { createdAt: 'desc' },
    select: { id: true, forms: { select: { form: { select: { pertanyaan: { select: { id: true, bentuk: true, pilihan: true } } } } } } },
  });
  const pos = await prisma.application.findUniqueOrThrow({
    where: { id: lamaranId },
    select: { applicantName: true, applicantEmail: true, position: { select: { jabatan: true, posisi: true } } },
  });
  const jawaban = sub.forms
    .flatMap((f) => f.form.pertanyaan)
    .filter((p) => p.bentuk !== 'JUDUL_BAGIAN')
    .map((p) => ({ questionId: p.id, nilai: nilaiContoh(p.bentuk, p.pilihan, pos.applicantEmail) }));
  const token = link.split('/s/')[1].split(/[?#]/)[0];
  await kirim(anon, `/api/screening/${token}`, {
    aksi: 'SETUJU',
    nama: pos.applicantName ?? 'Kandidat',
    email: pos.applicantEmail,
    jabatan: pos.position?.jabatan ?? '',
    posisi: pos.position?.posisi ?? '',
    jawaban,
  });
  return sub.id;
}

/** Jawaban contoh per bentuk soal — satu pengisi untuk prescreening /s/ dan tes teknis /t/. */
function nilaiContoh(b: string, pilihan: string[], email: string) {
  // T118 (16 November 2026): soal Ya/Tidak dulu dijawab teks contoh → 409
  // "Jawabannya harus Ya atau Tidak." (src/lib/screening.ts, periksaIsianKandidat).
  if (b === 'YA_TIDAK') return 'YA';
  if (pilihan.length) return b === 'PILIHAN_BANYAK' ? [pilihan[0]] : pilihan[0];
  if (b === 'TANGGAL') return '2026-11-01';
  if (b === 'ANGKA' || b === 'RUPIAH') return '5000000';
  if (b === 'RENTANG_RUPIAH') return '5000000-7000000';
  if (b === 'EMAIL') return email;
  if (b === 'TELEPON') return '081234567890';
  if (b === 'TAUTAN') return 'https://contoh.test/portofolio';
  if (b === 'BULAN_TAHUN') return '2024-05';
  return 'Jawaban contoh dari uji E2E.';
}

/**
 * Tes teknis alur gabung (9i): dijawab lewat link psikotes YANG SAMA
 * (`/api/candidate/<token>/tes-teknis`), terbuka sesudah semua psikotes selesai.
 * Dulu skrip menerbitkan tautan UJIAN /s/ terpisah sesudah keputusan "lanjut
 * interview" — keputusan itu ditolak sebelum tes teknis dijawab
 * (src/lib/sessions.ts, PESAN_TES_TEKNIS_BELUM). Nama/email/posisi diisi server.
 */
async function jawabTesTeknis(anon: APIRequestContext, sesiId: string, linkTes: string, email: string) {
  const sub = await prisma.screeningSubmission.findFirstOrThrow({
    where: { testSessionId: sesiId, jenis: 'UJIAN' },
    orderBy: { createdAt: 'desc' },
    select: { id: true, forms: { select: { form: { select: { pertanyaan: { select: { id: true, bentuk: true, pilihan: true } } } } } } },
  });
  const jawaban = sub.forms
    .flatMap((f) => f.form.pertanyaan)
    .filter((p) => p.bentuk !== 'JUDUL_BAGIAN')
    .map((p) => ({ questionId: p.id, nilai: nilaiContoh(p.bentuk, p.pilihan, email) }));
  await kirim(anon, `/api/candidate/${tokenDari(linkTes)}/tes-teknis`, { aksi: 'SETUJU', nama: '', email: '', jabatan: '', posisi: '', jawaban });
  return sub.id;
}

/** PAPI, DISC, Belbin, CFIT lewat API kandidat (route layar); Kraepelin TIDAK. */
async function kerjakanSelainKraepelin(anon: APIRequestContext, link: string, attempts: { id: string; testDefinitionId: string; testDefinition: { code: string; config: unknown } }[]) {
  const api = `/api/candidate/${tokenDari(link)}`;
  for (const a of attempts) {
    const kode = a.testDefinition.code;
    if (kode === 'KRAEPELIN_KOTAK') continue;
    const soal = await soalTes(a.testDefinitionId);
    await kirim(anon, `${api}/attempt/${a.id}/start`, {});
    const jawab = (testItemId: string, answer: unknown) => kirim(anon, `${api}/attempt/${a.id}/answer`, { testItemId, answer, timeSpentMs: 800 });
    if (kode === 'PAPI') await serentak(soal, (s) => jawab(s.id, { choice: s.opsi[s.nomor % 2] }));
    else if (kode === 'DISC') await serentak(soal, (s) => jawab(s.id, { most: s.opsi[0], least: s.opsi[s.opsi.length - 1] }));
    else if (kode === 'BELBIN') await serentak(soal, (s) => jawab(s.id, { allocations: { [s.opsi[0]]: 4, [s.opsi[1]]: 3, [s.opsi[2]]: 2, [s.opsi[3]]: 1 } }));
    else if (kode === 'CFIT') {
      const cfg = a.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] };
      for (const b of cfg.bagian) {
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, {});
        await serentak(soal.filter((x) => x.bagian === b.nomor), (s) => {
          const n = b.jumlahJawaban ?? 1;
          return jawab(s.id, { pilihan: n === 1 ? s.opsi[0] : s.opsi.slice(0, n) });
        });
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { tutup: true });
      }
    }
    await kirim(anon, `${api}/attempt/${a.id}/submit`, {});
    periksa(`${kode} selesai lewat API kandidat`, true, `${soal.length} soal`);
  }
}

/** Kraepelin kotak lewat LAYAR ponsel, 8 menit sungguhan, koneksi putus sesaat. */
async function kraepelinDiLayar(browser: Browser, link: string, attemptId: string) {
  const ctx = await browser.newContext({ ...devices['Pixel 5'], locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  pantau(page, 'kandidat-kraepelin');
  await page.goto(`${new URL(link).pathname}/test/${attemptId}`.replace(/^/, BASE), { waitUntil: 'networkidle', timeout: 180_000 });
  await page.screenshot({ path: `${KELUAR}/10-kraepelin-petunjuk-ponsel.png`, fullPage: true });
  await page.getByRole('button', { name: /Mulai tes sekarang/ }).click({ timeout: 120_000 });
  const pindah = page.getByRole('button', { name: /^PINDAH$/i });
  await pindah.waitFor({ timeout: 60_000 });
  await page.screenshot({ path: `${KELUAR}/11-kraepelin-soal-ponsel.png`, fullPage: true });
  const mulai = Date.now();
  let ditekan = 0;
  let putus = false;
  while (Date.now() - mulai < 8 * 60_000 + 20_000) {
    if (/\/done/.test(page.url())) break;
    const detik = (Date.now() - mulai) / 1000;
    // Koneksi putus ±6 dtk di detik ke-60 (BUG-023: jawaban harus tetap urut & utuh).
    if (!putus && detik > 60) {
      putus = true;
      await ctx.setOffline(true);
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press(String(i % 10)).catch(() => undefined);
        ditekan++;
        await tunggu(1_000);
      }
      await ctx.setOffline(false);
      continue;
    }
    // Ritme orang sungguhan: ±2 dtk per soal, PINDAH tiap 15 dtk.
    if (Math.floor(detik / 15) > Math.floor((detik - 2) / 15) && detik > 2) await pindah.click().catch(() => undefined);
    else await page.keyboard.press(String(Math.floor(Math.random() * 10))).catch(() => undefined);
    ditekan++;
    await tunggu(2_000);
  }
  for (let t = 0; t < 60 && !/\/done/.test(page.url()); t++) await tunggu(1_000);
  await page.screenshot({ path: `${KELUAR}/12-kraepelin-selesai-ponsel.png`, fullPage: true });
  const selesai = /\/done/.test(page.url());
  await ctx.close();
  const baris = await prisma.rawResponse.findMany({ where: { testAttemptId: attemptId }, select: { itemNumber: true }, orderBy: { itemNumber: 'asc' } });
  const utuh = baris.every((b, i) => b.itemNumber === i + 1);
  periksa('Kraepelin di layar selesai sendiri saat waktu habis', selesai, `${ditekan} penekanan`);
  periksa('jawaban Kraepelin urut tanpa celah walau koneksi putus 6 dtk', utuh && baris.length > 0, `${baris.length} soal tersimpan`);
}

// ── Utama ───────────────────────────────────────────────────────────────────
async function main() {
  await pastikanStaging({ server: BASE, surat: 'ALIHKAN' });
  mkdirSync(KELUAR, { recursive: true });
  const ukuranAwalLog = existsSync(LOG_SERVER) ? statSync(LOG_SERVER).size : 0;
  const browser = await chromium.launch();
  const t0 = Date.now();

  // 1 ── Login HRD, batas percobaan, keluar ─────────────────────────────────
  langkah('1. HRD: login, password salah berulang, keluar');
  const sandi = `E2E-${STAMP}-Aman!`;
  const akun = await prisma.hrdUser.create({
    data: { email: surel('hrd'), name: `${AWALAN} HRD E2E`, role: 'ADMIN', passwordHash: await hash(sandi, 12), isActive: true },
  });
  id.hrd.push(akun.id);
  simpanId();
  {
    const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const page = await ctx.newPage();
    pantau(page, 'hrd-login');
    await page.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle', timeout: 180_000 });
    const isi = async (pw: string) => {
      await page.getByLabel('Email').fill(akun.email);
      await page.getByLabel('Password', { exact: true }).fill(pw);
      const jawab = page.waitForResponse((r) => r.url().includes('/api/auth/callback/credentials'), { timeout: 120_000 });
      await page.getByRole('button', { name: 'Masuk' }).click();
      await jawab;
      await page.waitForTimeout(800);
    };
    for (let i = 0; i < 5; i++) await isi(`Salah-${i}`);
    const pesanBiasa = await page.locator('p[role="alert"]').textContent();
    periksa('password salah: pesan umum', /Email atau password salah/.test(pesanBiasa ?? ''), pesanBiasa ?? '');
    await isi(sandi);
    const pesanTahan = await page.locator('p[role="alert"]').textContent();
    periksa('percobaan ke-6 dengan password BENAR ditahan', (pesanTahan ?? '').includes(PESAN_LOGIN_DITAHAN), pesanTahan ?? '');
    await page.screenshot({ path: `${KELUAR}/01-login-ditahan.png` });
    // milik skrip ini: catatan gagal akun E2E dibuang supaya login bisa lanjut.
    await prisma.percobaanLogin.deleteMany({ where: { email: akun.email } });
    await isi(sandi);
    await page.waitForURL(/\/hrd(\/)?$/, { timeout: 120_000 });
    periksa('login berhasil sesudah catatan dibuang', true, page.url());
    await page.goto(`${BASE}/keluar`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Keluar/ }).click();
    await page.waitForURL(/\/hrd\/login/, { timeout: 60_000 });
    periksa('keluar kembali ke halaman login', /\/hrd\/login/.test(page.url()), page.url());
    await ctx.close();
  }
  const hrd = await masukApi(akun.email, sandi);
  const anon = await request.newContext({ baseURL: BASE });

  // 2 ── Lowongan uji ───────────────────────────────────────────────────────
  langkah('2. Lowongan uji');
  // Form prescreening & tes teknis DIBUAT SENDIRI (T118, 16 November 2026), lewat
  // fungsi pustaka yang sama dengan layar — dulu diambil yang terbaru dari pustaka
  // staging, jadi hasilnya bergantung pada form buatan uji lain hari itu.
  // Prescreening memuat soal Ya/Tidak dengan sengaja (dulu tidak terjawab).
  const buatFormUji = async (peran: 'UJIAN' | 'PRESCREENING', judul: string, pertanyaan: PertanyaanDraf[]) => {
    const f = await buatForm(akun.id, { jenisId: null, judul, peran });
    await simpanDrafForm(f.id, { judul, jenisId: null, pertanyaan });
    await terbitkanForm(f.id, true);
    return { id: f.id, judul };
  };
  const soal = (label: string, bentuk: PertanyaanDraf['bentuk'], pilihan: string[] = []): PertanyaanDraf => ({ label, bentuk, hint: null, pilihan, kunci: [], wajib: true });
  const fPre = await buatFormUji('PRESCREENING', `${AWALAN} E2E ${STAMP} Prescreening`, [
    soal('Bersedia bekerja di Bogor?', 'YA_TIDAK'),
    soal('Pengalaman kerja di bidang ini', 'PILIHAN_SATU', ['Belum ada', '1–2 tahun', 'Lebih dari 2 tahun']),
    soal('Ceritakan singkat pekerjaan terakhir Anda', 'TEKS_SINGKAT'),
  ]);
  const fUjian = await buatFormUji('UJIAN', `${AWALAN} E2E ${STAMP} Tes teknis`, [
    soal('Jelaskan langkah Anda memeriksa data penjualan yang janggal.', 'TEKS_PANJANG'),
  ]);
  id.form.push(fPre.id, fUjian.id);
  simpanId();
  const posisi = `${AWALAN} E2E ${STAMP}`;
  const L = (await kirim<{ posisi: { id: string; updatedAt: string } }>(hrd, '/api/hrd/lowongan', { jabatan: 'Staff', posisi })).posisi;
  id.lowongan.push(L.id);
  simpanId();
  const diubah = async () => (await prisma.position.findUniqueOrThrow({ where: { id: L.id }, select: { updatedAt: true } })).updatedAt.toISOString();
  await kirim(hrd, `/api/hrd/lowongan/${L.id}`, { action: 'PAKET', testCodes: ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'], diubahPada: await diubah() });
  await kirim(hrd, `/api/hrd/lowongan/${L.id}`, {
    action: 'SCREENING', naskahId: null, formIds: [], ujianIds: [fUjian.id], prescreeningIds: [fPre.id], modePrescreening: 'APLIKASI', diubahPada: await diubah(),
  });
  await kirim(hrd, `/api/hrd/lowongan/${L.id}`, { action: 'USER_TAMBAH', nama: `${AWALAN} Pewawancara`, email: surel('pewawancara'), ikutInterview: true });
  const pewawancara = await prisma.positionUser.findFirstOrThrow({ where: { positionId: L.id }, select: { id: true, email: true } });
  id.penilai.push(pewawancara.id);
  simpanId();
  periksa('lowongan dibuat: 5 psikotes, prescreening aplikasi, tes teknis, 1 pewawancara', true, `${fPre.judul} · ${fUjian.judul}`);

  // 3 ── Lamaran dari semua jalur ───────────────────────────────────────────
  langkah('3. Lamaran masuk dari semua jalur');
  const K1 = { nama: `${AWALAN} Kandidat Lengkap`, email: surel('k1') };
  const r1 = await kirim<{ id: string }>(hrd, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: K1.nama, applicantEmail: K1.email, phone: '081234567890', positionId: L.id, tahap: 'BELUM_SCREENING', paksa: true,
  });
  const K3 = { nama: `${AWALAN} Kandidat LinkedIn`, email: surel('k3') };
  const r3 = await kirim<{ id: string }>(hrd, '/api/hrd/lamaran/manual', {
    source: 'LAINNYA', sourceLain: 'Job fair UJI-AUDIT', applicantName: K3.nama, applicantEmail: K3.email, phone: '081234567891', positionId: L.id, tahap: 'BELUM_SCREENING', paksa: true,
  });
  const K2 = { nama: `${AWALAN} Kandidat Glints`, email: surel('k2') };
  const impor = await kirim<{ masuk: number }>(hrd, '/api/hrd/lamaran/impor', {
    source: 'GLINTS', rows: [{ Email: K2.email, Nama: K2.nama, 'No HP': '081234567892', Posisi: `Staff ${posisi}` }],
    mapping: { applicantEmail: 'Email', applicantName: 'Nama', phone: 'No HP', positionApplied: 'Posisi' },
  });
  const l2 = await prisma.application.findFirstOrThrow({ where: { applicantEmail: K2.email }, select: { id: true, positionId: true } });
  id.lamaran.push(r1.id, r3.id, l2.id);
  simpanId();
  periksa('Ketik manual (Referensi, Lainnya) & impor CSV Glints', impor.masuk === 1, `CSV masuk ${impor.masuk}`);
  const tarik = await status(hrd, '/api/hrd/lamaran/sync', {});
  periksa('Tarik email dijalankan (kotak uji, tidak diproses lebih lanjut)', tarik.status === 200 || tarik.status === 404 || tarik.status === 502, `${tarik.status} ${tarik.teks.slice(0, 90)}`);
  for (const l of [r1.id, r3.id, l2.id]) await tungguTab(l, 'BELUM_SCREENING');

  // 4 ── K1: prescreening → psikotes ────────────────────────────────────────
  langkah('4. K1: Lolos CV → prescreening (email) → Lanjut → link psikotes (email)');
  await kirim(hrd, `/api/hrd/lamaran/${r1.id}`, { action: 'LOLOS_CV', positionId: L.id });
  await tungguTab(r1.id, 'LOLOS_CV');
  const nPre = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: false });
  await kirim(hrd, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING', lamaranId: r1.id, saluran: 'EMAIL', perihal: nPre.perihal, isi: nPre.isi });
  const tautanPre = await catatSurat(K1.email, 'Prescreening', '/s/');
  {
    const ctx = await browser.newContext({ ...devices['Pixel 5'], locale: 'id-ID' });
    const page = await ctx.newPage();
    pantau(page, 'kandidat-prescreening');
    await page.goto(tautanPre!, { waitUntil: 'networkidle', timeout: 180_000 });
    await page.screenshot({ path: `${KELUAR}/05-prescreening-ponsel.png`, fullPage: true });
    await ctx.close();
  }
  const subPre = await jawabScreening(anon, r1.id, tautanPre!, 'PRESCREENING');
  await kirim(hrd, `/api/hrd/screening/jawaban/${subPre}`, { hasil: 'LANJUT', catatan: 'E2E: lanjut' });
  await tungguTab(r1.id, 'PSIKOTES');
  const nTes = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
  await kirim(hrd, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId: r1.id, saluran: 'EMAIL', perihal: nTes.perihal, isi: nTes.isi });
  const linkTes = await catatSurat(K1.email, 'Undangan psikotes', '/t/');
  const sesiId = (await prisma.application.findUniqueOrThrow({ where: { id: r1.id }, select: { testSessionId: true } })).testSessionId!;
  id.sesi.push(sesiId);
  simpanId();

  // 5 ── K1 mengerjakan semua tes ───────────────────────────────────────────
  langkah('5. K1 mengerjakan semua tes (ponsel untuk layar kandidat)');
  {
    const ctx = await browser.newContext({ ...devices['Pixel 5'], locale: 'id-ID' });
    const page = await ctx.newPage();
    pantau(page, 'kandidat-pembuka');
    await page.goto(linkTes!, { waitUntil: 'networkidle', timeout: 180_000 });
    await page.screenshot({ path: `${KELUAR}/06-pembuka-ponsel.png`, fullPage: true });
    await page.goto(`${linkTes}/profile`, { waitUntil: 'networkidle', timeout: 180_000 });
    await page.screenshot({ path: `${KELUAR}/07-profil-ponsel.png`, fullPage: true });
    await ctx.close();
  }
  await kirim(anon, `/api/candidate/${tokenDari(linkTes!)}/profile`, {
    fullName: K1.nama, email: K1.email, phone: '081234567890', birthDate: '1998-01-01', gender: 'FEMALE',
    address: '', major: '', positionApplied: '', lastEducation: 'S1/D4', lastEducationLainnya: '',
  });
  const kandidat = await prisma.testSession.findUniqueOrThrow({ where: { id: sesiId }, select: { candidateId: true } });
  if (kandidat.candidateId) id.kandidat.push(kandidat.candidateId);
  simpanId();
  const attempts = await prisma.testAttempt.findMany({
    where: { testSessionId: sesiId },
    orderBy: { sequence: 'asc' },
    select: { id: true, testDefinitionId: true, testDefinition: { select: { code: true, config: true } } },
  });
  await kerjakanSelainKraepelin(anon, linkTes!, attempts);
  const kra = attempts.find((a) => a.testDefinition.code === 'KRAEPELIN_KOTAK')!;
  await kraepelinDiLayar(browser, linkTes!, kra.id);

  // Tambah waktu (BUG-010)
  langkah('6. Tambah waktu: PAPI boleh, CFIT & Kraepelin ditolak');
  const atPapi = attempts.find((a) => a.testDefinition.code === 'PAPI')!;
  const atCfit = attempts.find((a) => a.testDefinition.code === 'CFIT')!;
  const tp = await status(hrd, `/api/hrd/sessions/${sesiId}`, { action: 'EXTRA_TIME', attemptId: atPapi.id, minutes: 5, alasan: 'E2E: koneksi kandidat' });
  periksa('PAPI: tambah waktu diterima', tp.status === 200, `${tp.status}`);
  await kirim(anon, `/api/candidate/${tokenDari(linkTes!)}/attempt/${atPapi.id}/submit`, {});
  for (const [nama, a] of [['CFIT', atCfit], ['Kraepelin', kra]] as const) {
    const t = await status(hrd, `/api/hrd/sessions/${sesiId}`, { action: 'EXTRA_TIME', attemptId: a.id, minutes: 5, alasan: 'E2E' });
    periksa(`${nama}: tambah waktu ditolak`, t.status >= 400 && t.status < 500, `${t.status} ${t.teks.slice(0, 80)}`);
  }
  {
    const akhir = Date.now() + 180_000;
    let n = 0;
    while (Date.now() < akhir) {
      n = await prisma.testResult.count({ where: { testAttempt: { testSessionId: sesiId }, status: 'CALCULATED' } });
      if (n >= 5) break;
      await tunggu(3_000);
    }
    periksa('kelima hasil psikotes terhitung', n >= 5, `${n}/5`);
  }

  // 7 ── Progress rekrutmen & keputusan ─────────────────────────────────────
  langkah('7. Progress rekrutmen → Tinjau hasil → tes teknis (link yang sama) → keputusan');
  {
    const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta', viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    pantau(page, 'hrd-progress');
    await page.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle' });
    await page.getByLabel('Email').fill(akun.email);
    await page.getByLabel('Password', { exact: true }).fill(sandi);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await page.waitForURL(/\/hrd(\/)?$/, { timeout: 120_000 });
    await page.goto(`${BASE}/hrd/lamaran?tab=PSIKOTES&posisi=${L.id}`, { waitUntil: 'networkidle', timeout: 180_000 });
    await page.screenshot({ path: `${KELUAR}/20-progress-psikotes.png`, fullPage: true });
    const baris = page.getByRole('row', { name: new RegExp(K1.nama) });
    periksa('kandidat tampil di tab Psikotes', await baris.isVisible(), '');
    await baris.getByRole('button', { name: /Tinjau hasil/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor({ timeout: 60_000 });
    for (const nama of ['PAPI', 'DISC', 'Belbin', 'Kraepelin', 'CFIT']) {
      // Isi jendela dimuat SESUDAH jendelanya terbuka — ditunggu, bukan dibaca
      // seketika (16 November 2026: kelima tab ada di layar, isVisible() terlalu cepat).
      const ada = await dialog.getByText(new RegExp(nama)).first().waitFor({ state: 'visible', timeout: 30_000 }).then(() => true, () => false);
      periksa(`Tinjau hasil memuat ${nama}`, ada, '');
    }
    await dialog.getByRole('tab', { name: /Kraepelin/ }).first().click().catch(() => undefined);
    await page.waitForTimeout(1_500);
    periksa('kartu Kraepelin memuat interpretasi (BUG-029)', await dialog.getByText(/Catatan penting/).first().isVisible().catch(() => false), '');
    await page.screenshot({ path: `${KELUAR}/21-tinjau-hasil.png`, fullPage: true });
    await ctx.close();
  }
  // Alur gabung (9i): keputusan "lanjut interview" DITOLAK sebelum tes teknis
  // dijawab (src/lib/sessions.ts, PESAN_TES_TEKNIS_BELUM) — dikunci dulu, lalu
  // kandidat menjawab tes teknis lewat link psikotes yang sama, baru diputuskan.
  const dini = await status(hrd, `/api/hrd/sessions/${sesiId}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'E2E: terlalu dini' });
  periksa('"lanjut interview" ditolak sebelum tes teknis dijawab', dini.status === 409, `${dini.status} ${dini.teks.slice(0, 80)}`);
  await jawabTesTeknis(anon, sesiId, linkTes!, K1.email);
  periksa('tes teknis dijawab lewat link psikotes yang sama (tanpa surat baru)', suratUntuk(K1.email).filter((s) => /tes teknis/i.test(s.perihal)).length === 0, '');
  await kirim(hrd, `/api/hrd/sessions/${sesiId}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'E2E: lolos psikotes & tes teknis' });
  await tungguTab(r1.id, 'INTERVIEW');

  // 8 ── Interview → penawaran → bergabung ──────────────────────────────────
  langkah('8. Interview (email) → Pindahkan ke Offering → penawaran → bergabung');
  const besok = new Date(Date.now() + 7 * 3_600_000 + 86_400_000).toISOString().slice(0, 10);
  await kirim(hrd, `/api/hrd/sessions/${sesiId}`, {
    action: 'SCHEDULE_INTERVIEW', mulai: `${besok}T10:00`, menit: 60, lokasi: 'Kantor (uji E2E)', kabar: 'EMAIL', tamu: [pewawancara.email], sertakanForm: true,
  });
  await catatSurat(K1.email, 'Undangan interview (kandidat)', null);
  await catatSurat(pewawancara.email, 'Jadwal interview (internal, pewawancara)', '/u/');
  // milik skrip ini: jadwal interview uji dimundurkan supaya hasilnya boleh dicatat.
  await prisma.testSession.update({ where: { id: sesiId }, data: { interviewAt: new Date(Date.now() - 2 * 3_600_000) } });
  // 9j: tab Hasil interview digabung — jadwal lewat = Interview "Perlu keputusan",
  // lalu "Pindahkan ke Offering" (mencatat Lolos).
  await tungguTab(r1.id, 'INTERVIEW');
  await kirim(hrd, `/api/hrd/sessions/${sesiId}`, { action: 'PINDAH_OFFERING' });
  await kirim(hrd, `/api/hrd/sessions/${sesiId}`, { action: 'OFFER', status: 'SENT', posisi, gaji: 6_000_000 });
  await tungguTab(r1.id, 'OFFERING');
  await kirim(hrd, `/api/hrd/sessions/${sesiId}`, { action: 'OFFER', status: 'ACCEPTED' });
  const hariIni = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  await kirim(hrd, `/api/hrd/sessions/${sesiId}`, { action: 'ONBOARDING', status: 'JOINED', tanggalMasuk: hariIni });
  await tungguTab(r1.id, 'BERGABUNG');

  // 9 ── K2: penolakan tepat satu surat ─────────────────────────────────────
  langkah('9. K2 (impor Glints): Tidak lolos dari Inbox, diklik dua kali → satu surat');
  const nTolak = naskahBawaan({ jenis: 'PENOLAKAN', saluran: 'EMAIL' });
  const badanTolak = { action: 'ABAIKAN', kabar: 'EMAIL', alasanKode: 'TEKNIS_BELUM_SESUAI', positionId: L.id, perihal: nTolak.perihal, isi: nTolak.isi };
  const dua = await Promise.all([status(hrd, `/api/hrd/lamaran/${l2.id}`, badanTolak), status(hrd, `/api/hrd/lamaran/${l2.id}`, badanTolak)]);
  await tungguTab(l2.id, 'TIDAK_LOLOS');
  await tunggu(2_000);
  periksa('dua klik bersamaan: satu berhasil', dua.filter((d) => d.status === 200).length === 1, dua.map((d) => d.status).join(','));
  periksa('tepat satu surat penolakan', suratUntuk(K2.email).length === 1, `${suratUntuk(K2.email).length} surat`);
  await catatSurat(K2.email, 'Penolakan', null);

  // K3: berhenti di Lolos CV (tanpa surat) — memastikan sumber "Lainnya" tercatat.
  const l3 = await prisma.application.findUniqueOrThrow({ where: { id: r3.id }, select: { source: true, sourceLain: true } });
  periksa('K3 tercatat sumber Lainnya beserta keterangannya', l3.source === 'LAINNYA' && Boolean(l3.sourceLain), `${l3.source} (${l3.sourceLain})`);

  // 10 ── Surat & galat ─────────────────────────────────────────────────────
  langkah('10. Surat putaran ini, galat konsol & server');
  const semua = suratPutaranIni();
  const salahAlamat = semua.filter((s) => s.mode !== 'ALIHKAN' || (s.dikirimKe ?? '').toLowerCase() !== ALAMAT_ALIHAN_UJI);
  periksa(`semua surat dialihkan ke ${ALAMAT_ALIHAN_UJI}`, salahAlamat.length === 0, `${salahAlamat.length} menyimpang`);
  // Surat jadwal interview INTERNAL selalu ikut ke alamat pengirim aplikasi
  // (penerimaInternalInterview, src/lib/mailer.ts:518–538) — di staging itu kotak
  // pengirim (SMTP_FROM_EMAIL). Rancangan aplikasi, bukan kebocoran; suratnya
  // tetap dialihkan. Diizinkan 16 November 2026.
  const pengirim = (process.env.SMTP_FROM_EMAIL ?? '').toLowerCase();
  const bukanUji = semua.filter((s) => s.tujuanAsli.some((t) => !t.toLowerCase().startsWith('uji-audit.e2e.') && t.toLowerCase() !== pengirim));
  periksa('tujuan asli hanya alamat uji E2E (+ pengirim aplikasi untuk surat internal)', bukanUji.length === 0, bukanUji.map((s) => s.tujuanAsli.join(',')).join(' | '));
  periksa(`total surat < ${BATAS_SURAT}`, semua.length < BATAS_SURAT, `${semua.length} surat`);
  periksa('konsol peramban tanpa galat', galatKonsol.length === 0, galatKonsol.slice(0, 5).join(' | '));
  const logBaru = existsSync(LOG_SERVER) ? readFileSync(LOG_SERVER).subarray(ukuranAwalLog).toString('utf8') : '';
  const galatServer = logBaru.split('\n').filter((b) => /⨯|Unhandled|Error:|PrismaClient/i.test(b) && !/\[mailer:staging\]/.test(b));
  periksa('log server tanpa galat', galatServer.length === 0, galatServer.slice(0, 5).join(' | ').slice(0, 400));

  await browser.close();
  const menit = ((Date.now() - t0) / 60_000).toFixed(1);
  const gagal = hasil.filter((h) => !h.ok);
  writeFileSync(`${KELUAR}/laporan.json`, JSON.stringify({ stamp: STAMP, menit, lolos: hasil.length - gagal.length, gagal: gagal.length, hasil, surat: semua.length, galatKonsol, galatServer }, null, 2));
  writeFileSync(
    `${KELUAR}/surat.md`,
    [`# Surat putaran E2E ${STAMP} — dialihkan ke ${ALAMAT_ALIHAN_UJI}`, '', '| Waktu (WIB) | Perihal | Tujuan asli | Diharapkan |', '|---|---|---|---|',
      ...semua.map((s) => {
        const h = daftarSurat.find((d) => d.perihal === s.perihal && d.waktu === s.waktu);
        const wib = new Date(new Date(s.waktu).getTime() + 7 * 3_600_000).toISOString().slice(0, 19).replace('T', ' ');
        return `| ${wib} | ${s.perihal} | ${s.tujuanAsli.join(', ')} | ${h?.harap ?? '(tambahan)'} |`;
      })].join('\n'),
  );
  console.log(`\n${hasil.length - gagal.length} sesuai, ${gagal.length} gagal · ${semua.length} surat · ${menit} menit`);
  console.log(`laporan: ${KELUAR}/laporan.json · surat: ${KELUAR}/surat.md · id: ${BERKAS_ID}`);
  await prisma.$disconnect();
  process.exit(gagal.length ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  writeFileSync(`${KELUAR}/laporan.json`, JSON.stringify({ stamp: STAMP, berhenti: String(e), hasil }, null, 2));
  await prisma.$disconnect();
  process.exit(2);
});
