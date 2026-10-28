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
 * "Perlu interview lanjutan" tetap pilihan, TANPA fitur putaran (T4): satu
 * penilaian per tautan, dan pilihan itu cuma mengatakan bahwa kandidat perlu
 * diinterview lagi.
 */

export const REKOMENDASI_INTERVIEW = ['PASSED', 'NEXT_ROUND', 'FAILED', 'NO_SHOW'] as const;
export type RekomendasiInterview = (typeof REKOMENDASI_INTERVIEW)[number];

/** Label & keterangan disalin dari `HASIL_INTERVIEW` di `TahapanPanel.tsx`. */
export const PILIHAN_REKOMENDASI: { key: RekomendasiInterview; label: string; keterangan: string }[] = [
  { key: 'PASSED', label: 'Lolos', keterangan: 'Wawancara selesai dan hasilnya memadai.' },
  { key: 'NEXT_ROUND', label: 'Perlu interview lanjutan', keterangan: 'Kandidat perlu diinterview lagi.' },
  { key: 'FAILED', label: 'Tidak lolos', keterangan: 'Tidak diteruskan. Catatan wajib diisi.' },
  { key: 'NO_SHOW', label: 'Kandidat tidak hadir', keterangan: 'Tidak datang tanpa kabar.' },
];

export const LABEL_REKOMENDASI: Record<RekomendasiInterview, string> = {
  PASSED: 'Lolos',
  NEXT_ROUND: 'Perlu interview lanjutan',
  FAILED: 'Tidak lolos',
  NO_SHOW: 'Kandidat tidak hadir',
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
  if (p.rekomendasi === 'FAILED' && catatan === '') masalah.push('Catatan wajib diisi untuk "Tidak lolos".');
  if (catatan.length > BATAS_CATATAN_PENILAIAN) {
    masalah.push(`Catatannya terlalu panjang (maksimal ${BATAS_CATATAN_PENILAIAN} huruf).`);
  }
  return masalah;
}

/**
 * Penilaian DIKUNCI begitu HRD mencatat HASIL AKHIR wawancara — Lolos, Tidak
 * lolos, atau Kandidat tidak hadir. "Perlu interview lanjutan" dari HRD tidak
 * mengunci (T4, tanpa putaran): penilai boleh memperbarui penilaiannya sesudah
 * interview berikutnya, dan perubahannya tercatat. Kalau HRD mencabut catatan
 * hasilnya, penilaian terbuka lagi — dihitung, tidak disimpan.
 */
export function penilaianTerkunci(hasilHrd: string | null | undefined): boolean {
  return hasilHrd === 'PASSED' || hasilHrd === 'FAILED' || hasilHrd === 'NO_SHOW';
}

/**
 * Penilai lain hanya terbaca SESUDAH penilai ini mengirim penilaiannya sendiri
 * — supaya penilaian pertama tidak terbentuk dari penilaian orang lain.
 */
export function bolehLihatPenilaiLain(punyaPenilaianSendiri: boolean): boolean {
  return punyaPenilaianSendiri;
}

/** Ada perubahan yang perlu dicatat di riwayat? Pengiriman ulang yang sama persis bukan perubahan. */
export function penilaianBerubah(
  lama: { rekomendasi: string; catatan: string },
  baru: { rekomendasi: string; catatan: string },
): boolean {
  return lama.rekomendasi !== baru.rekomendasi || lama.catatan.trim() !== baru.catatan.trim();
}
