import { open, readFile } from 'node:fs/promises';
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

/**
 * Folder soal CONTOH, yang dipakai halaman Simulasi psikotes.
 *
 * Isinya bukan bank soal: gambar-gambar ini memang dibuat untuk diperagakan,
 * termasuk direkam jadi video instruksi yang ditonton semua kandidat. Ia tetap
 * di luar `public/` karena alasan yang berbeda dari soal aslinya — bukan supaya
 * tidak bocor, melainkan supaya kedua bank gambar ini diperlakukan dengan
 * aturan yang sama. Satu folder yang terbit dan satu yang tidak, di aplikasi
 * yang sama, adalah cara paling mudah menaruh berkas di folder yang keliru.
 */
const DIR_CONTOH = 'prisma/data/cfit-contoh';

/**
 * Bank gambar mana yang dibaca.
 *
 * Ditentukan dari KODE test pada attempt-nya di server, tidak pernah dari apa
 * yang dikirim peramban — kalau ia datang dari luar, satu huruf pada URL sudah
 * cukup untuk meminta berkas dari folder yang lain.
 */
export type SumberGambarCfit = 'ASLI' | 'CONTOH';

/**
 * Batas atas nomor soal contoh.
 *
 * Bukan angka psikometri — banyaknya soal contoh ditentukan HRD lewat
 * `prisma/data/cfit-contoh.csv`. Ini cuma penjaga supaya nomor pada URL tidak
 * bisa dipakai menyisir disk; penjagaan yang sesungguhnya tetap pemeriksaan
 * "soal ini memang ada di bank soal tes itu" di route-nya.
 */
const MAKS_SOAL_CONTOH = 99;

export type GambarCfit = { isi: Buffer; tipe: string };

/**
 * Membaca gambar soal ke-`nomor`.
 *
 * `nomor` diperiksa sebagai bilangan bulat di dalam rentang, lalu nama berkasnya
 * DIRANGKAI ULANG dari angka itu — bukan diambil dari apa yang dikirim. Nama
 * yang berasal dari luar, sebersih apa pun kelihatannya, adalah cara paling
 * lazim untuk membuat pembaca berkas melayani berkas lain di komputer yang sama.
 */
export async function bacaGambarCfit(
  nomor: unknown,
  sumber: SumberGambarCfit = 'ASLI',
): Promise<GambarCfit | null> {
  const n = typeof nomor === 'string' ? Number(nomor) : nomor;
  if (typeof n !== 'number' || !Number.isInteger(n)) return null;
  const maks = sumber === 'CONTOH' ? MAKS_SOAL_CONTOH : JUMLAH_SOAL_CFIT;
  if (n < 1 || n > maks) return null;

  const namaBerkas = `${String(n).padStart(2, '0')}.jpg`;
  try {
    const isi = await readFile(
      join(process.cwd(), sumber === 'CONTOH' ? DIR_CONTOH : DIR, namaBerkas),
    );
    return { isi, tipe: 'image/jpeg' };
  } catch {
    // Berkasnya tidak ada. Bedanya dengan nomor yang tidak sah tidak perlu
    // dibedakan ke luar — keduanya "tidak ada gambar".
    return null;
  }
}

/**
 * Lebar & tinggi JPEG dibaca dari KEPALA berkasnya (penanda SOF), tanpa
 * pustaka gambar — Tahap H4, untuk panel Kelengkapan Psikotes ("gambar CFIT
 * masih ±740 piksel"). Murni: hanya membaca `Buffer`. `null` kalau bukan JPEG
 * atau penandanya tidak ditemukan di potongan yang diberikan.
 */
export function ukuranJpeg(buf: Uint8Array): { lebar: number; tinggi: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 3 < buf.length) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const penanda = buf[i + 1];
    // Isian 0xFF berturut-turut dan penanda tanpa panjang dilewati.
    if (penanda === 0xff) {
      i++;
      continue;
    }
    if (penanda === 0xd8 || penanda === 0x01 || (penanda >= 0xd0 && penanda <= 0xd7)) {
      i += 2;
      continue;
    }
    const panjang = (buf[i + 2] << 8) | buf[i + 3];
    // SOF0–SOF15, kecuali DHT (C4), JPG (C8), DAC (CC).
    if (penanda >= 0xc0 && penanda <= 0xcf && penanda !== 0xc4 && penanda !== 0xc8 && penanda !== 0xcc) {
      if (i + 8 >= buf.length) return null;
      const tinggi = (buf[i + 5] << 8) | buf[i + 6];
      const lebar = (buf[i + 7] << 8) | buf[i + 8];
      return lebar > 0 && tinggi > 0 ? { lebar, tinggi } : null;
    }
    if (penanda === 0xda || panjang < 2) return null; // data gambar mulai, SOF tidak ada
    i += 2 + panjang;
  }
  return null;
}

/**
 * Lebar tiap gambar soal CFIT yang ASLI, urut nomor 1..50. `null` pada nomor
 * yang berkasnya tidak ada atau tidak terbaca — bukan ditebak.
 *
 * Membaca 256 KB pertama saja: penanda SOF ada di kepala berkas, dan halaman
 * Psikotes tidak perlu memuat seluruh bank gambar setiap kali dibuka. Berkasnya
 * disebut untuk `/hrd/psikotes` pada `outputFileTracingIncludes`.
 */
export async function lebarGambarCfit(): Promise<(number | null)[]> {
  return Promise.all(
    Array.from({ length: JUMLAH_SOAL_CFIT }, async (_, i) => {
      const jalur = join(process.cwd(), DIR, `${String(i + 1).padStart(2, '0')}.jpg`);
      try {
        const berkas = await open(jalur, 'r');
        try {
          const buf = Buffer.alloc(256 * 1024);
          const { bytesRead } = await berkas.read(buf, 0, buf.length, 0);
          return ukuranJpeg(buf.subarray(0, bytesRead))?.lebar ?? null;
        } finally {
          await berkas.close();
        }
      } catch {
        return null;
      }
    }),
  );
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
