/**
 * Kelas POLA HALAMAN tanpa komponen (30 November 2026) — dipisah dari `PolaHalaman.tsx` supaya
 * komponen klien & halaman yang hanya butuh kelasnya tidak ikut membawa `next/link` ke JS
 * halaman (Akun saya sempat naik ±9 kB karenanya). `PolaHalaman.tsx` mengekspornya kembali.
 */

/** Judul bagian menurut S-05 (27 Nov 2026): Montserrat 16/700 hitam. */
export const KELAS_JUDUL_BAGIAN_S05 = 'm-0 font-judul text-[16px] font-bold leading-6 text-jendela-teks';

/** Kartu putih satu bagian (sudut 12, garis kartu jendela, tanpa bayangan tebal). */
export const KELAS_KARTU_HALAMAN = 'rounded-xl border border-jendela-garis-kartu bg-white';
