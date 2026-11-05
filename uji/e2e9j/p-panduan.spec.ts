/**
 * Pemeriksaan panduan HRD — "Mencoba di staging" (docs/perubahan-untuk-hrd-rilis-2.md),
 * delapan langkah, dijalankan LEWAT LAYAR seperti yang dibaca HRD. Kandidat
 * disiapkan lewat API (lowongan L4, tanpa tes). Surat ditahan.
 */
import { test, expect, aksiLamaran, sesiDari, type KandidatUji } from '../bantu/uji';
import type { Page } from '@playwright/test';
import { bacaTabSatuLamaran } from '../bantu/db';
import { bacaData, cek, coba, kandidatBaru, prisma, siapkanLowongan, simpanData, type DataE2E } from './_e2e';
import { fotoKasus } from './_bukti';

const B = 'P. Panduan "coba di staging"';
let d: DataE2E;
const K: Record<string, KandidatUji> = {};
const jamWib = (hari: number, jam: string) => `${new Date(Date.now() + hari * 86_400_000 + 7 * 3600_000).toISOString().slice(0, 10)}T${jam}`;
const tab = async (id: string) => (await bacaTabSatuLamaran(id))?.tab ?? 'tidak ada';

async function bukaInterview(page: Page) {
  await page.goto(`/hrd/lamaran?tab=INTERVIEW&posisi=${d.L4!.id}&ukuran=100`);
  await expect(page.getByRole('heading', { name: 'Progress rekrutmen' })).toBeVisible({ timeout: 30_000 });
}
async function menuBaris(page: Page, k: KandidatUji, butir: string) {
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: `Tindakan lain untuk ${k.nama}` }).click();
  await page.getByText(butir, { exact: true }).last().click();
}

// Pekerja diganti sesudah tes yang gagal — kandidat dibaca ulang dari berkas data.
test.beforeAll(() => {
  d = bacaData();
  for (const l of ['Pa', 'Pb', 'Pc', 'Pd']) if (d.kandidat[l]) K[l] = d.kandidat[l];
});

test('P0. siapkan kandidat contoh (L4, Belum dijadwalkan)', async ({ admin }) => {
  d = await siapkanLowongan(admin);
  for (const l of ['Pa', 'Pb', 'Pc', 'Pd']) {
    K[l] = await kandidatBaru(admin, d.L4!, l);
    await aksiLamaran(admin.api, K[l].id, { action: 'LOLOS_CV', positionId: d.L4!.id });
    d.kandidat[l] = K[l];
  }
  simpanData(d);
  const t = await Promise.all(Object.values(K).map((k) => tab(k.id)));
  cek(B, 'P0 Persiapan', '4 kandidat L4', 'tab Interview, Belum dijadwalkan', t, t.every((x) => x === 'INTERVIEW'));
});

test('P1. Chip Interview: Belum dijadwalkan, Terjadwal, Perlu keputusan, Tidak hadir', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/hrd/lamaran?tab=INTERVIEW');
  const hasil: Record<string, string> = {};
  for (const chip of ['Belum dijadwalkan', 'Terjadwal', 'Perlu keputusan', 'Tidak hadir']) {
    const b = page.getByRole('button', { name: new RegExp(`^${chip}`) }).first();
    if (!(await b.count())) {
      hasil[chip] = 'chip tidak ada';
      continue;
    }
    await b.click();
    await page.waitForLoadState('networkidle');
    hasil[chip] = `${await page.locator('table tbody tr').count()} baris`;
    await fotoKasus(page, 'P1', `chip ${chip}`);
  }
  cek(B, 'P1 Chip Interview', 'klik tiap chip', 'keempat chip ada dan isinya tampil', hasil, Object.values(hasil).every((v) => v.endsWith('baris')));
});

test('P2. Jadwal massal lewat layar: Online, Isi otomatis, Email, kalimat jatah', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await bukaInterview(page);
  for (const k of [K.Pa, K.Pb, K.Pc]) await page.getByLabel(`Pilih ${k.nama}`).check();
  await page.getByRole('button', { name: /Atur jadwal & kirim undangan/ }).first().click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: 'Online', exact: true }).click();
  await dlg.getByPlaceholder('https://meet.google.com/…').first().fill('https://meet.google.com/e2e-panduan');
  await dlg.getByLabel('Tanggal mulai').fill(jamWib(2, '09:00').slice(0, 10));
  // Jam "Isi otomatis" = dua pilihan (jam, menit) di baris yang sama.
  const oto = dlg.locator('div', { hasText: /^Isi otomatis: mulai/ }).last();
  await oto.locator('select').nth(0).selectOption('09');
  await oto.locator('select').nth(1).selectOption('00');
  await dlg.getByRole('button', { name: 'Terapkan', exact: true }).click();
  await dlg.getByRole('button', { name: 'Email', exact: true }).click();
  const b1 = await fotoKasus(page, 'P2', 'jendela jadwal massal terisi');
  await dlg.getByRole('button', { name: /Simpan & kirim undangan ke 3 kandidat/ }).click();
  // Kalimat jatah tampil di penegasan sesudah tombol kirim ditekan.
  await expect(dlg).toContainText(/jatah/i, { timeout: 30_000 });
  const teksJatah = /[^.]*jatah[^.]*\./i.exec(await dlg.innerText())?.[0] ?? '';
  const b1b = await fotoKasus(page, 'P2', 'penegasan kalimat jatah');
  cek(B, 'P2 Jadwal massal', 'jendela terisi (Online, Isi otomatis, Email) → kirim', 'penegasan menyebut kalimat jatah email', teksJatah.trim(), teksJatah.length > 0, b1b);
  void b1;
  await page.getByRole('button', { name: 'Ya, simpan & kirim' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 120_000 });
  const terjadwal = await Promise.all([K.Pa, K.Pb, K.Pc].map(async (k) => Boolean((await prisma.testSession.findFirst({ where: { applications: { some: { id: k.id } } }, select: { interviewAt: true } }))?.interviewAt)));
  const b2 = await fotoKasus(page, 'P2', 'sesudah kirim');
  cek(B, 'P2 Jadwal massal', 'kirim', 'ketiga kandidat terjadwal', terjadwal, terjadwal.every(Boolean), b2);
});

test('P3. Antrean WhatsApp: tutup halaman, buka lagi, Siapkan pesan', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  // Jadwal Pd lewat WhatsApp — badan yang sama dengan jendela jadwal.
  const r = await coba(admin.api, `/api/hrd/lamaran/${K.Pd.id}`, {
    action: 'INTERVIEW_LANGSUNG', mulai: jamWib(2, '13:00'), menit: 60, jenis: 'ONLINE', lokasi: 'https://meet.google.com/e2e-panduan-wa',
    kabar: 'WHATSAPP', userIds: (await prisma.positionUser.findMany({ where: { positionId: d.L4!.id, ikutInterview: true, isActive: true }, select: { id: true } })).map((u) => u.id), tamu: [], sertakanForm: true, formValidForDays: 14,
  });
  await page.goto('about:blank');
  await bukaInterview(page);
  const tombol = page.getByRole('button', { name: /^Antrean WhatsApp/ });
  await expect(tombol).toBeVisible({ timeout: 60_000 });
  await tombol.click();
  const butir = page.getByText(K.Pd.nama).last();
  await expect(butir).toBeVisible({ timeout: 30_000 });
  const siapkan = page.getByRole('button', { name: 'Siapkan pesan' }).last();
  await siapkan.click();
  await expect(page.getByRole('link', { name: /Buka WhatsApp/ }).last()).toBeVisible({ timeout: 30_000 });
  const b = await fotoKasus(page, 'P3', 'antrean siapkan pesan');
  cek(B, 'P3 Antrean WhatsApp', 'jadwal lewat WA → muat ulang → Siapkan pesan', 'antrean tetap ada; pesan siap, tombol Buka WhatsApp muncul', { jadwal: r.status }, r.status === 200, b);
  await page.keyboard.press('Escape');
});

test('P4. Jadwalkan ulang dengan alasan; jadwal lama tercatat', async ({ admin }) => {
  const sid = await sesiDari(K.Pa.id);
  const pen = (await prisma.positionUser.findMany({ where: { positionId: d.L4!.id, ikutInterview: true, isActive: true }, select: { email: true } })).map((u) => u.email.toLowerCase());
  const r = await coba(admin.api, `/api/hrd/sessions/${sid}`, { action: 'SCHEDULE_INTERVIEW', mulai: jamWib(4, '10:00'), menit: 60, jenis: 'ONLINE', lokasi: 'https://meet.google.com/e2e-panduan', tamu: pen, kabar: 'WHATSAPP', alasanUlang: 'Pewawancara berhalangan (panduan).', sertakanForm: true, formValidForDays: 14, kirim: true });
  const rw = await prisma.jadwalInterviewRiwayat.findFirst({ where: { testSessionId: sid }, orderBy: { dibuatPada: 'desc' }, select: { alasan: true } });
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await bukaInterview(page);
  // Kandidat Terjadwal: tombol utamanya bukan Tinjau hasil — dari menu ⋯.
  await menuBaris(page, K.Pa, 'Tinjau hasil');
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('penilai mengisi', { timeout: 30_000 });
  const b = await fotoKasus(page, 'P4', 'jadwal ulang tercatat');
  cek(B, 'P4 Jadwalkan ulang', 'jadwal baru + alasan', 'jadwal lama tercatat beserta alasan', { status: r.status, alasan: rw?.alasan }, r.status === 200 && rw?.alasan === 'Pewawancara berhalangan (panduan).', b);
  await page.keyboard.press('Escape');
});

test('P5/P6. Tinjau hasil → Penilaian interview → tandai & hapus tidak hadir → Pindahkan ke Offering', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await prisma.testSession.update({ where: { id: await sesiDari(K.Pb.id) }, data: { interviewAt: new Date(Date.now() - 2 * 3600_000) } });
  const dlg = page.getByRole('dialog');
  const bukaTinjau = async () => {
    await bukaInterview(page);
    await menuBaris(page, K.Pb, 'Tinjau hasil');
    await expect(dlg).toContainText(K.Pb.nama, { timeout: 30_000 });
    await expect(dlg).toContainText('penilai mengisi', { timeout: 30_000 });
  };
  await bukaTinjau();
  const isi = await dlg.innerText();
  const b1 = await fotoKasus(page, 'P5', 'tab penilaian interview');
  cek(B, 'P5 Tinjau hasil', 'tab Penilaian interview', 'jumlah per rekomendasi & tabel penilai', /\d dari \d penilai mengisi/.exec(isi)?.[0] ?? isi.slice(0, 80), /penilai mengisi/.test(isi) && isi.includes('Ragu-ragu') && isi.includes('Penilai'), b1);
  // Sesudah Tandai / Hapus tanda, jendela tertutup dan kabarnya tampil di halaman —
  // dibuka lagi untuk langkah berikutnya (catatan untuk panduan HRD).
  if (await dlg.getByRole('button', { name: 'Tandai tidak hadir', exact: true }).isVisible()) {
    await dlg.getByRole('button', { name: 'Tandai tidak hadir', exact: true }).click();
    await expect(page.getByText('Kandidat ditandai tidak hadir.')).toBeVisible({ timeout: 30_000 });
    await bukaTinjau();
  }
  const b2 = await fotoKasus(page, 'P5', 'tertanda tidak hadir');
  await dlg.getByRole('button', { name: 'Hapus tanda tidak hadir' }).click();
  await expect.poll(async () => (await prisma.hiringProgress.findFirst({ where: { testSessionId: await sesiDari(K.Pb.id) }, select: { interviewOutcome: true } }))?.interviewOutcome ?? null, { timeout: 30_000 }).not.toBe('NO_SHOW');
  await bukaTinjau();
  const kembali = await dlg.getByRole('button', { name: 'Tandai tidak hadir', exact: true }).isVisible();
  cek(B, 'P5 Tinjau hasil', 'Tandai tidak hadir lalu Hapus tanda', 'tanda terpasang lalu terlepas (jendela tertutup sesudah tiap tindakan, dibuka lagi)', { kembali }, kembali, b2);
  await dlg.getByRole('button', { name: 'Pindahkan ke Offering' }).click();
  const ya = page.getByRole('button', { name: /^Ya|Pindahkan$/ });
  if (await ya.first().isVisible({ timeout: 3_000 }).catch(() => false)) await ya.first().click();
  await expect.poll(() => tab(K.Pb.id), { timeout: 30_000 }).toBe('OFFERING');
  await page.goto(`/hrd/lamaran?tab=OFFERING&posisi=${d.L4!.id}&ukuran=100`);
  const ada = (await page.getByRole('row').filter({ hasText: K.Pb.nama }).count()) === 1;
  const b3 = await fotoKasus(page, 'P6', 'muncul di tab offering');
  cek(B, 'P6 Pindahkan ke Offering', 'dari jendela Tinjau hasil', 'kandidat muncul di tab Offering', ada, ada, b3);
});

test('P7. Cadangkan kandidat yang jadwalnya besok → Surat belum terkirim tetap kosong', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  const sid = await sesiDari(K.Pc.id);
  const r = await coba(admin.api, `/api/hrd/lamaran/${K.Pc.id}`, { action: 'CADANGAN', alasan: 'Panduan: dicadangkan' });
  const gagal = await prisma.mailDelivery.count({ where: { testSessionId: sid, status: 'GAGAL' } });
  await page.goto('/hrd/surat');
  const tampil = await page.getByText(K.Pc.nama).count();
  const b = await fotoKasus(page, 'P7', 'surat belum terkirim');
  cek(B, 'P7 Cadangkan', 'Cadangkan, lalu buka Surat belum terkirim', 'kandidat tab Cadangan; tidak ada surat gagal untuknya', { status: r.status, tab: await tab(K.Pc.id), gagal, diSurat: tampil }, r.status === 200 && (await tab(K.Pc.id)) === 'CADANGAN' && gagal === 0 && tampil === 0, b);
});

test('P8. Detail kandidat → Buka halaman sesi (Offering) → catat penawaran', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=OFFERING&posisi=${d.L4!.id}&ukuran=100`);
  await menuBaris(page, K.Pb, 'Detail kandidat');
  await page.getByRole('link', { name: 'Buka halaman sesi' }).click();
  await page.waitForURL(/\/hrd\/sessions\//, { timeout: 30_000 });
  const teks = await page.locator('body').innerText();
  const b1 = await fotoKasus(page, 'P8', 'halaman sesi offering');
  const panel = /penawaran/i.test(teks);
  const r = await coba(admin.api, `/api/hrd/sessions/${await sesiDari(K.Pb.id)}`, { action: 'OFFER', status: 'SENT', posisi: 'Staff', gaji: 5_000_000 });
  cek(B, 'P8 Halaman sesi', 'dibuka lewat Detail kandidat', 'halaman sesi memuat panel penawaran; penawaran tercatat', { panel, simpan: r.status }, panel && r.status === 200, b1);
});
