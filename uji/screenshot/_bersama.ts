/**
 * Pembantu katalog screenshot — STAGING SAJA, surat DITAHAN.
 *
 * Diimpor PERTAMA oleh setiap skrip di folder ini: `_pengaman` memuat
 * `.env.staging.audit` lewat `scripts/_staging-env` (berhenti kalau ref-nya
 * produksi), lalu `mulai()` memeriksa ulang server 127.0.0.1:3200 dan lencana
 * STAGING-nya sebelum peramban dibuka.
 *
 * Setiap gambar dicatat ke uji/hasil/screenshot/_catatan.jsonl (id → berkas,
 * atau TIDAK TERSEDIA + sebab). `susun-laporan.ts` membaca catatan itu bersama
 * manifest untuk menulis DAFTAR.md, LAPORAN.md, dan index.html.
 */
import { pastikanStaging } from '../audit/_pengaman';
import { BASE } from '../audit/_server';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from 'playwright-core';

export { BASE };
export const AKAR = 'uji/hasil/screenshot';
export const CATATAN = join(AKAR, '_catatan.jsonl');
export const DATA = join(AKAR, '_data-ditambahkan.jsonl');

export type Butir = {
  id: string;
  folder: string;
  jenis: string;
  berkas?: string;
  url?: string;
  pemicu?: string;
  keadaan?: string;
  jangan?: string[];
  peran?: string;
  efek?: string;
  catatan?: string;
};

type Manifest = { butir: Butir[] };
let manifest: Map<string, Butir> | null = null;
export function butir(id: string): Butir | undefined {
  if (!manifest) {
    const m = JSON.parse(readFileSync(join(AKAR, 'manifest.json'), 'utf8')) as Manifest;
    manifest = new Map(m.butir.map((b) => [b.id, b]));
  }
  return manifest.get(id);
}

/** Catatan satu gambar (atau ketiadaannya). */
export type Catat = {
  id: string;
  folder: string;
  berkas?: string;
  tampak?: string;
  keadaan?: string;
  pemicu?: string;
  tooltip?: string;
  tidak?: string; // sebab TIDAK TERSEDIA
  tambahan?: boolean; // butir yang ditemukan saat berjalan, tidak ada di manifest
  waktu?: string;
};
export function catat(c: Catat) {
  mkdirSync(AKAR, { recursive: true });
  appendFileSync(CATATAN, JSON.stringify({ ...c, waktu: new Date().toISOString() }) + '\n');
}
export function tidakTersedia(id: string, sebab: string, folder?: string) {
  const b = butir(id);
  catat({ id, folder: folder ?? b?.folder ?? '?', tidak: sebab });
  console.log(`  ✗ ${id}: TIDAK TERSEDIA — ${sebab}`);
}
export function catatData(apa: string, rinci: Record<string, unknown> = {}) {
  mkdirSync(AKAR, { recursive: true });
  appendFileSync(DATA, JSON.stringify({ apa, ...rinci, waktu: new Date().toISOString() }) + '\n');
}

/** Butir yang sudah punya gambar (supaya skrip bisa diulang tanpa memotret ulang). */
export function sudahAda(): Set<string> {
  if (!existsSync(CATATAN)) return new Set();
  return new Set(
    readFileSync(CATATAN, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((b) => JSON.parse(b) as Catat)
      .filter((c) => c.berkas)
      .map((c) => c.id),
  );
}

export const tunggu = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

let browser: Browser;
const konteks = new Map<string, BrowserContext>();

export async function mulai() {
  await pastikanStaging({ server: BASE });
  browser = await chromium.launch();
  return browser;
}
export async function selesai() {
  for (const k of konteks.values()) await k.close().catch(() => undefined);
  await browser?.close();
}

/** Konteks peramban yang sudah masuk sebagai akun uji (admin / hrd1). */
export async function masuk(peran: 'admin' | 'hrd' = 'admin', lebar = 1440, tinggi = 900): Promise<BrowserContext> {
  const kunci = `${peran}-${lebar}`;
  const ada = konteks.get(kunci);
  if (ada) return ada;
  const ctx = await browser.newContext({
    viewport: { width: lebar, height: tinggi },
    deviceScaleFactor: 1,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  });
  // Login lewat route NextAuth yang sama dengan FormMasuk (cookie masuk ke konteks
  // peramban ini). Formulir di server dev kadang ditekan sebelum React hidrasi.
  const email = peran === 'admin' ? 'uji.admin@contoh.test' : 'uji.hrd1@contoh.test';
  const csrf = (await (await ctx.request.get(`${BASE}/api/auth/csrf`, { timeout: 120_000 })).json()) as { csrfToken: string };
  const r = await ctx.request.post(`${BASE}/api/auth/callback/credentials`, {
    form: { email, password: process.env.UJI_PASSWORD ?? '', csrfToken: csrf.csrfToken, callbackUrl: `${BASE}/hrd`, json: 'true' },
    timeout: 120_000,
  });
  if (r.status() >= 400) throw new Error(`Login ${email} gagal (${r.status()}).`);
  const page = await ctx.newPage();
  await buka(page, '/hrd');
  if (new URL(page.url()).pathname.startsWith('/hrd/login')) throw new Error(`Login ${email} tidak membentuk sesi.`);
  const lencana = await page.locator('header').getByText('STAGING', { exact: false }).count();
  if (lencana === 0) throw new Error('Lencana STAGING tidak terlihat di bilah atas — BERHENTI.');
  await page.close();
  konteks.set(kunci, ctx);
  return ctx;
}

/** Konteks tanpa login (halaman kandidat /t /s /u, login). */
export async function tamu(lebar = 1440, tinggi = 900): Promise<BrowserContext> {
  const kunci = `tamu-${lebar}`;
  const ada = konteks.get(kunci);
  if (ada) return ada;
  const ctx = await browser.newContext({ viewport: { width: lebar, height: tinggi }, deviceScaleFactor: 1, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  konteks.set(kunci, ctx);
  return ctx;
}

export async function buka(page: Page, jalur: string) {
  await page.goto(jalur.startsWith('http') ? jalur : BASE + jalur, { waitUntil: 'domcontentloaded', timeout: 240_000 });
  await diam(page);
}

/** Tunggu jaringan diam + animasi selesai + tidak ada tulisan "Memuat…". */
export async function diam(page: Page, ekstra = 500) {
  await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => undefined);
  for (let i = 0; i < 40; i++) {
    const n = await page.getByText(/^(Memuat|Menyiapkan|Membaca)[^]{0,60}…$/).count().catch(() => 0);
    if (n === 0) break;
    await tunggu(500);
  }
  await page.evaluate(() => document.fonts?.ready).catch(() => undefined);
  await tunggu(ekstra);
}

/**
 * Nama berkas `NN-jenis-deskripsi.png`. NN = urutan PEMOTRETAN per folder (alur),
 * bukan urutan manifest — butir yang ditemukan saat berjalan (kombinasi menu ⋯)
 * ikut terurut di tempatnya. Id yang sudah pernah dipotret memakai nama lamanya.
 */
let peta: Map<string, { folder: string; berkas: string }> | null = null;
const nomor = new Map<string, number>();
function petaCatatan() {
  if (peta) return peta;
  peta = new Map();
  if (existsSync(CATATAN)) {
    for (const b of readFileSync(CATATAN, 'utf8').split('\n').filter(Boolean)) {
      const c = JSON.parse(b) as Catat;
      if (!c.berkas) continue;
      peta.set(c.id, { folder: c.folder, berkas: c.berkas });
      const nn = Number(c.berkas.slice(0, 2));
      if (nn > (nomor.get(c.folder) ?? 0)) nomor.set(c.folder, nn);
    }
  }
  return peta;
}
export const siput = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70);
function jalurBerkas(b: Butir | undefined, id: string, jenis: string, folder?: string) {
  const f = folder ?? b?.folder ?? '_lain';
  const ada = petaCatatan().get(id);
  if (ada && ada.folder === f) return { folder: f, berkas: ada.berkas, jalur: join(AKAR, f, ada.berkas) };
  const nn = (nomor.get(f) ?? 0) + 1;
  nomor.set(f, nn);
  const nama = `${String(nn).padStart(2, '0')}-${jenis}-${siput(id)}.png`;
  petaCatatan().set(id, { folder: f, berkas: nama });
  return { folder: f, berkas: nama, jalur: join(AKAR, f, nama) };
}

/**
 * Potret satu butir manifest. `penuh` = fullPage (halaman); pop-up = viewport.
 * Pop-up yang isinya bergulir: tambahan `-gulir-N` per layar gulir.
 */
export async function foto(
  page: Page,
  id: string,
  o: {
    penuh?: boolean;
    tampak?: string;
    keadaan?: string;
    pemicu?: string;
    tooltip?: string;
    folder?: string;
    jenis?: string;
    gulir?: boolean;
    klip?: Locator;
    kotak?: { x: number; y: number; width: number; height: number };
    tambahan?: boolean;
  } = {},
) {
  const b = butir(id);
  const jenis = o.jenis ?? b?.jenis ?? 'halaman';
  const { folder, berkas, jalur } = jalurBerkas(b, id, jenis, o.folder);
  mkdirSync(dirname(jalur), { recursive: true });
  const penuh = o.penuh ?? ['halaman', 'chip', 'kosong', 'baris'].includes(jenis);
  if (o.klip) {
    await o.klip.screenshot({ path: jalur });
  } else if (o.kotak) {
    await page.screenshot({ path: jalur, clip: o.kotak });
  } else {
    // Gambar halaman penuh dari posisi gulir paling atas — kalau tidak, bilah atas
    // yang `sticky` ikut tergambar di tengah halaman (di posisi gulirnya).
    if (penuh) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await tunggu(250);
    }
    await page.screenshot({ path: jalur, fullPage: penuh });
  }
  catat({ id, folder, berkas, tampak: o.tampak, keadaan: o.keadaan ?? b?.keadaan, pemicu: o.pemicu ?? b?.pemicu, tooltip: o.tooltip, tambahan: o.tambahan || !b });
  console.log(`  ✓ ${folder}/${berkas}`);
  if (o.gulir) {
    // Gulir isi pop-up yang bisa digulir, satu layar per gambar.
    const g = page.locator('[role="dialog"][aria-modal="true"]').last();
    const wadah = await g.evaluateHandle((d) => {
      const semua = [d, ...Array.from(d.querySelectorAll('*'))] as HTMLElement[];
      return semua.filter((e) => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a, z) => z.clientHeight - a.clientHeight)[0] ?? null;
    });
    for (let i = 1; i <= 8; i++) {
      const lanjut = await wadah.evaluate((w) => {
        if (!w) return false;
        const e = w as HTMLElement;
        if (e.scrollTop + e.clientHeight >= e.scrollHeight - 4) return false;
        e.scrollTop += e.clientHeight - 60;
        return true;
      });
      if (!lanjut) break;
      await tunggu(400);
      const nama = berkas.replace(/\.png$/, `-gulir-${i}.png`);
      await page.screenshot({ path: join(AKAR, folder, nama) });
      catat({ id: `${id}--gulir-${i}`, folder, berkas: nama, tampak: `${o.tampak ?? id} (layar gulir ${i})`, tambahan: true });
    }
  }
}

/** Tutup pop-up teratas lewat ✕/Batal/Esc — TIDAK PERNAH lewat tombol akhir. */
export async function tutupPopup(page: Page) {
  for (let i = 0; i < 4; i++) {
    const n = await page.locator('[role="dialog"][aria-modal="true"]').count();
    if (n === 0) return;
    await page.keyboard.press('Escape');
    await tunggu(350);
  }
  const d = page.locator('[role="dialog"][aria-modal="true"]').last();
  for (const nama of [/^Tutup$/, /^Batal/, /^✕$/]) {
    const t = d.getByRole('button', { name: nama }).first();
    if (await t.count()) {
      await t.click().catch(() => undefined);
      await tunggu(300);
      return;
    }
  }
}

/** Teks `title` elemen (tooltip bawaan peramban tidak tertangkap screenshot). */
export async function judul(l: Locator) {
  return (await l.getAttribute('title').catch(() => null)) ?? '';
}
