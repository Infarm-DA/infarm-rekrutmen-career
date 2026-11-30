/**
 * UJI 8 JENDELA (putaran 2, 30 November 2026) — STAGING, surat DITAHAN, hanya baris SAMARAN.
 *
 *   UJI_BASE=http://127.0.0.1:3600 STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/kecepatan/uji-8-jendela.ts <label> <A|B> [folder-potret]
 *
 * Fase A: Tinjau jawaban · Jadwal ulang · Kirim ulang undangan · Kandidat menolak tawaran ·
 *         Konfirmasi kirim · Ganti link · Riwayat sesi.
 * Fase B (sesudah `siapkan-8-jendela.ts tolak`): Batalkan penolakan.
 *
 * Tiap jendela: dibuka, isinya dibaca (harus tampil, tidak kosong/galat), dipotret, ditutup
 * TANPA menekan simpan/kirim. Keadaannya disiapkan `siapkan-8-jendela.ts`.
 *
 * Tulisan ke staging oleh skrip ini: cap login; `jendela_dibuka` untuk jendela yang memasang
 * peringatan dua HRD (Tinjau jawaban); `review_logs` LIHAT_LINK saat jendela "Link tes…"
 * dibuka (jalan menuju Konfirmasi kirim) — semuanya baris Samaran.
 * Hasil: `uji/hasil/kecepatan/8-jendela-<label>-<fase>.json` (+ potret kalau folder disebut).
 */
import { pastikanStaging } from '../audit/_pengaman';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Locator, type Page } from 'playwright-core';

const BASE = process.env.UJI_BASE ?? 'http://127.0.0.1:3600';
const DIALOG = '[role="dialog"][aria-modal="true"]';

export type HasilJendela = { jendela: string; keadaan: string; tampil: boolean; ket: string; teks: string; potret: string | null };

const rapikan = (t: string) => t.replace(/\s+/g, ' ').trim();

async function bukaBaris(page: Page, tab: string, nama: string): Promise<Locator> {
  const q = new URLSearchParams({ tab, cari: nama });
  await page.goto(`${BASE}/hrd/lamaran?${q}`, { waitUntil: 'networkidle', timeout: 180_000 });
  const baris = page.locator('tbody tr').filter({ hasText: nama }).first();
  await baris.waitFor({ timeout: 30_000 });
  return baris;
}
async function menu(page: Page, baris: Locator, butir: string | RegExp) {
  await baris.getByRole('button', { name: /Tindakan lain untuk/ }).click();
  await page.locator('[role="menu"] button').filter({ hasText: butir }).first().click();
}
async function dialogTeratas(page: Page, berisi?: string | RegExp): Promise<Locator> {
  const d = berisi ? page.locator(DIALOG, { hasText: berisi }).last() : page.locator(DIALOG).last();
  await d.waitFor({ state: 'visible', timeout: 20_000 });
  // Isi yang dibaca SESUDAH jendela terbuka ("Membaca jawabannya…", "Membaca jadwal…").
  for (let i = 0; i < 40 && /Membaca|Memuat/.test(await d.innerText()); i++) await page.waitForTimeout(500);
  await page.waitForTimeout(500);
  return d;
}
async function tutupSemua(page: Page) {
  for (let i = 0; i < 5 && (await page.locator(DIALOG).count()) > 0; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
}

export async function ujiDelapanJendela(
  page: Page,
  fase: 'A' | 'B',
  folderPotret: string | null,
  label: string,
  /** Dari uji-layar: baris yang keadaannya belum disiapkan = "dilewati", bukan gagal. */
  opsi: { lewatiBilaTidakAda?: boolean } = {},
): Promise<HasilJendela[]> {
  const hasil: HasilJendela[] = [];
  const GALAT = /Application error|Terjadi kesalahan|Gagal memuat|gagal dibaca|tidak ditemukan/i;
  const potret = async (l: Locator, nomor: string, nama: string) => {
    if (!folderPotret) return null;
    mkdirSync(folderPotret, { recursive: true });
    const berkas = resolve(folderPotret, `${nomor}-${nama}-${label}.png`);
    await l.screenshot({ path: berkas });
    return berkas;
  };
  const coba = async (nomor: string, jendela: string, keadaan: string, jalan: () => Promise<Locator>, syarat: (teks: string) => string | null) => {
    try {
      const l = await jalan();
      const teks = rapikan(await l.innerText());
      const masalah = GALAT.test(teks) ? 'ada kalimat galat' : teks.length < 60 ? 'isinya kosong' : syarat(teks);
      const p = await potret(l, nomor, jendela.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      hasil.push({ jendela, keadaan, tampil: masalah === null, ket: masalah ?? `${teks.length} huruf`, teks, potret: p });
    } catch (e) {
      const pesan = (e as Error).message.split('\n')[0];
      // Baris Samaran yang keadaannya belum disiapkan: `bukaBaris()` tidak menemukannya.
      const tidakAda = (e as Error).message.includes('tbody tr');
      if (opsi.lewatiBilaTidakAda && tidakAda) {
        hasil.push({ jendela, keadaan, tampil: true, ket: 'dilewati: keadaan Samaran belum disiapkan', teks: '', potret: null });
      } else hasil.push({ jendela, keadaan, tampil: false, ket: `gagal dibuka: ${pesan}`, teks: '', potret: null });
    }
    await tutupSemua(page);
    console.log(`${hasil[hasil.length - 1].tampil ? '✓' : '✗'} ${jendela} — ${hasil[hasil.length - 1].ket}`);
  };

  if (fase === 'A') {
    await coba('1', 'Tinjau jawaban', 'Lolos CV · prescreening lewat aplikasi sudah dijawab — "Samaran — Uji 8 Jendela"', async () => {
      const b = await bukaBaris(page, 'LOLOS_CV', 'Samaran — Uji 8 Jendela');
      await b.getByRole('button', { name: 'Tinjau jawaban' }).click();
      return dialogTeratas(page);
    }, (t) => (t.includes('Samaran — Uji 8 Jendela') && /Jawaban|jawab/i.test(t) ? null : 'nama/jawaban tidak terbaca'));

    await coba('2', 'Jadwal ulang', 'Interview · terjadwal besok 10.00 — "Samaran — Interview 02"', async () => {
      const b = await bukaBaris(page, 'INTERVIEW', 'Samaran — Interview 02');
      await b.getByRole('button', { name: 'Jadwalkan ulang' }).click();
      const d = await dialogTeratas(page);
      // Jadwal lama ada di kotak isian (nilainya tidak ikut innerText) — dibaca dari nilainya.
      const nilai = (await d.locator('input, select').evaluateAll((el) => el.map((e) => (e as HTMLInputElement).value))).join(' ');
      if (!/10/.test(nilai)) throw new Error(`jam jadwal lama (10.00) tidak terisi: ${nilai.slice(0, 80)}`);
      return d;
    }, (t) => (/Interview 02/.test(t) ? null : 'nama kandidat tidak terbaca'));

    await coba('3', 'Kirim ulang undangan', 'Interview · terjadwal — "Samaran — Interview 02"', async () => {
      const b = await bukaBaris(page, 'INTERVIEW', 'Samaran — Interview 02');
      await menu(page, b, 'Kirim ulang undangan');
      return dialogTeratas(page);
    }, (t) => (/Interview 02/.test(t) ? null : 'nama kandidat tidak terbaca'));

    await coba('4', 'Kandidat menolak tawaran', 'Offering · penawaran dikirim — "Samaran — Interview 03"', async () => {
      const b = await bukaBaris(page, 'OFFERING', 'Samaran — Interview 03');
      await menu(page, b, 'Kandidat menolak tawaran');
      return dialogTeratas(page);
    }, (t) => (/Interview 03/.test(t) && /alasan/i.test(t) ? null : 'nama/pilihan alasan tidak terbaca'));

    await coba('6', 'Konfirmasi kirim', 'Psikotes · undangan terkirim, menunggu kandidat → jendela "Link tes…" → Kirim ulang ke kandidat → Email — "Samaran — Kandidat 24"', async () => {
      const b = await bukaBaris(page, 'PSIKOTES', 'Samaran — Kandidat 24');
      await menu(page, b, 'Link tes');
      const lt = await dialogTeratas(page);
      await lt.getByRole('button', { name: /^Email$/ }).click();
      return dialogTeratas(page, /Kirim/);
    }, (t) => (/@contoh\.test/.test(t) ? null : 'alamat tujuan tidak terbaca'));

    await coba('7', 'Ganti link', 'Psikotes · Detail kandidat (admin) → Riwayat & lainnya → Ganti link psikotes — "Samaran — Kandidat 24"', async () => {
      const b = await bukaBaris(page, 'PSIKOTES', 'Samaran — Kandidat 24');
      await menu(page, b, 'Detail kandidat');
      const d = await dialogTeratas(page);
      await d.getByRole('button', { name: /Riwayat & lainnya/ }).click();
      await d.getByRole('button', { name: 'Ganti link psikotes' }).click();
      const kotak = d.locator('div.bg-rose-50').last();
      await kotak.waitFor({ timeout: 15_000 });
      await kotak.scrollIntoViewIfNeeded();
      return kotak;
    }, (t) => (/alasan/i.test(t) ? null : 'kotak isian alasan tidak terbaca'));

    await coba('8', 'Riwayat sesi', 'Psikotes · Detail kandidat → Riwayat & lainnya → Catatan tindakan — "Samaran — Kandidat 24"', async () => {
      const b = await bukaBaris(page, 'PSIKOTES', 'Samaran — Kandidat 24');
      await menu(page, b, 'Detail kandidat');
      const d = await dialogTeratas(page);
      await d.getByRole('button', { name: /Riwayat & lainnya/ }).click();
      const ringkas = d.locator('details', { hasText: 'Catatan tindakan' }).last();
      await ringkas.locator('summary').click();
      await page.waitForTimeout(2500); // RiwayatSesi membaca catatannya sendiri sesudah terbuka
      await ringkas.scrollIntoViewIfNeeded();
      return ringkas;
    }, (t) => (t.length > 80 ? null : 'catatan tindakan kosong'));
  } else {
    await coba('5', 'Batalkan penolakan', 'Mengundurkan diri · penawaran ditolak — "Samaran — Interview 03"', async () => {
      const b = await bukaBaris(page, 'MENGUNDURKAN_DIRI', 'Samaran — Interview 03');
      await menu(page, b, 'Batalkan penolakan');
      return dialogTeratas(page);
    }, (t) => (/Interview 03/.test(t) ? null : 'nama kandidat tidak terbaca'));
  }
  return hasil;
}

async function main() {
  const [label = 'uji', fase = 'A', folder] = process.argv.slice(2);
  await pastikanStaging({ server: BASE });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const csrf = (await (await ctx.request.get(`${BASE}/api/auth/csrf`)).json()) as { csrfToken: string };
  await ctx.request.post(`${BASE}/api/auth/callback/credentials`, {
    form: { email: 'uji.admin@contoh.test', password: process.env.UJI_PASSWORD ?? '', csrfToken: csrf.csrfToken, callbackUrl: `${BASE}/hrd`, json: 'true' },
  });
  const page = await ctx.newPage();
  const galat: string[] = [];
  page.on('pageerror', (e) => galat.push(e.message));
  const hasil = await ujiDelapanJendela(page, fase === 'B' ? 'B' : 'A', folder ? resolve(folder) : null, label);
  await browser.close();
  mkdirSync(resolve('uji', 'hasil', 'kecepatan'), { recursive: true });
  writeFileSync(resolve('uji', 'hasil', 'kecepatan', `8-jendela-${label}-${fase}.json`), JSON.stringify({ label, fase, galat, hasil }, null, 1));
  const gagal = hasil.filter((h) => !h.tampil).length + galat.length;
  console.log(`\n${hasil.length - hasil.filter((h) => !h.tampil).length} tampil benar, ${hasil.filter((h) => !h.tampil).length} tidak; galat peramban: ${galat.length}`);
  if (gagal) process.exitCode = 1;
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('uji/kecepatan/uji-8-jendela.ts')) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
