/**
 * Susunan petunjuk pengerjaan test: tebal, miring, dan daftar bernomor.
 *
 * KENAPA MODUL SENDIRI, BUKAN MENUMPANG `naskah-format.ts`. Yang membaca
 * naskah perjanjian tidak boleh berubah artinya: versi terbit **dibekukan dan
 * tidak bisa disunting lagi**, jadi tampilannya tidak boleh berubah di belakang
 * HRD yang menerbitkannya — `npm run cek:naskah` menguncinya. Menambahkan
 * daftar bernomor di sana berarti naskah hukum yang memang berbunyi
 * "1. Para pihak sepakat…" tiba-tiba tergambar sebagai daftar menjorok, pada
 * dokumen yang sudah disetujui orang. Petunjuk test tidak punya beban itu:
 * ia tidak pernah disetujui siapa pun dan tidak pernah dibekukan.
 *
 * Yang TETAP dipakai bersama: `bacaPotongan()` — pembaca `**tebal**` dan
 * `_miring_` di dalam satu baris. Dua pembaca gaya untuk satu bentuk penanda
 * pasti menyimpang suatu hari, dan yang menemukan selisihnya kandidat yang
 * membaca `**` mentah di tengah petunjuknya.
 *
 * BENTUK PENANDANYA
 *
 *   **tebal**        di tengah baris
 *   _miring_
 *   1. Baris ini     daftar bernomor: angka, titik, spasi, di awal baris
 *
 * Petunjuk lama yang tidak memuat satu penanda pun terbaca **persis seperti
 * sebelumnya**: satu baris jadi satu baris, dan baris kosong tetap jadi jarak.
 * Itu syarat, bukan kebetulan — petunjuk Kraepelin dan CFIT sudah dibaca
 * kandidat apa adanya, dan keduanya memuat baris menjorok ("  Bagian 1 —
 * 3 menit") yang jorokannya bagian dari artinya.
 */

import { bacaPotongan, type PotonganNaskah } from './naskah-format';

/** Satu baris petunjuk beserta bentuknya. */
export type BarisInstruksi =
  | { jenis: 'KOSONG' }
  | { jenis: 'TEKS'; isi: PotonganNaskah[] }
  | { jenis: 'NOMOR'; nomor: string; isi: PotonganNaskah[] };

/**
 * `1. `, `2. `, … di awal baris, boleh menjorok lebih dulu.
 *
 * Dibatasi DUA ANGKA dengan sengaja. Tanpa batas itu, baris yang dimulai
 * angka tahun ("2026. Tahun ini…") ikut terbaca sebagai butir daftar — dan
 * yang hilang bukan cuma jorokannya, melainkan angkanya sendiri, karena
 * penanda daftar tidak digambar ulang sebagai teks biasa.
 *
 * Titiknya WAJIB diikuti spasi: "1.Pilih" tidak dihitung, karena yang begitu
 * hampir selalu salah ketik yang jorokannya justru tidak diinginkan.
 */
const POLA_NOMOR = /^[ \t]*(\d{1,2})\.[ \t]+/;

/** Petunjuk utuh -> daftar baris siap ditampilkan. */
export function bacaInstruksi(teks: string): BarisInstruksi[] {
  return teks
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((baris): BarisInstruksi => {
      // Baris kosong DIPERTAHANKAN sebagai jenisnya sendiri. Jarak antar
      // paragraf adalah bagian dari petunjuknya; membuangnya membuat seluruh
      // keterangan menempel jadi satu blok yang tidak dibaca siapa pun.
      if (baris.trim() === '') return { jenis: 'KOSONG' };

      const cocok = POLA_NOMOR.exec(baris);
      if (cocok) {
        return {
          jenis: 'NOMOR',
          nomor: cocok[1],
          isi: bacaPotongan(baris.slice(cocok[0].length)),
        };
      }

      return { jenis: 'TEKS', isi: bacaPotongan(baris) };
    });
}
