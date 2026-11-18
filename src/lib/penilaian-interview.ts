/**
 * Penilaian interview dari PENILAI lewat Lembar Kandidat (/u) — Oktober 2026.
 *
 * MURNI (tanpa database, tanpa env), dipakai halaman /u, route penyimpannya,
 * dan layar HRD; diuji `npm run cek:hasil-user`.
 *
 * Isiannya SAMA PERSIS dengan isian hasil wawancara HRD di halaman sesi
 * (`TahapanPanel.tsx`): satu dari empat hasil + catatan (keputusan HRD T1 —
 * tanpa aspek dan tanpa skala), supaya penilaian user dan HRD bisa
 * disandingkan. Dropdown alasan "Tidak lolos" TIDAK ikut: itu kode keputusan
 * HRD yang dibaca laporan "Keluar dari proses", bukan bacaan penilai.
 *
 * **9j (4 November 2026): pilihannya berganti NAMA, kodenya TIDAK.** Lanjut ·
 * Ragu-ragu · Tidak lanjut · Kandidat tidak hadir (keputusan 9j butir 8). Yang
 * tersimpan tetap `PASSED · NEXT_ROUND · FAILED · NO_SHOW` — kolomnya dijaga
 * CHECK di database (migrasi `lembar_kandidat`), pemetaannya satu-satu, jadi
 * penilaian lama otomatis terbaca dengan pilihan baru tanpa satu baris pun
 * diubah, dan route tetap menerima kode lama selama masa peralihan (jawaban
 * benturan 15) tanpa terjemahan apa pun. "Perlu interview lanjutan" →
 * "Ragu-ragu" disetujui pemilik (jawaban benturan 8).
 */

import { interviewSudahMulai } from './interview-aksi';

/**
 * T013 (keputusan pemilik 16 November 2026): formulir penilaian baru TERBUKA
 * setelah jam MULAI interview — di halaman /u dan di penyimpannya. Sebelumnya
 * link yang diteruskan bisa dipakai menilai sebelum interview terjadi. Jadwal
 * yang dipindah ikut terbaca, karena keduanya membaca `interviewAt` terkini.
 */
export function penilaianDibuka(interviewAt: Date | null, sekarang: Date): boolean {
  return interviewSudahMulai(interviewAt, sekarang);
}
export const PESAN_PENILAIAN_BELUM_DIBUKA = 'Penilaian baru bisa diisi setelah jam interview.';

export const REKOMENDASI_INTERVIEW = ['PASSED', 'NEXT_ROUND', 'FAILED', 'NO_SHOW'] as const;
export type RekomendasiInterview = (typeof REKOMENDASI_INTERVIEW)[number];

/** Label & keterangan dari mockup 9j papan 5 (`docs/mockup/interview/`). */
export const PILIHAN_REKOMENDASI: { key: RekomendasiInterview; label: string; keterangan: string }[] = [
  { key: 'PASSED', label: 'Lanjut', keterangan: 'Layak diteruskan ke tahap penawaran.' },
  { key: 'NEXT_ROUND', label: 'Ragu-ragu', keterangan: 'Ada hal yang perlu dipertimbangkan tim.' },
  { key: 'FAILED', label: 'Tidak lanjut', keterangan: 'Tidak diteruskan. Catatan wajib diisi.' },
  { key: 'NO_SHOW', label: 'Kandidat tidak hadir', keterangan: 'Kandidat tidak datang. Tim rekrutmen akan menindaklanjuti.' },
];

export const LABEL_REKOMENDASI: Record<RekomendasiInterview, string> = {
  PASSED: 'Lanjut',
  NEXT_ROUND: 'Ragu-ragu',
  FAILED: 'Tidak lanjut',
  NO_SHOW: 'Kandidat tidak hadir',
};

/**
 * Nada lencana tiap rekomendasi (mockup 9j papan 6): hijau · amber · merah ·
 * abu. Ini STATUS rekomendasi yang selalu bertulisan, bukan skor psikotes —
 * aturan "hijau bukan penilaian" (M3) berlaku untuk skor tes.
 */
export const NADA_REKOMENDASI: Record<RekomendasiInterview, 'hijau' | 'amber' | 'merah' | 'netral'> = {
  PASSED: 'hijau',
  NEXT_ROUND: 'amber',
  FAILED: 'merah',
  NO_SHOW: 'netral',
};

export const BATAS_CATATAN_PENILAIAN = 4000;

export function rekomendasiSah(x: unknown): x is RekomendasiInterview {
  return typeof x === 'string' && (REKOMENDASI_INTERVIEW as readonly string[]).includes(x);
}

/** Masalah isian, dalam bahasa penilai. Kosong = boleh dikirim. Dipakai layar DAN route. */
export function periksaPenilaian(p: { rekomendasi: unknown; catatan: string }): string[] {
  const masalah: string[] = [];
  if (!rekomendasiSah(p.rekomendasi)) masalah.push('Pilih salah satu rekomendasi.');
  const catatan = p.catatan.trim();
  if (p.rekomendasi === 'FAILED' && catatan === '') masalah.push('Catatan wajib diisi untuk "Tidak lanjut".');
  if (catatan.length > BATAS_CATATAN_PENILAIAN) {
    masalah.push(`Catatannya terlalu panjang (maksimal ${BATAS_CATATAN_PENILAIAN} huruf).`);
  }
  return masalah;
}

/**
 * Tab tempat kandidat sudah DIPUTUSKAN keluar dari Interview (9j, jawaban
 * benturan 6): Offering / Bergabung, Tidak lolos, Cadangan, Mengundurkan diri.
 * Kembali dari Cadangan ke Interview membuka penilaian lagi — dihitung dari tab,
 * tidak disimpan.
 */
const TAB_MENGUNCI = ['OFFERING', 'BERGABUNG', 'TIDAK_LOLOS', 'CADANGAN', 'MENGUNDURKAN_DIRI'] as const;

/**
 * Penilaian DIKUNCI begitu ada keputusan atas kandidatnya:
 *
 * - HRD mencatat HASIL AKHIR wawancara — Lolos, Tidak lolos, atau Kandidat
 *   tidak hadir (data sebelum 9j; "Pindahkan ke Offering" juga mencatat Lolos).
 *   "Perlu interview lanjutan" tidak mengunci (T4).
 * - Kandidat sudah keluar dari tab Interview karena diputuskan (`tab`, 9j
 *   jawaban benturan 6) — "Tidak lolos" dari tab Interview tidak mencatat hasil
 *   wawancara, jadi tanpa tab penilaian tetap terbuka sesudah orangnya ditolak.
 *
 * `tab` tidak disebut / null (sesi tanpa lamaran) = hanya hasil wawancara.
 */
export function penilaianTerkunci(hasilHrd: string | null | undefined, tab?: string | null): boolean {
  if (hasilHrd === 'PASSED' || hasilHrd === 'FAILED' || hasilHrd === 'NO_SHOW') return true;
  return Boolean(tab && (TAB_MENGUNCI as readonly string[]).includes(tab));
}

/** Kalimat sebab penilaian dikunci, untuk layar HRD. Null = terbuka. */
export function sebabPenilaianTerkunci(hasilHrd: string | null | undefined, tab?: string | null): string | null {
  if (!penilaianTerkunci(hasilHrd, tab)) return null;
  const KATA: Record<string, string> = {
    OFFERING: 'kandidat sudah dipindahkan ke Offering',
    BERGABUNG: 'kandidat sudah bergabung',
    TIDAK_LOLOS: 'kandidat sudah dinyatakan tidak lolos',
    CADANGAN: 'kandidat sedang dicadangkan',
    MENGUNDURKAN_DIRI: 'kandidat mengundurkan diri',
  };
  if (tab && KATA[tab]) return `Penilaian dikunci karena ${KATA[tab]}.`;
  return 'Penilaian dikunci karena hasil akhir interview sudah dicatat.';
}

/** Jumlah penilai per rekomendasi, plus yang belum mengisi — kartu ringkasan Tinjau hasil (papan 4). */
export function ringkasRekomendasi(
  penilai: readonly { penilaian: { rekomendasi: string } | null }[],
): Record<RekomendasiInterview, number> & { belum: number } {
  const hasil = { PASSED: 0, NEXT_ROUND: 0, FAILED: 0, NO_SHOW: 0, belum: 0 };
  for (const p of penilai) {
    if (!p.penilaian) hasil.belum += 1;
    else if (rekomendasiSah(p.penilaian.rekomendasi)) hasil[p.penilaian.rekomendasi] += 1;
  }
  return hasil;
}

/**
 * Penilai lain hanya terbaca SESUDAH penilai ini mengirim penilaiannya sendiri
 * — supaya penilaian pertama tidak terbentuk dari penilaian orang lain.
 */
export function bolehLihatPenilaiLain(punyaPenilaianSendiri: boolean): boolean {
  return punyaPenilaianSendiri;
}

/**
 * Sejak kapan rekomendasi seorang penilai bernilai seperti sekarang: dari
 * perubahan TERAKHIR yang menghasilkannya, atau dari pengiriman pertama kalau
 * tidak pernah berubah ke sana. Bukan `diubahPada` — itu ikut maju saat cuma
 * catatannya yang disunting, dan menyalakan lagi tanda yang sudah dihapus HRD.
 */
export function sejakRekomendasi(
  rekomendasi: string,
  dikirimPada: Date,
  riwayat: readonly { rekomendasiLama: string; rekomendasiBaru: string; pada: Date }[],
): Date {
  const ke = riwayat
    .filter((r) => r.rekomendasiBaru === rekomendasi && r.rekomendasiLama !== rekomendasi)
    .sort((a, z) => z.pada.getTime() - a.pada.getTime())[0];
  return ke?.pada ?? dikirimPada;
}

export type TandaTidakHadir =
  | { sumber: 'HRD'; pada: Date; olehId: string | null }
  | { sumber: 'PENILAI'; pada: Date; nama: string };

/**
 * Tanda "Tidak hadir" satu sesi (9j butir 6, jawaban benturan 5). HANYA tanda —
 * tidak memindahkan siapa pun ke Tidak lolos.
 *
 * - HRD menandai (`tidakHadirPada`) → bertanda.
 * - Penilai memilih "Kandidat tidak hadir" → bertanda; SATU penilai cukup. Hanya
 *   pilihan yang diberikan SESUDAH tanda terakhir dihapus yang dihitung, jadi
 *   "Hapus tanda" HRD (dan Jadwalkan ulang) tidak dinyalakan lagi oleh pilihan
 *   lama. Tanda hilang sendiri begitu semua penilai yang memilihnya berganti.
 *
 * Kalau keduanya ada, HRD yang disebut. Dari penilai: yang PALING AWAL memilih.
 */
export function tandaTidakHadir(
  sesi: { tidakHadirPada: Date | null; tidakHadirOlehId: string | null; tidakHadirDihapusPada: Date | null },
  penilai: readonly { nama: string; rekomendasi: string; sejak: Date }[],
): TandaTidakHadir | null {
  if (sesi.tidakHadirPada) return { sumber: 'HRD', pada: sesi.tidakHadirPada, olehId: sesi.tidakHadirOlehId };
  const batas = sesi.tidakHadirDihapusPada?.getTime() ?? -Infinity;
  const pertama = penilai
    .filter((p) => p.rekomendasi === 'NO_SHOW' && p.sejak.getTime() > batas)
    .sort((a, z) => a.sejak.getTime() - z.sejak.getTime())[0];
  return pertama ? { sumber: 'PENILAI', pada: pertama.sejak, nama: pertama.nama } : null;
}

/** Ada perubahan yang perlu dicatat di riwayat? Pengiriman ulang yang sama persis bukan perubahan. */
export function penilaianBerubah(
  lama: { rekomendasi: string; catatan: string },
  baru: { rekomendasi: string; catatan: string },
): boolean {
  return lama.rekomendasi !== baru.rekomendasi || lama.catatan.trim() !== baru.catatan.trim();
}
