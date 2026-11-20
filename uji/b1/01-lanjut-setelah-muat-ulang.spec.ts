/**
 * B1: kirim link psikotes massal lewat email, muat ulang di tengah jalan,
 * pengiriman dilanjutkan otomatis, dan tiap kandidat tetap menerima TEPAT SATU
 * surat. Jalankan lewat uji/b1/playwright.config.ts.
 *
 * Permintaan KIRIM diperlambat di peramban (page.route) supaya muat ulang
 * benar-benar terjadi di tengah: tanpa itu lima surat tertahan selesai dalam
 * hitungan detik.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLowongan, suratUntuk, type Hrd } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';

const AWALAN = process.env.UJI_AWALAN ?? 'UJI-B1 —';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-b1.';
// Folder lari ini (uji/bantu/keluaran.ts) — dulu selalu uji/hasil/b1, ditimpa tiap lari.
const KELUAR = diLari('tangkap', 'uji/hasil/b1');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png` });

type Kandidat = { id: string; nama: string; email: string };

async function siapkan(admin: Hrd, label: string): Promise<{ posisiId: string; kandidat: Kandidat[] }> {
  const kode = Date.now().toString(36);
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', {
    jabatan: 'Staff',
    posisi: `${AWALAN} ${label} ${kode}`,
  });
  const posisiId = r.posisi.id;
  await aksiLowongan(admin.api, posisiId, { action: 'PAKET', testCodes: ['PAPI'] });
  const kandidat: Kandidat[] = [];
  for (let i = 1; i <= 5; i++) {
    const nama = `${AWALAN} ${label} ${i} ${kode}`;
    const email = `${EMAIL}${kode}${i}@contoh.test`;
    const l = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
      source: 'REFERENSI',
      applicantName: nama,
      applicantEmail: email,
      phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
      positionId: posisiId,
      tahap: 'BELUM_SCREENING',
      paksa: true,
    });
    await kirim(admin.api, `/api/hrd/lamaran/${l.id}`, { action: 'LOLOS_CV', positionId: posisiId });
    kandidat.push({ id: l.id, nama, email });
  }
  return { posisiId, kandidat };
}

/** Perlambat setiap KIRIM 2,5 detik, di halaman ini saja. */
async function perlambat(page: Page) {
  await page.route('**/api/hrd/kiriman', async (route) => {
    let aksi = '';
    try {
      aksi = (JSON.parse(route.request().postData() ?? '{}') as { action?: string }).action ?? '';
    } catch {
      /* bukan JSON */
    }
    if (aksi === 'KIRIM') await new Promise((r) => setTimeout(r, 2_500));
    await route.continue().catch(() => {
      /* halaman sudah dimuat ulang: permintaan ini memang terputus */
    });
  });
}

const notifikasi = (page: Page) => page.locator('div.fixed.bottom-4.right-4');

async function mulaiKirim(page: Page, posisiId: string) {
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${posisiId}`);
  await page.getByRole('checkbox', { name: /Pilih semua yang ditampilkan/ }).check();
  await page.getByRole('button', { name: 'Kirim link psikotes…' }).click();
  const kirimBtn = page.getByRole('button', { name: /^Kirim (5 email|email ke 5 kandidat)$/ });
  await expect(kirimBtn).toBeEnabled({ timeout: 60_000 });
  await kirimBtn.click();
  await page.getByRole('dialog').last().getByRole('button', { name: /^(Ya, kirim sekarang|Kirim( \d+)? email|Kirim email ke \d+ kandidat)$/ }).click();
}

async function tungguLaluMuatUlang(page: Page, nama: string) {
  // Tunggu 1 atau 2 kandidat selesai, baru muat ulang (F5).
  await expect(notifikasi(page).getByText(/^[12]\/5$/)).toBeVisible({ timeout: 90_000 });
  await foto(page, `${nama}-sebelum-muat-ulang`);
  await page.reload();
  await expect(notifikasi(page).getByText('· dilanjutkan')).toBeVisible({ timeout: 60_000 });
  await foto(page, `${nama}-dilanjutkan`);
  await expect(notifikasi(page).getByText('Selesai', { exact: true })).toBeVisible({ timeout: 180_000 });
  await foto(page, `${nama}-selesai`);
  // Kiriman yang dilanjutkan menyegarkan tabelnya sendiri (NotifikasiKirim).
  await expect(page.getByRole('row').filter({ hasText: 'Belum dikirim' })).toHaveCount(0, { timeout: 60_000 });
  await foto(page, `${nama}-tabel-diperbarui`);
}

async function periksaSatuSurat(kandidat: Kandidat[]) {
  const laporan: Record<string, { kiriman: number; surat: number; sesi: number }> = {};
  for (const k of kandidat) {
    const kiriman = await prisma.kirimanKandidat.count({
      where: { applicationId: k.id, jenis: 'PSIKOTES', saluran: 'EMAIL' },
    });
    const surat = suratUntuk(k.email).length;
    const lamaran = await prisma.application.findUniqueOrThrow({ where: { id: k.id }, select: { testSessionId: true } });
    const sesi = lamaran.testSessionId ? 1 : 0;
    laporan[k.nama] = { kiriman, surat, sesi };
  }
  console.log('[B1] per kandidat (catatan kiriman · surat tertahan · sesi):', JSON.stringify(laporan, null, 2));
  for (const [nama, x] of Object.entries(laporan)) {
    expect(x.kiriman, `${nama}: catatan kiriman`).toBe(1);
    expect(x.surat, `${nama}: surat tertahan`).toBe(1);
    expect(x.sesi, `${nama}: sesi tes`).toBe(1);
  }
}

test('satu tab: muat ulang di tengah, dilanjutkan, satu surat per kandidat', async ({ admin }) => {
  const { posisiId, kandidat } = await siapkan(admin, 'Satu tab');
  await perlambat(admin.page);
  await mulaiKirim(admin.page, posisiId);
  await tungguLaluMuatUlang(admin.page, 'satu-tab');
  await periksaSatuSurat(kandidat);
});

test('dua tab terbuka: tab pengirim dimuat ulang, tetap satu surat per kandidat', async ({ admin }) => {
  const { posisiId, kandidat } = await siapkan(admin, 'Dua tab');
  // Tab kedua di peramban (konteks) yang SAMA, terbuka di Progress rekrutmen.
  const tabDua = await admin.page.context().newPage();
  await tabDua.goto('/hrd/lamaran?tab=PSIKOTES');
  await perlambat(admin.page);
  await mulaiKirim(admin.page, posisiId);
  await tungguLaluMuatUlang(admin.page, 'dua-tab');
  // Beri tab kedua satu putaran pemeriksaan (15 dtk) untuk membuktikan ia tidak ikut mengirim.
  await tabDua.waitForTimeout(20_000);
  await expect(notifikasi(tabDua).getByText('· dilanjutkan')).toHaveCount(0);
  await foto(tabDua, 'dua-tab-tab-kedua');
  await periksaSatuSurat(kandidat);
  await tabDua.close();
});

test.afterAll(async () => {
  await prisma.$disconnect();
});
