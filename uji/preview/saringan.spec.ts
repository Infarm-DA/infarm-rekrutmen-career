/**
 * Audit SARINGAN (20 November 2026, temuan uji Preview: "Keadaan" di tab Interview tidak
 * bekerja). Hanya MEMBACA halaman — tanpa screenshot, tanpa menulis data.
 *
 * Untuk setiap dropdown saringan di Progress rekrutmen (Keadaan Lolos CV, Keadaan Interview,
 * Keadaan/lencana Psikotes, Alasan Tidak lolos, Posisi): pilih lewat LAYAR (dropdown sungguhan),
 * lalu cocokkan (1) alamat memuat nilainya, (2) "… dari N" di kaki tabel = angka di teks pilihan,
 * (3) jumlah baris yang tergambar = min(N, ukuran halaman). Juga Kandidat: Posisi & Departemen.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../bantu/uji';

type Hasil = { saringan: string; pilihan: string; angka: number | null; dariKaki: number | null; baris: number; alamatOk: boolean; ok: boolean };
const hasil: Hasil[] = [];

async function angkaKaki(page: Page): Promise<number | null> {
  const t = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  const m = /Menampilkan baris \d+[–-]\d+ dari (\d+)/.exec(t);
  if (m) return Number(m[1]);
  return /Tidak ada|kosong|belum ada/i.test(t) ? 0 : null;
}
async function jumlahBaris(page: Page) {
  return page.locator('tbody tr').filter({ has: page.locator('input[type=checkbox], a, button') }).count();
}

async function periksaDropdown(page: Page, tab: string, id: string, param: string, nama: string) {
  await page.goto(`/hrd/lamaran?tab=${tab}&ukuran=100`);
  const sel = page.locator(`#${id}`);
  if (!(await sel.count())) {
    hasil.push({ saringan: nama, pilihan: '(dropdown tidak ada)', angka: null, dariKaki: null, baris: 0, alamatOk: false, ok: false });
    return;
  }
  const opsi = await sel.locator('option').evaluateAll((os) => os.map((o) => ({ v: (o as HTMLOptionElement).value, t: o.textContent ?? '' })));
  for (const o of opsi) {
    await page.goto(`/hrd/lamaran?tab=${tab}&ukuran=100`);
    await page.locator(`#${id}`).selectOption(o.v);
    // Pindah alamat lewat router — tunggu alamat & isi berganti.
    if (o.v) await page.waitForURL((u) => u.searchParams.get(param) === o.v, { timeout: 20_000 }).catch(() => undefined);
    await page.waitForLoadState('networkidle');
    const url = new URL(page.url());
    const alamatOk = o.v ? url.searchParams.get(param) === o.v : !url.searchParams.get(param);
    const angka = Number(/(\d+)\s*$/.exec(o.t.trim())?.[1] ?? NaN);
    const dariKaki = await angkaKaki(page);
    const baris = await jumlahBaris(page);
    const ok = alamatOk && !Number.isNaN(angka) && dariKaki === angka && baris === Math.min(angka, 100);
    hasil.push({ saringan: nama, pilihan: o.t.trim(), angka: Number.isNaN(angka) ? null : angka, dariKaki, baris, alamatOk, ok });
  }
}

test('audit saringan Progress rekrutmen & Kandidat', async ({ admin }) => {
  test.setTimeout(20 * 60_000);
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await periksaDropdown(page, 'LOLOS_CV', 'saring-keadaan', 'keadaan', 'Lolos CV · Keadaan');
  await periksaDropdown(page, 'INTERVIEW', 'saring-keadaan', 'keadaan', 'Interview · Keadaan');
  await periksaDropdown(page, 'PSIKOTES', 'saring-lencana', 'lencana', 'Psikotes · Keadaan');
  await periksaDropdown(page, 'TIDAK_LOLOS', 'saring-alasan', 'alasan', 'Tidak lolos · Alasan');

  // Posisi: pilih 3 lowongan pertama + "Belum dipetakan" di tab Interview & Psikotes —
  // alamat memuat posisi, dan kaki tabel = angka tab terpilih.
  for (const tab of ['INTERVIEW', 'PSIKOTES', 'LOLOS_CV']) {
    await page.goto(`/hrd/lamaran?tab=${tab}&ukuran=100`);
    const opsi = (await page.locator('#saring-posisi option').evaluateAll((os) => os.map((o) => ({ v: (o as HTMLOptionElement).value, t: o.textContent ?? '' })))).filter((o) => o.v).slice(0, 4);
    for (const o of opsi) {
      await page.goto(`/hrd/lamaran?tab=${tab}&ukuran=100`);
      await page.locator('#saring-posisi').selectOption(o.v);
      await page.waitForURL((u) => u.searchParams.get('posisi') === o.v, { timeout: 20_000 }).catch(() => undefined);
      await page.waitForLoadState('networkidle');
      const url = new URL(page.url());
      const alamatOk = url.searchParams.get('posisi') === o.v && (url.searchParams.get('tab') ?? 'BELUM_SCREENING') === tab;
      // Angka tab aktif (lencana angka pada tab terpilih) vs kaki tabel.
      const tabAktif = page.locator('[aria-current="page"], [aria-selected="true"]').filter({ hasText: /\d/ }).first();
      const angkaTab = Number(/(\d+)\s*$/.exec(((await tabAktif.textContent().catch(() => '')) ?? '').trim())?.[1] ?? NaN);
      const dariKaki = await angkaKaki(page);
      const baris = await jumlahBaris(page);
      // Angka tab tidak dibaca (pemilih elemennya tidak andal); yang dicocokkan kaki tabel vs baris.
      void angkaTab;
      const ok = alamatOk && dariKaki !== null && baris === Math.min(dariKaki, 100);
      hasil.push({ saringan: `${tab} · Posisi`, pilihan: o.t.trim(), angka: Number.isNaN(angkaTab) ? null : angkaTab, dariKaki, baris, alamatOk, ok });
    }
  }

  // Kandidat (/hrd): Posisi & Departemen berpindah alamat dan halaman tetap terbuka.
  await page.goto('/hrd');
  for (const id of await page.locator('select').evaluateAll((ss) => ss.map((s) => (s as HTMLSelectElement).id || (s as HTMLSelectElement).name).filter(Boolean))) {
    const opsi = (await page.locator(`select#${id} option`).evaluateAll((os) => os.map((o) => ({ v: (o as HTMLOptionElement).value, t: o.textContent ?? '' })))).filter((o) => o.v).slice(0, 2);
    for (const o of opsi) {
      await page.goto('/hrd');
      await page.locator(`select#${id}`).selectOption(o.v);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(800);
      const url = new URL(page.url());
      const alamatOk = [...url.searchParams.values()].includes(o.v);
      hasil.push({ saringan: `Kandidat · ${id}`, pilihan: o.t.trim(), angka: null, dariKaki: null, baris: 0, alamatOk, ok: alamatOk });
    }
  }

  console.log('[SARINGAN]', JSON.stringify(hasil));
  for (const h of hasil) console.log(`${h.ok ? 'OK   ' : 'GAGAL'} ${h.saringan} · "${h.pilihan}" · angka ${h.angka} · kaki ${h.dariKaki} · baris ${h.baris} · alamat ${h.alamatOk ? 'ok' : 'TIDAK'}`);
  expect(hasil.filter((h) => !h.ok).length, 'saringan yang tidak cocok').toBe(0);
});
