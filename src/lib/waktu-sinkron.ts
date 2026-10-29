/**
 * Membaca jawaban route `/time` di keenam runner (BUG-002, audit 28 Oktober 2026).
 *
 * Murni dan tanpa impor — dipakai runner di browser, diuji `npm run cek:sesi`.
 *
 * Dulu setiap jawaban yang bukan 2xx dibaca sebagai "waktu habis": satu galat
 * 500 sesaat (pooler Supabase tersendat, function dingin) membawa kandidat ke
 * layar selesai, padahal attempt-nya masih berjalan dan tenggat servernya terus
 * habis. Kandidat CFIT/Kraepelin kehilangan sisa waktunya tanpa tahu sebabnya —
 * dan dua angka itulah yang dibandingkan antar orang.
 *
 * Layar "selesai" hanya boleh tampil kalau SERVER yang mengatakannya:
 *   - `open: false` pada jawaban 2xx (attempt tertutup / waktu habis), atau
 *   - 403 (sesi tidak sah, kedaluwarsa, dibatalkan) / 404 (attempt tidak ada) —
 *     satu-satunya status yang dikembalikan route itu untuk keadaan definitif.
 * Selebihnya — 5xx, 429, 408, atau jaringan putus — diulang dengan jeda.
 */

export type BacaanWaktu = 'BACA' | 'TUTUP' | 'ULANG';

export function bacaStatusWaktu(status: number): BacaanWaktu {
  if (status >= 200 && status < 300) return 'BACA';
  if (status === 403 || status === 404) return 'TUTUP';
  return 'ULANG';
}

/** Jeda sebelum mencoba lagi, menurut berapa kali berturut-turut sudah gagal. */
export const JEDA_ULANG_MS = [2_000, 5_000, 10_000] as const;

export function jedaUlang(gagalBerturut: number): number {
  const i = Math.min(Math.max(gagalBerturut, 1), JEDA_ULANG_MS.length) - 1;
  return JEDA_ULANG_MS[i];
}

/**
 * Pesan koneksi baru tampil sesudah DUA kegagalan berturut-turut. Satu galat
 * yang langsung pulih tidak perlu diumumkan — pesan yang berkedip tiap kali
 * jaringan tersendat sebentar justru mengalihkan perhatian dari soalnya.
 */
export const AMBANG_PESAN_KONEKSI = 2;

/**
 * Menyebut CARA waktunya berjalan, bukan angka — sejalan dengan keputusan
 * 14 September 2026 (tidak ada angka waktu di layar kandidat).
 */
export const PESAN_KONEKSI =
  'Koneksi ke server terganggu. Halaman ini terus mencoba tersambung lagi — waktu tes tetap berjalan, jadi jangan tutup halaman ini.';
