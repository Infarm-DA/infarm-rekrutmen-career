/**
 * Bagian F — Uji klik singkat (6 November 2026): tombol yang di putaran E2E pertama
 * hanya diuji lewat API, sekarang ditekan di layar. Surat ditahan, data "UJI-E2E —".
 */
import type { Page } from '@playwright/test';
import { kosongkanJatahUji } from './_kasus';
import { test, expect, aksiLamaran, sesiDari, type KandidatUji } from '../bantu/uji';
import { bacaTabSatuLamaran } from '../bantu/db';
import { bacaData, cek, coba, kandidatBaru, prisma, siapkanLowongan, simpanData, type DataE2E } from './_e2e';
import { fotoKasus } from './_bukti';

const B = 'F. Klik tombol';
const K: Record<string, KandidatUji> = {};
let d: DataE2E;
const tanggalWib = (hari: number) => new Date(Date.now() + hari * 86_400_000 + 7 * 3600_000).toISOString().slice(0, 10);
const tab = async (id: string) => (await bacaTabSatuLamaran(id))?.tab ?? 'tidak ada';

async function bukaInterview(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${d.L4!.id}&ukuran=100`);
  await expect(page.getByRole('heading', { name: 'Progress rekrutmen' })).toBeVisible({ timeout: 30_000 });
}
async function menuBaris(page: Page, k: KandidatUji, butir: string) {
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: `Tindakan lain untuk ${k.nama}` }).click();
  await page.getByText(butir, { exact: true }).last().click();
}

test.beforeEach(kosongkanJatahUji);

test.beforeAll(() => {
  d = bacaData();
  for (const [l, k] of Object.entries(d.kandidat)) if (l.startsWith('F')) K[l] = k;
});

test('F0. siapkan kandidat L4 di Interview', async ({ admin }) => {
  d = await siapkanLowongan(admin);
  for (const l of ['Fwa', 'Fulang', 'Fcad', 'Foffer', 'Fhadir']) {
    K[l] = await kandidatBaru(admin, d.L4!, l);
    await aksiLamaran(admin.api, K[l].id, { action: 'LOLOS_CV', positionId: d.L4!.id });
    d.kandidat[l] = K[l];
  }
  simpanData(d);
  // Fulang, Fcad, Foffer, Fhadir sudah terjadwal lewat WhatsApp; yang diuji tombol sesudahnya.
  const pen = await prisma.positionUser.findMany({ where: { positionId: d.L4!.id, ikutInterview: true, isActive: true }, select: { id: true } });
  for (const k of [K.Fulang, K.Fcad, K.Foffer, K.Fhadir]) {
    const r = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'INTERVIEW_LANGSUNG', mulai: `${tanggalWib(3)}T10:00`, menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor', kabar: 'WHATSAPP', userIds: pen.map((u) => u.id), tamu: [], sertakanForm: true, formValidForDays: 14 });
    expect(r.status, String(r.json.message ?? '')).toBe(200);
  }
  cek(B, 'F0 Persiapan', '5 kandidat L4', 'semua di tab Interview', await Promise.all(Object.values(K).map((k) => tab(k.id))), (await Promise.all(Object.values(K).map((k) => tab(k.id)))).every((t) => t === 'INTERVIEW'));
});

test('F1. Jadwal lewat WhatsApp: klik sampai antrean', async ({ admin }) => {
  const page = admin.page;
  await bukaInterview(page);
  await page.getByRole('row').filter({ hasText: K.Fwa.nama }).getByRole('button', { name: /Atur jadwal/ }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('Jadwal per kandidat', { timeout: 30_000 });
  await dlg.getByRole('button', { name: 'Online', exact: true }).click();
  await dlg.getByPlaceholder('https://meet.google.com/…').first().fill('https://meet.google.com/e2e-klik');
  const baris = dlg.getByRole('row').filter({ hasText: K.Fwa.nama });
  await baris.getByLabel(`Tanggal interview ${K.Fwa.nama}`).fill(tanggalWib(2));
  await baris.locator('select').nth(0).selectOption('09');
  await baris.locator('select').nth(1).selectOption('00');
  await dlg.getByRole('button', { name: 'WhatsApp (antrean)', exact: true }).click();
  const b1 = await fotoKasus(page, 'F1', 'jendela jadwal whatsapp');
  await dlg.getByRole('button', { name: /Simpan & buka antrean WhatsApp/ }).click();
  await page.getByRole('button', { name: 'Ya, simpan & kirim' }).click();
  await expect.poll(async () => (await prisma.testSession.findFirst({ where: { applications: { some: { id: K.Fwa.id } } }, select: { interviewAt: true } }))?.interviewAt ?? null, { timeout: 60_000 }).not.toBeNull();
  await expect(page.getByRole('button', { name: 'Siapkan pesan' }).first()).toBeVisible({ timeout: 60_000 });
  const b2 = await fotoKasus(page, 'F1', 'antrean whatsapp terbuka');
  const butir = await prisma.kirimanKandidat.count({ where: { applicationId: K.Fwa.id, saluran: 'WHATSAPP', status: 'DISIAPKAN_WA' } });
  cek(B, 'F1 Jadwal WhatsApp', 'klik Atur jadwal → WhatsApp → Simpan', 'jadwal tersimpan, butir antrean tercatat, Siapkan pesan tampil', { butir, b1 }, butir > 0, b2);
  await page.keyboard.press('Escape');
});

test('F2. Jadwalkan ulang: klik dengan alasan', async ({ admin }) => {
  const page = admin.page;
  await bukaInterview(page);
  // Baris Terjadwal bisa menampilkannya sebagai tombol sendiri; `.last()` di menu ⋯
  // bisa kena baris kandidat lain, jadi dibatasi ke barisnya dulu.
  const tombolBaris = page.getByRole('row').filter({ hasText: K.Fulang.nama }).getByRole('button', { name: 'Jadwalkan ulang', exact: true });
  if (await tombolBaris.count()) await tombolBaris.click();
  else {
    await page.getByRole('row').filter({ hasText: K.Fulang.nama }).getByRole('button', { name: `Tindakan lain untuk ${K.Fulang.nama}` }).click();
    await page.getByRole('menu').getByText('Jadwalkan ulang', { exact: true }).click();
  }
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('Jadwal baru', { timeout: 30_000 });
  await dlg.locator('input[type=date]').first().fill(tanggalWib(5));
  await dlg.locator('select').nth(0).selectOption('13');
  await dlg.locator('select').nth(1).selectOption('30');
  await dlg.getByPlaceholder(/Kandidat tidak hadir, minta dijadwalkan ulang/).fill('Bentrok rapat (uji klik).');
  await dlg.getByRole('button', { name: 'WhatsApp', exact: true }).click();
  const b1 = await fotoKasus(page, 'F2', 'jendela jadwalkan ulang');
  await dlg.getByRole('button', { name: /Simpan & kabari kandidat/ }).click();
  await page.getByRole('button', { name: 'Ya, simpan & kabari' }).click();
  const sid = await sesiDari(K.Fulang.id);
  await expect.poll(() => prisma.jadwalInterviewRiwayat.count({ where: { testSessionId: sid } }), { timeout: 60_000 }).toBeGreaterThan(0);
  const rw = await prisma.jadwalInterviewRiwayat.findFirst({ where: { testSessionId: sid }, orderBy: { dibuatPada: 'desc' }, select: { alasan: true } });
  const b2 = await fotoKasus(page, 'F2', 'sesudah jadwalkan ulang');
  cek(B, 'F2 Jadwalkan ulang', 'klik Jadwalkan ulang → alasan → Simpan', 'jadwal lama di riwayat beserta alasan', { alasan: rw?.alasan, b1 }, rw?.alasan === 'Bentrok rapat (uji klik).', b2);
});

test('F3. Cadangkan: klik', async ({ admin }) => {
  const page = admin.page;
  await bukaInterview(page);
  await menuBaris(page, K.Fcad, 'Cadangkan');
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  const area = dlg.locator('textarea');
  if (await area.count()) await area.first().fill('Dicadangkan (uji klik).');
  const b1 = await fotoKasus(page, 'F3', 'jendela cadangkan');
  await dlg.getByRole('button', { name: 'Cadangkan', exact: true }).click();
  await expect.poll(() => tab(K.Fcad.id), { timeout: 60_000 }).toBe('CADANGAN');
  await page.goto(`/hrd/lamaran?tab=CADANGAN&posisi=${d.L4!.id}&ukuran=100`);
  const ada = await page.getByRole('row').filter({ hasText: K.Fcad.nama }).count();
  const b2 = await fotoKasus(page, 'F3', 'di tab cadangan');
  cek(B, 'F3 Cadangkan', 'klik Cadangkan', 'kandidat di tab Cadangan', { ada, b1 }, ada === 1, b2);
});

test('F4. Catat penawaran: klik di halaman sesi', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  const sid = await sesiDari(K.Foffer.id);
  await prisma.testSession.update({ where: { id: sid }, data: { interviewAt: new Date(Date.now() - 2 * 3600_000) } });
  await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'PINDAH_OFFERING' });
  await page.goto(`/hrd/lamaran?tab=OFFERING&posisi=${d.L4!.id}&ukuran=100`);
  await menuBaris(page, K.Foffer, 'Detail kandidat');
  await page.getByRole('link', { name: 'Buka halaman sesi' }).click();
  await page.waitForURL(/\/hrd\/sessions\//, { timeout: 30_000 });
  await page.locator('#status-penawaran').selectOption('SENT');
  await page.locator('#posisi-penawaran').fill('Staff uji klik');
  await page.locator('#gaji-penawaran').fill('5000000');
  const b1 = await fotoKasus(page, 'F4', 'panel penawaran terisi');
  await page.locator('#status-penawaran').locator('xpath=ancestor::*[.//button][1]').getByRole('button', { name: /Simpan|Catat/ }).first().click();
  await expect.poll(async () => (await prisma.hiringProgress.findUnique({ where: { testSessionId: sid }, select: { offerStatus: true } }))?.offerStatus ?? null, { timeout: 60_000 }).toBe('SENT');
  const b2 = await fotoKasus(page, 'F4', 'penawaran tersimpan');
  const p = await prisma.hiringProgress.findUnique({ where: { testSessionId: sid }, select: { offerPosition: true } });
  cek(B, 'F4 Catat penawaran', 'isi panel → Simpan', 'status Dikirim & posisi tersimpan', { posisi: p?.offerPosition, b1 }, p?.offerPosition === 'Staff uji klik', b2);
});

test('F5. Tandai tidak hadir: jendela tetap terbuka, lencana & tombol berganti', async ({ admin }) => {
  const page = admin.page;
  const sid = await sesiDari(K.Fhadir.id);
  await prisma.testSession.update({ where: { id: sid }, data: { interviewAt: new Date(Date.now() - 2 * 3600_000) } });
  await bukaInterview(page);
  await page.getByRole('row').filter({ hasText: K.Fhadir.nama }).getByRole('button', { name: 'Tinjau hasil' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('penilai mengisi', { timeout: 30_000 });
  await dlg.getByRole('button', { name: 'Tandai tidak hadir', exact: true }).click();
  await expect(dlg.getByRole('button', { name: 'Hapus tanda tidak hadir' })).toBeVisible({ timeout: 30_000 });
  await expect(dlg.getByText('Tidak hadir', { exact: true }).first()).toBeVisible();
  const offeringMati = await dlg.getByRole('button', { name: 'Pindahkan ke Offering' }).isDisabled();
  const b1 = await fotoKasus(page, 'F5', 'tertanda tidak hadir jendela terbuka');
  const db1 = await prisma.testSession.findUniqueOrThrow({ where: { id: sid }, select: { tidakHadirPada: true } });
  cek(B, 'F5 Tandai tidak hadir', 'klik Tandai', 'jendela tetap terbuka, lencana Tidak hadir, tombol jadi Hapus tanda, Offering mati, tersimpan', { offeringMati, tersimpan: Boolean(db1.tidakHadirPada) }, offeringMati && Boolean(db1.tidakHadirPada), b1);
  await dlg.getByRole('button', { name: 'Hapus tanda tidak hadir' }).click();
  await expect(dlg.getByRole('button', { name: 'Tandai tidak hadir', exact: true })).toBeVisible({ timeout: 30_000 });
  const db2 = await prisma.testSession.findUniqueOrThrow({ where: { id: sid }, select: { tidakHadirPada: true } });
  const b2 = await fotoKasus(page, 'F5', 'tanda dihapus jendela terbuka');
  cek(B, 'F5 Tandai tidak hadir', 'klik Hapus tanda', 'tombol kembali, tanda terhapus, jendela tetap terbuka', { terhapus: db2.tidakHadirPada === null }, db2.tidakHadirPada === null, b2);
});
