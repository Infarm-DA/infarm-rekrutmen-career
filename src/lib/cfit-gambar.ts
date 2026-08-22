import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JUMLAH_SOAL_CFIT } from './cfit';

/**
 * Pembaca berkas gambar soal CFIT.
 *
 * **Gambarnya sengaja TIDAK di `public/`.** Apa pun di `public/` terbit ke
 * internet tanpa login: satu alamat yang bocor sama dengan bank soal yang
 * terbuka, dan bank soal yang terbuka membuat seluruh hasil tes tidak ada
 * artinya. Lebih buruk lagi keadaan sebelumnya — kunci jawabannya tertulis pada
 * nama berkasnya sendiri (`14 B E.jpg`), jadi yang bocor bukan cuma soalnya
 * melainkan jawabannya.
 *
 * Sekarang berkasnya bernama angka saja (`14.jpg`), berada di `prisma/data/cfit/`
 * bersama data psikometri lain, dan hanya bisa dibuka lewat route yang memeriksa
 * token kandidat atau sesi HRD.
 *
 * Yang TIDAK bisa diperbaiki dari sini: berkas dengan nama lamanya sudah masuk
 * riwayat git di commit `c6dd3e7`. Memindahkannya sekarang menghentikan
 * penerbitannya ke internet, tapi tidak menghapusnya dari riwayat.
 */

/**
 * Letak berkasnya, relatif terhadap akar proyek.
 *
 * Di Vercel, berkas di luar `public/` hanya ikut terkirim kalau disebut pada
 * `outputFileTracingIncludes` di `next.config.mjs` — Next tidak bisa menebak
 * berkas yang dibuka lewat nama yang dirangkai saat berjalan. Kalau gambarnya
 * hilang di produksi tapi ada saat `npm run dev`, di situ tempat memeriksanya.
 */
const DIR = 'prisma/data/cfit';

export type GambarCfit = { isi: Buffer; tipe: string };

/**
 * Membaca gambar soal ke-`nomor`.
 *
 * `nomor` diperiksa sebagai bilangan bulat di dalam rentang, lalu nama berkasnya
 * DIRANGKAI ULANG dari angka itu — bukan diambil dari apa yang dikirim. Nama
 * yang berasal dari luar, sebersih apa pun kelihatannya, adalah cara paling
 * lazim untuk membuat pembaca berkas melayani berkas lain di komputer yang sama.
 */
export async function bacaGambarCfit(nomor: unknown): Promise<GambarCfit | null> {
  const n = typeof nomor === 'string' ? Number(nomor) : nomor;
  if (typeof n !== 'number' || !Number.isInteger(n)) return null;
  if (n < 1 || n > JUMLAH_SOAL_CFIT) return null;

  const namaBerkas = `${String(n).padStart(2, '0')}.jpg`;
  try {
    const isi = await readFile(join(process.cwd(), DIR, namaBerkas));
    return { isi, tipe: 'image/jpeg' };
  } catch {
    // Berkasnya tidak ada. Bedanya dengan nomor yang tidak sah tidak perlu
    // dibedakan ke luar — keduanya "tidak ada gambar".
    return null;
  }
}

/**
 * Header yang dipakai kedua route pelayan gambar.
 *
 * `private` beserta `no-store`: gambar ini tidak boleh menumpang di cache
 * bersama mana pun. Yang mengizinkan pembukaannya adalah token pada URL-nya, dan
 * cache yang membagikan hasilnya berarti membagikan izinnya juga.
 */
export const HEADER_GAMBAR_CFIT = {
  'Content-Type': 'image/jpeg',
  'Cache-Control': 'private, no-store, max-age=0',
  'Content-Disposition': 'inline',
  'X-Content-Type-Options': 'nosniff',
} as const;
