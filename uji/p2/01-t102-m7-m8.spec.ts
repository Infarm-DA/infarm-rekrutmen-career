/**
 * Uji putaran 2 (20 November 2026) yang diminta pemilik — server lokal :3400,
 * STAGING, surat DITAHAN. Data "UJI-P2 —" / uji-p2.*@contoh.test, dibersihkan
 * sesudahnya lewat uji/f1f2/bersihkan.ts (lihat playwright.config.ts).
 *
 *  T102  kandidat dicadangkan SEBELUM jam interview → /u penilai tidak lagi
 *        menampilkan "Jadwal interview Anda".
 *  M7    Tidak lolos massal, tab DITUTUP di tengah jalan, dibuka lagi →
 *        semua yang dipilih tetap diproses, masing-masing satu surat.
 *  M8    kirim link psikotes massal, halaman DIMUAT ULANG di tengah jalan →
 *        lanjut sendiri, tanpa dobel dan tanpa terlewat.
 *
 * M7/M8 memperlambat permintaannya DI PERAMBAN (page.route), bukan di kode
 * aplikasi, supaya penutupan/muat ulang benar-benar terjadi di tengah.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLamaran, aksiLowongan, sesiDari, suratUntuk, tabDari, periksaTidakLolos, type Hrd } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { lowonganKasus } from '../e2e9j/_kasus';
import { kandidatBaru } from '../e2e9j/_e2e';
import { bukaLamaran } from '../f1f2/bantu';

const AWALAN = process.env.UJI_AWALAN ?? 'UJI-P2 —';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-p2.';
const KELUAR = diLari('tangkap', 'uji/hasil/p2');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png` });
const notifikasi = (page: Page) => page.locator('div.fixed.bottom-4.right-4');
const jamWib = (hari: number, jam: string) =>
  `${new Date(Date.now() + 7 * 3600_000 + hari * 86_400_000).toISOString().slice(0, 10)}T${jam}`;

/** Perlambat permintaan yang cocok `pola` + syarat badan, di halaman ini saja. */
async function perlambat(page: Page, pola: string, cocok: (badan: Record<string, unknown>) => boolean, ms = 3_000) {
  await page.route(pola, async (route) => {
    let badan: Record<string, unknown> = {};
    try {
      badan = JSON.parse(route.request().postData() ?? '{}');
    } catch {
      /* bukan JSON */
    }
    if (route.request().method() === 'POST' && cocok(badan)) await new Promise((r) => setTimeout(r, ms));
    await route.continue().catch(() => {
      /* tab ditutup / dimuat ulang: permintaan ini memang terputus */
    });
  });
}

test('T102: dicadangkan sebelum jam interview → /u penilai tanpa jadwal', async ({ admin, anon }) => {
  const L = await lowonganKasus(admin, 'T102', 'L4');
  const k = await kandidatBaru(admin, L, 'T102 kandidat');
  await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: L.id });
  const penilai = await prisma.positionUser.findMany({ where: { positionId: L.id, ikutInterview: true }, select: { id: true, email: true } });
  await kirim(admin.api, `/api/hrd/lamaran/${k.id}`, {
    action: 'INTERVIEW_LANGSUNG',
    mulai: jamWib(3, '10:00'),
    menit: 60,
    jenis: 'OFFLINE',
    lokasi: 'Kantor Infarm Bogor, Ruang Rapat 2',
    kabar: 'EMAIL',
    userIds: penilai.map((p) => p.id),
    tamu: [],
    sertakanForm: true,
  });
  const t = await prisma.resultLink.findFirstOrThrow({
    where: { testSessionId: await sesiDari(k.id), positionUser: { email: penilai[0].email } },
    select: { tokenId: true },
  });
  const alamat = new URL(rebuildResultLink(t.tokenId)).pathname;
  const sebelum = await (await anon.get(alamat)).text();
  expect(sebelum, 'sebelum dicadangkan: kotak jadwal tampil').toContain('Jadwal interview Anda');

  await aksiLamaran(admin.api, k.id, { action: 'CADANGAN', alasan: 'Uji putaran 2 — T102' });
  expect((await tabDari(k.id)).tab).toBe('CADANGAN');
  const sesudah = await (await anon.get(alamat)).text();
  expect(sesudah, 'sesudah dicadangkan: kotak jadwal hilang').not.toContain('Jadwal interview Anda');
  console.log('[T102] sebelum: ada kotak jadwal · sesudah: tidak ada');
});

test('M7: Tidak lolos massal, tab ditutup di tengah, dibuka lagi → semua diproses', async ({ admin }) => {
  const L = await lowonganKasus(admin, 'M7', 'L4');
  const K = [];
  for (let i = 1; i <= 4; i++) K.push(await kandidatBaru(admin, L, `M7 kandidat ${i}`));
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await perlambat(page, '**/api/hrd/lamaran/*', (b) => b.action === 'ABAIKAN');
  await bukaLamaran(page, 'BELUM_SCREENING', L.id);
  for (const k of K) await page.getByRole('checkbox', { name: `Pilih ${k.nama}` }).check();
  await page.getByRole('button', { name: /Tidak lolos/ }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Tidak lolos' });
  await expect(dlg).toBeVisible();
  // Pola B (mockup J03): tabel posisi & alasan. Alasan per orang: "Sama seperti
  // semua" diklik → jadi pilihan sendiri. Posisi diisi sekali di baris "Untuk
  // semua kandidat" (berlaku untuk baris yang belum punya posisi sendiri).
  for (const k of K) {
    const ubah = dlg.getByRole('button', { name: `Ubah alasan untuk ${k.nama}` });
    if (await ubah.count()) await ubah.click();
    await dlg.getByLabel(`Alasan untuk ${k.nama}`).selectOption({ index: 3 });
  }
  await dlg.getByLabel('Posisi untuk semua kandidat').selectOption({ label: L.nama });
  // Baris yang sudah punya posisi sendiri (tercatat/usulan) tidak ditimpa — samakan supaya maksud uji tetap.
  for (const k of K) {
    const p = dlg.getByLabel(`Posisi untuk ${k.nama}`);
    if (await p.count()) await p.selectOption({ label: L.nama });
  }
  // Putaran 3: saluran = kartu pilihan (radio); tombol akhir menyebut akibatnya.
  await dlg.getByRole('radio', { name: /^Email/ }).click();
  await (await periksaTidakLolos(page, dlg, K.length)).click();
  await expect(notifikasi(page).getByText(/^[12]\/4$/)).toBeVisible({ timeout: 90_000 });
  await foto(page, 'M7-sebelum-tab-ditutup');
  // Tab DITUTUP (tanpa dialog "tinggalkan halaman?"), lalu halaman HRD dibuka lagi di peramban yang sama.
  await page.close({ runBeforeUnload: false });
  const baru = await admin.page.context().newPage();
  await baru.goto(`/hrd/lamaran?posisi=${L.id}`);
  await expect(notifikasi(baru).getByText('· dilanjutkan')).toBeVisible({ timeout: 90_000 });
  await foto(baru, 'M7-dilanjutkan');
  await expect(notifikasi(baru).getByText('Selesai', { exact: true })).toBeVisible({ timeout: 180_000 });
  await foto(baru, 'M7-selesai');
  const laporan = [];
  for (const k of K) {
    const tab = (await tabDari(k.id)).tab;
    const surat = suratUntuk(k.email).length;
    laporan.push({ nama: k.nama, tab, surat });
  }
  console.log('[M7]', JSON.stringify(laporan));
  for (const x of laporan) {
    expect(x.tab, `${x.nama}: tab`).toBe('TIDAK_LOLOS');
    expect(x.surat, `${x.nama}: surat penolakan tepat satu`).toBe(1);
  }
  await baru.close();
});

test('M8: kirim link psikotes massal, dimuat ulang di tengah → lanjut, tanpa dobel/terlewat', async ({ admin }) => {
  const kode = Date.now().toString(36);
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi: `${AWALAN} M8 ${kode}` });
  const posisiId = r.posisi.id;
  await aksiLowongan(admin.api, posisiId, { action: 'PAKET', testCodes: ['PAPI'] });
  const K: { id: string; nama: string; email: string }[] = [];
  for (let i = 1; i <= 5; i++) {
    const nama = `${AWALAN} M8 ${i} ${kode}`;
    const email = `${EMAIL}m8-${kode}${i}@contoh.test`;
    const l = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
      source: 'REFERENSI', applicantName: nama, applicantEmail: email,
      phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
      positionId: posisiId, tahap: 'BELUM_SCREENING', paksa: true,
    });
    await kirim(admin.api, `/api/hrd/lamaran/${l.id}`, { action: 'LOLOS_CV', positionId: posisiId });
    K.push({ id: l.id, nama, email });
  }
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await perlambat(page, '**/api/hrd/kiriman', (b) => b.action === 'KIRIM', 2_500);
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${posisiId}`);
  await page.getByRole('checkbox', { name: /Pilih semua yang ditampilkan/ }).check();
  await page.getByRole('button', { name: 'Kirim link psikotes…' }).click();
  const kirimBtn = page.getByRole('button', { name: /^Kirim (5 email|email ke 5 kandidat)$/ });
  await expect(kirimBtn).toBeEnabled({ timeout: 60_000 });
  await kirimBtn.click();
  await page.getByRole('dialog').last().getByRole('button', { name: /^(Ya, kirim sekarang|Kirim( \d+)? email|Kirim email ke \d+ kandidat)$/ }).click();
  await expect(notifikasi(page).getByText(/^[12]\/5$/)).toBeVisible({ timeout: 90_000 });
  await foto(page, 'M8-sebelum-muat-ulang');
  await page.reload();
  await expect(notifikasi(page).getByText('· dilanjutkan')).toBeVisible({ timeout: 60_000 });
  await expect(notifikasi(page).getByText('Selesai', { exact: true })).toBeVisible({ timeout: 180_000 });
  await foto(page, 'M8-selesai');
  const laporan = [];
  for (const k of K) {
    const kiriman = await prisma.kirimanKandidat.count({ where: { applicationId: k.id, jenis: 'PSIKOTES', saluran: 'EMAIL' } });
    laporan.push({ nama: k.nama, kiriman, surat: suratUntuk(k.email).length });
  }
  console.log('[M8]', JSON.stringify(laporan));
  for (const x of laporan) {
    expect(x.kiriman, `${x.nama}: catatan kiriman`).toBe(1);
    expect(x.surat, `${x.nama}: surat tertahan`).toBe(1);
  }
});

test.afterAll(async () => {
  await prisma.$disconnect();
});
