import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Pembaca berkas video instruksi CFIT.
 *
 * **Videonya dilayani dari server sendiri, bukan ditanam dari YouTube atau
 * layanan lain.** Alasannya sama seperti font Montserrat yang berkasnya ikut
 * terbit alih-alih dimuat dari Google: halaman kandidat tidak melakukan satu pun
 * permintaan ke server luar. Video yang ditanam dari YouTube berarti setiap
 * pelamar dikirim ke Google beserta alamat halaman tesnya — dan alamat itu memuat
 * tanda tangan sesinya.
 *
 * Kalau HRD lebih suka menaruhnya di YouTube atau Vimeo, itu keputusan yang perlu
 * dibicarakan lebih dulu, bukan diputuskan di sini: yang ditukar adalah privasi
 * pelamar dengan kemudahan mengunggah.
 *
 * Letaknya di `prisma/data/cfit-video/`, bukan `public/`, dengan alasan yang sama
 * seperti gambar soalnya — lihat `src/lib/cfit-gambar.ts`. Video instruksi
 * memberi tahu bentuk soal tiap bagian; ia bagian dari bank soal.
 *
 * Berkas di luar `public/` hanya ikut terkirim ke Vercel kalau disebut pada
 * `outputFileTracingIncludes` di `next.config.mjs`.
 */

const DIR = 'prisma/data/cfit-video';

/**
 * Jenis berkas yang dilayani, beserta tipe MIME-nya.
 *
 * Daftar tertutup, dan namanya dicocokkan ke daftar ini — bukan disimpulkan dari
 * teks setelah titik yang dikirim peminta. Nama berkas yang datang dari luar,
 * sebersih apa pun kelihatannya, adalah cara paling lazim membuat pembaca berkas
 * melayani berkas lain di komputer yang sama.
 */
const TIPE: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.m4v': 'video/mp4',
};

/** Jenis berkas yang boleh ditulis di kolom `video`. Dipakai importer juga. */
export const JENIS_VIDEO_CFIT = Object.keys(TIPE);

/**
 * Nama berkas yang sah: huruf/angka/titik/garis, tanpa pemisah folder.
 *
 * Sengaja tidak memakai daftar larangan ("tidak boleh ada `..`"): daftar larangan
 * selalu ketinggalan satu bentuk. Yang dipakai daftar izin.
 */
const NAMA_SAH = /^[A-Za-z0-9._-]+$/;

export function namaVideoSah(nama: string): boolean {
  if (!NAMA_SAH.test(nama)) return false;
  if (nama.startsWith('.')) return false;
  const titik = nama.lastIndexOf('.');
  if (titik <= 0) return false;
  return JENIS_VIDEO_CFIT.includes(nama.slice(titik).toLowerCase());
}

/** Letak berkasnya di disk. Dipakai importer untuk memeriksa keberadaannya. */
export function letakVideoCfit(nama: string): string {
  return join(process.cwd(), DIR, nama);
}

export type VideoCfit = { isi: Buffer; tipe: string };

/**
 * Membaca satu berkas video.
 *
 * Dibaca seluruhnya ke memori, TANPA dukungan `Range` — jadi peramban tidak bisa
 * melompat ke tengah video, dan berkasnya harus kecil. Itu batasan yang dipilih
 * sadar: video instruksi hanya diputar dari awal sampai habis, dan menangani
 * `Range` dengan benar di function berumur pendek Vercel jauh lebih rumit
 * daripada nilainya di sini.
 *
 * Kalau videonya nanti besar (lebih dari beberapa puluh MB), yang benar bukan
 * menambal fungsi ini melainkan memindahkannya ke penyimpanan yang memang
 * melayani video.
 */
export async function bacaVideoCfit(nama: unknown): Promise<VideoCfit | null> {
  if (typeof nama !== 'string' || !namaVideoSah(nama)) return null;
  const tipe = TIPE[nama.slice(nama.lastIndexOf('.')).toLowerCase()];
  if (!tipe) return null;
  try {
    const isi = await readFile(letakVideoCfit(nama));
    return { isi, tipe };
  } catch {
    return null;
  }
}

/** Ada tidak berkasnya. Dipakai importer, supaya nama yang salah tulis ketahuan. */
export async function videoCfitAda(nama: string): Promise<boolean> {
  if (!namaVideoSah(nama)) return false;
  try {
    return (await stat(letakVideoCfit(nama))).isFile();
  } catch {
    return false;
  }
}
