/**
 * Izin (audit izin di peta-dampak), peringatan dua HRD, dan pengaman surat.
 */
import { test, expect, prisma, aksiLamaran, buatKandidat, buatLowonganUji, ditolak, lowonganContoh, suratTertahan, suratUntuk, BASE } from '../bantu/uji';
import { AKUN_UJI } from '../../scripts/_staging';

test.describe('8. Izin — HRD biasa tidak bisa memanggil aksi admin lewat API', () => {
  test('setiap aksi admin di audit izin ditolak, database tidak berubah', async ({ admin, hrd1 }) => {
    const L = await buatLowonganUji(admin, { nama: 'Izin', tes: ['PAPI'] });
    const L2 = await buatLowonganUji(admin, { nama: 'Izin Gabung', tes: ['PAPI'] });
    const hasil = await prisma.testResult.findFirst({ select: { id: true } });
    const sebelum = {
      akun: await prisma.hrdUser.count(),
      perannya: (await prisma.hrdUser.findUniqueOrThrow({ where: { email: AKUN_UJI.hrd1.email } })).role,
      papiAktif: (await prisma.testDefinition.findUniqueOrThrow({ where: { code: 'PAPI' } })).isActive,
      norma: await prisma.normTable.count(),
      lowongan: await prisma.position.count(),
    };

    const tolak = [401, 403];
    await ditolak(hrd1.api, '/api/hrd/users', { name: 'Penyusup', email: 'penyusup@contoh.test', role: 'ADMIN', password: 'PenyusupUji-2026!' }, tolak);
    await ditolak(hrd1.api, `/api/hrd/users/${hrd1.id}`, { action: 'SET_ROLE', role: 'ADMIN' }, tolak);
    await ditolak(hrd1.api, `/api/hrd/lowongan/${L.id}`, { action: 'GABUNG', keId: L2.id }, tolak);
    await ditolak(hrd1.api, `/api/hrd/lowongan/${L.id}`, { action: 'PRATINJAU_GABUNG', keId: L2.id }, tolak);
    const hapus = await hrd1.api.delete(`/api/hrd/lowongan/${L.id}`);
    expect(tolak).toContain(hapus.status());
    if (hasil) {
      await ditolak(hrd1.api, `/api/hrd/results/${hasil.id}/recalculate`, { normTableId: 'x', alasan: 'Penyusup mencoba hitung ulang' }, tolak);
    }
    await ditolak(hrd1.api, '/api/hrd/psikotes/tes', { kode: 'PAPI', aktif: false, sadarLowongan: true }, tolak);
    await ditolak(hrd1.api, '/api/hrd/psikotes/video', { tautan: {} }, tolak);
    await ditolak(hrd1.api, '/api/hrd/psikotes/norma', { aksi: 'MULAI_HITUNG_ULANG', kode: 'PAPI', dari: '2026-01-01', sampai: '2026-12-31', perbaruiTerkirim: true }, tolak);
    await ditolak(hrd1.api, '/api/hrd/psikotes/cfit/gambar', {}, tolak);
    await ditolak(hrd1.api, '/api/hrd/psikotes/cfit/kunci', { bank: 'asli' }, tolak);

    const sesudah = {
      akun: await prisma.hrdUser.count(),
      perannya: (await prisma.hrdUser.findUniqueOrThrow({ where: { email: AKUN_UJI.hrd1.email } })).role,
      papiAktif: (await prisma.testDefinition.findUniqueOrThrow({ where: { code: 'PAPI' } })).isActive,
      norma: await prisma.normTable.count(),
      lowongan: await prisma.position.count(),
    };
    expect(sesudah).toEqual(sebelum);
    expect(await prisma.catatanPengaturan.count({ where: { jenis: 'KUNCI_CFIT_DIBUKA', olehId: hrd1.id } })).toBe(0);
  });
});

test.describe('9. Dua HRD menyunting lowongan yang sama', () => {
  test('simpanan kedua menampilkan peringatan "sudah diubah orang lain"', async ({ admin, hrd1, hrd2 }) => {
    const L = await buatLowonganUji(admin, { nama: 'Dua HRD', tes: ['PAPI'] });
    const alamat = `/hrd/pengaturan-lowongan/${L.id}`;
    await hrd1.page.goto(alamat);
    await hrd2.page.goto(alamat);

    // Simpanan PERTAMA harus benar-benar selesai dulu: yang diuji di sini orang
    // kedua yang halamannya sudah basi. (Kata "tersimpan" juga ada di teks tetap
    // halaman ini, jadi yang ditunggu jawaban server + kabar persisnya.)
    await hrd1.page.locator('#r-kuota').fill('3');
    const simpanPertama = hrd1.page.waitForResponse(
      (r) => r.url().includes(`/api/hrd/lowongan/${L.id}`) && r.request().method() === 'POST',
    );
    await hrd1.page.getByRole('button', { name: 'Simpan perubahan' }).click();
    expect((await simpanPertama).status()).toBe(200);
    await expect(hrd1.page.getByText('Perubahan tersimpan.', { exact: true })).toBeVisible();

    await hrd2.page.locator('#r-kuota').fill('5');
    await hrd2.page.getByRole('button', { name: 'Simpan perubahan' }).click();
    await expect(hrd2.page.getByText(/sudah diubah orang lain/i)).toBeVisible();

    const p = await prisma.position.findUniqueOrThrow({ where: { id: L.id }, select: { kuota: true } });
    expect(p.kuota, 'simpanan pertama tidak tertimpa').toBe(3);
  });
});

test.describe('10. Pengaman surat staging', () => {
  test('tidak ada surat yang berangkat; semua tujuan aslinya @contoh.test', async ({ admin }) => {
    // Picu satu surat sendiri — skenario ini tidak boleh bergantung pada urutan.
    const C = await lowonganContoh('C');
    const k = await buatKandidat(admin, C.id, 'Surat');
    await aksiLamaran(admin.api, k.id, { action: 'ABAIKAN', kabar: 'EMAIL' });
    expect(suratUntuk(k.email).length, 'surat penolakan tercatat sebagai tertahan').toBe(1);

    const surat = suratTertahan();
    for (const s of surat) {
      expect(s.mode, `surat "${s.perihal}"`).toBe(process.env.MAIL_ALIHKAN_KE ? 'ALIHKAN' : 'TAHAN');
      for (const t of s.tujuanAsli) expect(t, `tujuan surat "${s.perihal}"`).toMatch(/@contoh\.test$/i);
    }
    // Lencana STAGING terpampang di bilah atas.
    await admin.page.goto(`${BASE}/hrd`);
    await expect(admin.page.getByText('Staging', { exact: true })).toBeVisible();
  });
});
