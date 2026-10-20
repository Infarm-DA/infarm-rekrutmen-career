/**
 * Kotak isian baku (mockup Oktober 2026, kelas `.inp`): 13px, garis zinc-300,
 * sudut 8px. Dipakai input, select, dan textarea supaya ketiganya setinggi
 * tombol `kecil` di sebelahnya.
 *
 * Kelas, bukan komponen: isian di aplikasi ini membawa ref, id, list, dan
 * penangan yang berbeda-beda — membungkusnya cuma menambah satu lapis yang
 * harus meneruskan semua itu.
 */
export const KELAS_ISIAN =
  'rounded-lg border border-zinc-300 bg-white px-2.5 py-[7px] text-isi text-tinta outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 disabled:bg-zinc-50';
