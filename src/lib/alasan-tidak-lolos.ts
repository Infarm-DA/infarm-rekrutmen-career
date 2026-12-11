/**
 * Alasan tidak lolos (26 Oktober 2026, keputusan HRD) — MURNI, dipakai layar
 * DAN server.
 *
 * Dipilih dari dropdown di SETIAP jalan "Tidak lolos" (jendela Tidak lolos di
 * semua tab, satu maupun massal, keputusan di halaman sesi, hasil interview
 * "tidak lolos"). Disimpan sebagai KODE di `applications.alasan_tidak_lolos`;
 * labelnya juga ditulis ke kolom catatan yang sudah ada (`keluarAlasan`,
 * catatan tinjauan, catatan keputusan), supaya layar lama tetap terbaca.
 *
 * Daftarnya dari HRD — jangan ditambah sendiri. Alasan ini INTERNAL: tidak
 * pernah masuk pesan ke kandidat.
 */

// TIDAK_HADIR_INTERVIEW ditambahkan 10 Desember 2026 (disetujui HRD, review
// alur): yang tidak datang interview dulu terpaksa digolongkan "teknis belum
// sesuai", padahal tidak pernah dinilai. Kode baru di EKOR; kode bawaan ditulis ke
// kolom ENUM `alasan_tidak_lolos` (`kolomAlasanTidakLolos()`), jadi nilainya ikut
// ditambah lewat migrasi 20261122090000_alasan_tidak_hadir — pasang SEBELUM kodenya.
export const KODE_ALASAN_TIDAK_LOLOS = [
  'TEKNIS_BELUM_SESUAI',
  'PERNAH_MENDAFTAR',
  'BERKAS_TIDAK_LENGKAP',
  'TIDAK_HADIR_INTERVIEW',
] as const;
export type KodeAlasanTidakLolos = (typeof KODE_ALASAN_TIDAK_LOLOS)[number];

export const LABEL_ALASAN_TIDAK_LOLOS: Record<KodeAlasanTidakLolos, string> = {
  TEKNIS_BELUM_SESUAI: 'Teknis atau pengalaman belum sesuai kebutuhan',
  PERNAH_MENDAFTAR: 'Pernah mendaftar dan belum sesuai kebutuhan',
  BERKAS_TIDAK_LENGKAP: 'Berkas tidak lengkap',
  TIDAK_HADIR_INTERVIEW: 'Tidak hadir interview',
};

export function kodeAlasanSah(v: unknown): v is KodeAlasanTidakLolos {
  return typeof v === 'string' && (KODE_ALASAN_TIDAK_LOLOS as readonly string[]).includes(v);
}

/**
 * Teks yang ditulis ke kolom catatan lama: label + catatan tambahan (dari kotak
 * catatan jendela tinjauan), kalau ada.
 */
export function teksAlasanTidakLolos(kode: KodeAlasanTidakLolos, catatan?: string | null): string {
  const c = catatan?.trim();
  return LABEL_ALASAN_TIDAK_LOLOS[kode] + (c ? ` — Catatan: ${c}` : '');
}

/**
 * Nilai saringan di tab Tidak lolos: kode, `SESI_DIBATALKAN` (keluar lewat
 * "Batalkan sesi", yang memang tanpa dropdown — keputusan HRD 26 Oktober
 * 2026), atau `TANPA` (baris lama tanpa kode).
 */
export const SARING_ALASAN = [...KODE_ALASAN_TIDAK_LOLOS, 'SESI_DIBATALKAN', 'TANPA'] as const;
export type SaringAlasan = (typeof SARING_ALASAN)[number];

/** Tulisan chip saringan — pendek, karena berjajar di satu baris. */
export const LABEL_SARING_ALASAN: Record<SaringAlasan, string> = {
  TEKNIS_BELUM_SESUAI: 'Teknis/pengalaman',
  PERNAH_MENDAFTAR: 'Pernah mendaftar',
  BERKAS_TIDAK_LENGKAP: 'Berkas tidak lengkap',
  TIDAK_HADIR_INTERVIEW: 'Tidak hadir interview',
  SESI_DIBATALKAN: 'Sesi dibatalkan',
  TANPA: 'Alasan tidak tercatat',
};

/**
 * Golongan alasan SATU baris Tidak lolos — satu aturan untuk chip, Rincian,
 * dan halaman Kandidat: kode kalau ada; tanpa kode + sesinya dibatalkan =
 * `SESI_DIBATALKAN`; selebihnya `TANPA`.
 */
export function golonganAlasan(
  kode: KodeAlasanTidakLolos | null,
  statusSesi: string | null | undefined,
): SaringAlasan {
  if (kode) return kode;
  return statusSesi === 'CANCELLED' ? 'SESI_DIBATALKAN' : 'TANPA';
}
