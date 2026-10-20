import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN, KELAS_LABEL } from '../_ui/Isian';

/**
 * Kelas Tailwind yang dipakai kedua penyunting pustaka.
 *
 * Dikumpulkan di sini karena penyunting naskah dan penyunting form berdiri
 * sebagai dua berkas — dan dua daftar kelas yang ditulis terpisah pasti
 * menyimpang, lalu satu kotak isian tampak beda sendiri tanpa ada yang tahu
 * kapan berubahnya. Sejak mockup Oktober 2026 isinya diturunkan dari komponen
 * bersama `_ui/`, jadi kedua penyunting juga sejalan dengan halaman lain.
 */

export const kotakIsian = `${KELAS_ISIAN} w-full`;

export const labelIsian = `block ${KELAS_LABEL}`;

export const tombolKecil = kelasTombol('sekunder');

export const tombolUtama = kelasTombol('utama', 'sedang');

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
