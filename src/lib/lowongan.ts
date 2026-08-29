/**
 * Rincian lowongan: jenjang jabatan, masa buka, dan paket tes.
 *
 * Seluruh isi berkas ini MURNI — tanpa database, tanpa env, tanpa jam sistem
 * yang dibaca diam-diam (waktu sekarang selalu diterima sebagai argumen).
 * Alasannya sama dengan `tahap.ts`: aturan tanggal yang salah tidak memunculkan
 * error apa pun, hanya lamaran yang tertolak atau lolos pada hari yang keliru.
 * Kemurnian itulah yang membuat `npm run cek:lowongan` bisa mengujinya.
 */

// ============================================================
// JENJANG JABATAN
// ============================================================

/**
 * Usulan jenjang jabatan, urut sesuai penyebutan HRD.
 *
 * Sengaja BUKAN enum Postgres dan bukan daftar tertutup. HRD menyebutnya
 * "Staff/SPV/Koordinator/Manajer/Direksi, dll" — kata terakhir itu yang
 * menentukan: daftarnya belum lengkap, dan menutupnya sekarang berarti setiap
 * jenjang baru menuntut migrasi database sebelum satu lowongan pun bisa dibuat.
 *
 * Yang dijaga hanya ejaannya, lewat `rapikanJabatan()`.
 */
export const JENJANG_JABATAN = [
  'Staff',
  'SPV',
  'Koordinator',
  'Manajer',
  'Direksi',
  // Ditambahkan 29 Agustus 2026, dan sengaja di EKOR daftar — bukan disisipkan
  // menurut tingkatan. Kelima yang di atas adalah tingkatan jabatan yang
  // berurutan; kedua ini bentuk hubungan kerjanya, dan tidak ada tempat yang
  // benar untuknya di antara Staff dan Direksi. Menyisipkannya di tengah
  // membuat urutan daftar berhenti berarti apa pun.
  'Freelance',
  'Internship / Magang',
] as const;

/**
 * Rapikan ketikan jenjang jabatan.
 *
 * Kalau ejaannya cocok dengan salah satu usulan (mengabaikan besar-kecil huruf
 * dan spasi berlebih), yang disimpan adalah ejaan bakunya — supaya "spv", "SPV",
 * dan "Spv" tidak jadi tiga jenjang berbeda di daftar pilihan. Ketikan di luar
 * daftar diterima apa adanya, hanya spasinya dirapikan.
 */
/**
 * Kata lain untuk jenjang yang sama.
 *
 * Ada karena satu jenjang bisa punya dua sebutan yang sama-sama wajar, dan
 * keduanya PASTI diketik: "Internship / Magang" tidak akan pernah diketik utuh
 * oleh orang yang buru-buru — yang diketik "magang" atau "internship". Tanpa
 * daftar ini keduanya jadi jenjang baru, dan daftar pilihan di form screening
 * berisi tiga baris untuk satu hal yang sama.
 *
 * Sengaja SEMPIT: hanya untuk jenjang yang namanya memang memuat dua kata
 * bersinonim. Ini bukan tempat menebak-nebak — "Asisten Manajer" tetap diterima
 * apa adanya, karena tidak ada yang bisa memastikan itu maksudnya "Manajer".
 */
const PADANAN: Record<string, (typeof JENJANG_JABATAN)[number]> = {
  internship: 'Internship / Magang',
  magang: 'Internship / Magang',
};

export function rapikanJabatan(nilai: string | null | undefined): string | null {
  const bersih = (nilai ?? '').trim().replace(/\s+/g, ' ');
  if (!bersih) return null;

  const kunci = bersih.toLowerCase();
  const baku = JENJANG_JABATAN.find((j) => j.toLowerCase() === kunci);
  return baku ?? PADANAN[kunci] ?? bersih;
}

// ============================================================
// MASA BUKA LOWONGAN
// ============================================================

/**
 * Tanggal versi Waktu Indonesia Barat, bentuk `YYYY-MM-DD`.
 *
 * Perbandingan tanggal TIDAK boleh memakai jam UTC apa adanya. Aplikasi berjalan
 * di Vercel yang jamnya UTC, sedangkan HRD dan kandidat hidup di UTC+7 — lowongan
 * yang ditutup "20 Agustus" akan berhenti menerima lamaran pukul 07.00 pagi
 * tanggal 20 kalau jam UTC yang dipakai. Tidak ada error, hanya lamaran yang
 * hilang selama tujuh jam.
 */
export function tanggalWib(waktu: Date): string {
  return new Date(waktu.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export type StatusLowongan =
  /** Ditutup manual oleh HRD. Menang atas tanggal apa pun. */
  | 'DITUTUP'
  /** Tanggal bukanya belum tiba. */
  | 'BELUM_BUKA'
  /** Sedang menerima lamaran. */
  | 'BUKA'
  /** Tanggal tutupnya sudah lewat, tapi barisnya belum ditutup HRD. */
  | 'LEWAT_TANGGAL';

export const LABEL_STATUS_LOWONGAN: Record<StatusLowongan, string> = {
  DITUTUP: 'Ditutup',
  BELUM_BUKA: 'Belum dibuka',
  BUKA: 'Dibuka',
  LEWAT_TANGGAL: 'Lewat tanggal tutup',
};

export type MasaLowongan = {
  aktif: boolean;
  openAt: Date | null;
  closeAt: Date | null;
};

/**
 * Keadaan satu lowongan pada saat tertentu.
 *
 * Urutan pemeriksaannya penting: saklar manual HRD diperiksa lebih dulu daripada
 * tanggal. Lowongan yang sengaja ditutup lebih awal tidak boleh tampak "dibuka"
 * hanya karena tanggal tutupnya masih minggu depan.
 *
 * Lowongan tanpa tanggal sama sekali dianggap BUKA. Itu keadaan seluruh baris
 * lama, dan menganggapnya tertutup akan menandai semua lamaran yang masuk
 * sebagai lamaran di luar masa — persis kebalikan dari yang dimaksudkan.
 */
export function statusLowongan(lowongan: MasaLowongan, sekarang: Date): StatusLowongan {
  if (!lowongan.aktif) return 'DITUTUP';

  const hariIni = tanggalWib(sekarang);

  if (lowongan.openAt && tanggalWib(lowongan.openAt) > hariIni) return 'BELUM_BUKA';
  // Tanggal tutup termasuk hari itu sendiri: lowongan yang ditutup 20 Agustus
  // masih menerima lamaran sepanjang tanggal 20.
  if (lowongan.closeAt && tanggalWib(lowongan.closeAt) < hariIni) return 'LEWAT_TANGGAL';

  return 'BUKA';
}

/** Hanya lowongan yang benar-benar dibuka yang boleh menerima lamaran baru. */
export function menerimaLamaran(status: StatusLowongan): boolean {
  return status === 'BUKA';
}

/**
 * Periksa kewajaran rentang tanggal sebelum disimpan.
 *
 * Mengembalikan pesan untuk dibaca HRD di layar, atau null kalau tidak ada
 * masalah. Rentang terbalik ditolak karena akibatnya diam: lowongan yang tutup
 * sebelum dibuka tidak pernah menerima satu lamaran pun, dan tidak ada layar
 * yang memberitahukannya.
 */
export function periksaRentang(openAt: Date | null, closeAt: Date | null): string | null {
  if (openAt && closeAt && tanggalWib(closeAt) < tanggalWib(openAt)) {
    return 'Tanggal tutup lebih awal daripada tanggal buka.';
  }
  return null;
}

// ============================================================
// PAKET TES
// ============================================================

export type ButirPaket = {
  testCode: string;
  sequence: number;
};

/**
 * Rapikan daftar kode tes jadi paket yang tersimpan.
 *
 * Dua hal yang dibereskan di sini, dan keduanya pernah jadi sumber salah pilih:
 * kode ganda (tes yang sama dikerjakan dua kali) dan nomor urut berlubang
 * (1, 3, 7) yang muncul setelah satu tes dikeluarkan dari paket. Urutan yang
 * dikirim layar dipertahankan; nomornya yang ditulis ulang rapat dari 1.
 */
export function susunPaket(kodeUrut: string[]): ButirPaket[] {
  const terpakai = new Set<string>();
  const paket: ButirPaket[] = [];

  for (const kode of kodeUrut) {
    const bersih = kode.trim();
    if (!bersih || terpakai.has(bersih)) continue;
    terpakai.add(bersih);
    paket.push({ testCode: bersih, sequence: paket.length + 1 });
  }

  return paket;
}
