/**
 * Kelas Tailwind yang dipakai kedua penyunting pustaka.
 *
 * Dikumpulkan di sini karena penyunting naskah dan penyunting form berdiri
 * sebagai dua berkas — dan dua daftar kelas yang ditulis terpisah pasti
 * menyimpang, lalu satu kotak isian tampak beda sendiri tanpa ada yang tahu
 * kapan berubahnya.
 */

export const kotakIsian =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';

export const labelIsian = 'block text-xs font-semibold uppercase tracking-wide text-slate-500';

export const tombolKecil =
  'rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50';

export const tombolUtama =
  'rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50';

export function waktuTampil(iso: string): string {
  // WIB, bukan zona laptop yang membuka. Hampir semua angka waktu di aplikasi
  // ini WIB sementara servernya berjam UTC; satu penampil yang mengikuti zona
  // laptop akan berselisih dengan semua angka lain begitu ada satu komputer
  // yang zonanya belum dibetulkan, dan yang membacanya tidak punya cara tahu
  // mana yang benar.
  return new Date(iso).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
}
