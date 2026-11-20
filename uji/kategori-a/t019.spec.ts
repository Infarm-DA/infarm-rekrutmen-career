/**
 * T019 (+ penahan T016), 17 November 2026: kirim link psikotes massal lewat email
 * saat koneksi ke server putus di tengah jalan.
 *
 * Putusnya ditiru di BROWSER (`page.route`), dua bentuk:
 *   - permintaan tidak pernah sampai ke server (abort sebelum dikirim);
 *   - permintaan SAMPAI dan diproses server, tapi jawabannya hilang
 *     (`route.fetch()` lalu abort) — menguji pertanyaan STATUS_KIRIM supaya
 *     tidak ada link/surat kedua.
 */
import { mkdirSync } from 'node:fs';
import type { Page, Route } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLowongan, type Hrd } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';

const AWALAN = process.env.UJI_AWALAN ?? 'UJI-KA —';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-ka.';
const KELUAR = diLari('tangkap', 'uji/hasil/kategori-a');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png` });
const notifikasi = (page: Page) => page.locator('div.fixed.bottom-4.right-4');

type Kandidat = { id: string; nama: string; email: string };

async function siapkan(admin: Hrd, label: string): Promise<{ posisiId: string; kandidat: Kandidat[] }> {
  const kode = Date.now().toString(36);
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi: `${AWALAN} ${label} ${kode}` });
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

const aksiDari = (route: Route) => {
  try {
    return (JSON.parse(route.request().postData() ?? '{}') as { action?: string }).action ?? '';
  } catch {
    return '';
  }
};

async function mulaiKirim(page: Page, posisiId: string) {
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${posisiId}`);
  await page.getByRole('checkbox', { name: /Pilih semua yang ditampilkan/ }).check();
  await page.getByRole('button', { name: 'Kirim link psikotes…' }).click();
  const kirimBtn = page.getByRole('button', { name: /^Kirim (5 email|email ke 5 kandidat)$/ });
  await expect(kirimBtn).toBeEnabled({ timeout: 60_000 });
  await kirimBtn.click();
  await page.getByRole('dialog').last().getByRole('button', { name: /^(Ya, kirim sekarang|Kirim( \d+)? email|Kirim email ke \d+ kandidat)$/ }).click();
}

async function hitung(kandidat: Kandidat[]) {
  const hasil: Record<string, { kiriman: number; sesi: number }> = {};
  for (const k of kandidat) {
    const kiriman = await prisma.kirimanKandidat.count({ where: { applicationId: k.id, jenis: 'PSIKOTES', saluran: 'EMAIL' } });
    const l = await prisma.application.findUniqueOrThrow({ where: { id: k.id }, select: { testSessionId: true } });
    hasil[k.nama] = { kiriman, sesi: l.testSessionId ? 1 : 0 };
  }
  console.log('[T019] per kandidat (catatan kiriman · sesi):', JSON.stringify(hasil, null, 2));
  return hasil;
}

test('T019: koneksi putus 20 dtk + satu jawaban hilang → menunggu, lanjut, tepat satu per kandidat', async ({ admin }) => {
  const { posisiId, kandidat } = await siapkan(admin, 'Putus');
  const page = admin.page;
  let kirimKe = 0;
  let putusSampai = 0;
  let hilangJawaban = 0;
  await page.route('**/api/hrd/kiriman', async (route) => {
    const aksi = aksiDari(route);
    if (aksi === 'KIRIM') kirimKe += 1;
    if (aksi === 'KIRIM' && kirimKe === 2) putusSampai = Date.now() + 20_000;
    if ((aksi === 'KIRIM' || aksi === 'STATUS_KIRIM') && Date.now() < putusSampai) {
      await route.abort('connectionrefused');
      return;
    }
    if (aksi === 'KIRIM' && kirimKe === 4) {
      // Sampai ke server dan diproses, tapi jawabannya hilang.
      await route.fetch();
      hilangJawaban += 1;
      await route.abort('connectionreset');
      return;
    }
    await route.continue();
  });

  // T016: penahan "jangan tutup" aktif selama kiriman berjalan.
  const dialog: string[] = [];
  page.on('dialog', (d) => {
    dialog.push(d.type());
    void d.dismiss();
  });

  await mulaiKirim(page, posisiId);
  await expect(notifikasi(page).getByText('Koneksi terputus. Mencoba lagi otomatis.')).toBeVisible({ timeout: 60_000 });
  await foto(page, 't019-koneksi-putus');
  await page.close({ runBeforeUnload: true }).catch(() => undefined);
  await expect.poll(() => dialog.includes('beforeunload'), { timeout: 10_000 }).toBe(true);
  expect(page.isClosed(), 'T016: tab tidak tertutup selama kiriman berjalan').toBe(false);

  await expect(notifikasi(page).getByText('Selesai', { exact: true })).toBeVisible({ timeout: 240_000 });
  await foto(page, 't019-selesai');
  const teks = (await notifikasi(page).innerText()).replace(/\s+/g, ' ');
  console.log('[T019] notifikasi akhir:', teks);
  expect(hilangJawaban, 'satu jawaban dibuat hilang').toBe(1);
  const h = await hitung(kandidat);
  for (const [nama, x] of Object.entries(h)) {
    expect(x.kiriman, `${nama}: tepat satu catatan kiriman`).toBe(1);
    expect(x.sesi, `${nama}: tepat satu sesi`).toBe(1);
  }
});

test('T019: server tidak menjawab lebih dari 3 menit → berhenti dan sebut nama yang belum', async ({ admin }) => {
  test.setTimeout(10 * 60_000);
  const { posisiId, kandidat } = await siapkan(admin, 'Diam');
  const page = admin.page;
  let kirimKe = 0;
  await page.route('**/api/hrd/kiriman', async (route) => {
    const aksi = aksiDari(route);
    if (aksi === 'KIRIM') kirimKe += 1;
    if ((aksi === 'KIRIM' && kirimKe >= 2) || aksi === 'STATUS_KIRIM') {
      await route.abort('connectionrefused');
      return;
    }
    await route.continue();
  });
  page.on('dialog', (d) => void d.dismiss());
  await mulaiKirim(page, posisiId);
  await expect(notifikasi(page).getByText('Selesai', { exact: true })).toBeVisible({ timeout: 300_000 });
  await foto(page, 't019-server-diam');
  const teks = (await notifikasi(page).innerText()).replace(/\s+/g, ' ');
  console.log('[T019] notifikasi akhir:', teks);
  expect(teks).toContain('Server tidak menjawab. Belum diproses:');
  expect(teks).toContain('Kirim ulang dari tab Psikotes di Progress rekrutmen.');
  // Urutan kirim mengikuti tabel (terbaru dulu), jadi yang diproses belum tentu kandidat ke-1.
  const h = await hitung(kandidat);
  const diproses = kandidat.filter((k) => h[k.nama].sesi === 1);
  expect(diproses.length, 'hanya kandidat yang dikirim pertama yang diproses').toBe(1);
  for (const k of kandidat) {
    expect(teks.includes(k.nama), `${k.nama}: disebut kalau belum diproses`).toBe(h[k.nama].sesi === 0);
  }
});

test.afterAll(async () => {
  await prisma.$disconnect();
});
