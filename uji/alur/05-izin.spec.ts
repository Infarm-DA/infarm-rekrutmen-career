/**
 * Izin (audit izin di peta-dampak), peringatan dua HRD, dan pengaman surat.
 */
import {
  test,
  expect,
  prisma,
  aksiLamaran,
  buatKandidat,
  buatLowonganUji,
  diubahPadaLowongan,
  ditolak,
  harapTab,
  kirim,
  lolosCv,
  suratTertahan,
  suratUntuk,
  waDibuka,
  BASE,
} from '../bantu/uji';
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
    // K5 (22 Oktober 2026): unduh CSV norma khusus admin.
    const norma = await prisma.normTable.findFirst({ select: { id: true } });
    if (norma) {
      const unduh = await hrd1.api.get(`/api/hrd/psikotes/norma/${norma.id}/csv`);
      expect(tolak, 'unduh CSV norma oleh HRD biasa').toContain(unduh.status());
    }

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

  // 22 Oktober 2026 (temuan audit 6 / P17): penjaganya atomik dan wajib.
  test('simpanan BERBARENGAN — tepat satu lolos; tanpa diubahPada ditolak', async ({ admin, hrd1, hrd2 }) => {
    const L = await buatLowonganUji(admin, { nama: 'Dua HRD Serentak', tes: ['PAPI'] });
    const url = `/api/hrd/lowongan/${L.id}`;
    const dasar = { action: 'RINCI', jabatan: 'Staff', posisi: L.posisi, openAt: null, closeAt: null };

    await ditolak(hrd1.api, url, { ...dasar, kuota: 2, diubahPada: null }, [400]);

    const diubahPada = await diubahPadaLowongan(L.id);
    const [a, b] = await Promise.all([
      hrd1.api.post(url, { data: { ...dasar, kuota: 3, diubahPada } }),
      hrd2.api.post(url, { data: { ...dasar, kuota: 5, diubahPada } }),
    ]);
    expect([a.status(), b.status()].sort(), 'satu 200, satu 409').toEqual([200, 409]);
    const menang = a.status() === 200 ? 3 : 5;
    const p = await prisma.position.findUniqueOrThrow({ where: { id: L.id }, select: { kuota: true } });
    expect(p.kuota, 'yang tersimpan milik simpanan yang lolos').toBe(menang);
  });
});

test.describe('9b. Dua HRD memutuskan prescreening WhatsApp', () => {
  // 22 Oktober 2026 (temuan audit 6 / N5): keputusan kedua ditolak 409, dan
  // yang kalah tidak mengirim surat penolakan. Sejak keputusan 9g (30 Oktober
  // 2026) "Catat keputusan" dibuang: Pindahkan ke Psikotes vs Tidak lolos.
  test('Pindahkan ke Psikotes vs Tidak lolos berbarengan — tepat satu tercatat', async ({ admin, hrd1, hrd2 }) => {
    const L = await buatLowonganUji(admin, { nama: 'Dua HRD WA', tes: ['PAPI'], prescreening: true, templateWa: true });
    const k = await buatKandidat(admin, L.id, 'Dua HRD WA');
    await lolosCv(admin, k);
    await waDibuka(admin, k);

    const url = `/api/hrd/lamaran/${k.id}`;
    const [pindah, tolak] = await Promise.all([
      hrd1.api.post(url, { data: { action: 'PINDAH_PSIKOTES' } }),
      hrd2.api.post(url, {
        data: { action: 'ABAIKAN', note: 'Uji dua HRD — tidak sesuai', kabar: 'EMAIL', alasanKode: 'TEKNIS_BELUM_SESUAI' },
      }),
    ]);
    expect([pindah.status(), tolak.status()].sort(), 'satu 200, satu 409').toEqual([200, 409]);

    const tolakMenang = tolak.status() === 200;
    const baris = await prisma.screeningSubmission.findMany({
      where: { applicationId: k.id, jenis: 'PRESCREENING_WA' },
      select: { hasilTinjauan: true, sowDicatat: true, catatanTinjauan: true },
    });
    expect(baris.length, 'satu baris WA').toBe(1);
    expect(baris[0].hasilTinjauan).toBe(tolakMenang ? null : 'LANJUT');
    expect(baris[0].sowDicatat, 'sikap SoW tidak dicatat (9g)').toBeNull();
    expect(baris[0].catatanTinjauan, 'catatan tidak dicatat (9g)').toBeNull();
    await harapTab(k.id, tolakMenang ? 'TIDAK_LOLOS' : 'PSIKOTES');
    expect(suratUntuk(k.email).length, 'surat penolakan hanya kalau Tidak lolos yang tercatat').toBe(tolakMenang ? 1 : 0);

    // Keputusan berikutnya (berurutan) juga ditolak — tidak menimpa.
    await ditolak(hrd1.api, url, { action: 'PINDAH_PSIKOTES' }, [409]);
  });

  test('peringatan "sedang dibuka HRD lain" di jendela Tidak lolos', async ({ admin, hrd1, hrd2 }) => {
    const L = await buatLowonganUji(admin, { nama: 'Peringatan Dua HRD', tes: ['PAPI'], prescreening: true, templateWa: true });
    const k = await buatKandidat(admin, L.id, 'Peringatan Dua HRD');
    await lolosCv(admin, k);
    await waDibuka(admin, k);

    const buka = await kirim<{ lain: unknown[] }>(hrd1.api, '/api/hrd/jendela-dibuka', {
      aksi: 'BUKA',
      lamaranIds: [k.id],
      jendela: 'TIDAK_LOLOS',
    });
    expect(buka.lain.length, 'belum ada HRD lain').toBe(0);

    // Layar: hrd2 membuka jendela Tidak lolos dan melihat peringatannya.
    await hrd2.page.goto(`${BASE}/hrd/lamaran?tab=LOLOS_CV&posisi=${L.id}`);
    // Di server dev, klik sebelum halaman selesai dimuat hilang begitu saja.
    await hrd2.page.waitForLoadState('networkidle');
    // Klik yang jatuh sebelum hidrasi selesai hilang tanpa jejak (16 November 2026:
    // menu tidak pernah terbuka, uji menunggu 20 menit) — buka sampai menunya tampak,
    // dengan batas waktu, bukan klik sekali tanpa batas.
    const tombolMenu = hrd2.page.getByRole('button', { name: `Tindakan lain untuk ${k.nama}` });
    const butirTolak = hrd2.page.getByRole('menu').getByRole('button', { name: 'Tidak lolos' });
    await expect(async () => {
      if (!(await butirTolak.isVisible())) await tombolMenu.click();
      await expect(butirTolak).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 60_000 });
    await butirTolak.click();
    await expect(hrd2.page.getByText(/Sedang dibuka HRD lain/i)).toBeVisible();

    await kirim(hrd1.api, '/api/hrd/jendela-dibuka', { aksi: 'TUTUP', lamaranIds: [k.id], jendela: 'TIDAK_LOLOS' });
  });
});

test.describe('10. Pengaman surat staging', () => {
  test('tidak ada surat yang berangkat; semua tujuan aslinya @contoh.test', async ({ admin }) => {
    const mulaiSkenario = new Date().toISOString();
    // Picu satu surat sendiri — skenario ini tidak boleh bergantung pada urutan,
    // juga tidak pada lowongan contoh dari seed (12 November 2026): staging yang
    // isinya disalin dari produksi tidak punya lowongan "Contoh …".
    const L = await buatLowonganUji(admin, { nama: 'Surat', tes: ['PAPI'] });
    const k = await buatKandidat(admin, L.id, 'Surat');
    await aksiLamaran(admin.api, k.id, { action: 'ABAIKAN', kabar: 'EMAIL', alasanKode: 'TEKNIS_BELUM_SESUAI', positionId: L.id });
    const milikUji = suratUntuk(k.email);
    expect(milikUji.length, 'surat penolakan tercatat sebagai tertahan').toBe(1);

    // Tidak satu pun surat LARI INI yang benar-benar berangkat. Dibatasi waktu
    // (16 November 2026): dengan server luar (`uji:alur --base`) berkas surat
    // dipakai bersama lari lain, termasuk uji e2e yang memang diizinkan ALIHKAN.
    for (const s of suratTertahan().filter((x) => x.waktu >= mulaiSkenario)) {
      expect(s.mode, `surat "${s.perihal}"`).toBe(process.env.MAIL_ALIHKAN_KE ? 'ALIHKAN' : 'TAHAN');
    }
    // Tujuan asli dicek pada surat milik skenario ini saja: berkas surat dev:staging
    // juga memuat surat dari uji manual HRD, yang alamatnya bukan @contoh.test.
    for (const s of milikUji) {
      for (const t of s.tujuanAsli) expect(t, `tujuan surat "${s.perihal}"`).toMatch(/@contoh\.test$/i);
    }
    // Lencana STAGING terpampang di bilah atas.
    await admin.page.goto(`${BASE}/hrd`);
    await expect(admin.page.getByText('Staging', { exact: true })).toBeVisible();
  });
});
