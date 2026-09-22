/**
 * Video instruksi lewat YouTube (21 September 2026, keputusan HRD).
 * MURNI: tanpa database, tanpa env, tanpa jaringan. Diuji `npm run cek:video`.
 *
 * ## Kenapa pindah dari Supabase Storage
 *
 * Kuota. Satu kandidat CFIT + Kraepelin menonton enam video (±150–350 MB); paket
 * gratis Supabase hanya menanggung ±10 GB kiriman sebulan, jadi habis sebelum
 * kandidat ke-60 — sementara sasarannya 500 kandidat sebulan. Yang lebih
 * berbahaya: video dan DATABASE ada di proyek Supabase yang SAMA, jadi proyek
 * yang dibatasi karena video ikut menghentikan penyimpanan jawaban kandidat.
 * YouTube memikul kiriman videonya tanpa biaya.
 *
 * Google Drive ditolak: video yang sering diputar bisa diblokir sementara
 * ("terlalu banyak diakses") dan pemutarnya kadang meminta login.
 *
 * ## Urutannya: YouTube → berkas Supabase → tanpa video
 *
 * Jalur Supabase TIDAK dibuang. Kunci yang tautan YouTube-nya kosong tetap
 * memakai berkas di bucket kalau ada — dan kalau suatu hari naik ke paket
 * berbayar, mengosongkan berkas JSON-nya sudah cukup untuk kembali.
 *
 * ## Tiga hal yang jangan diubah tanpa membaca ini
 *
 * - **Domain `youtube-nocookie.com`**, bukan `youtube.com`: YouTube tidak
 *   memasang kuki pelacak sampai videonya diputar.
 * - **`referrerPolicy="strict-origin"` pada iframe-nya** (di `PemutarVideo`).
 *   Seluruh aplikasi berkebijakan `no-referrer`, dan YouTube menolak memutar
 *   video sematan yang datang tanpa perujuk sama sekali (galat 153).
 *   `strict-origin` hanya mengirim NAMA DOMAIN — alamat halaman kandidat, yang
 *   memuat tanda tangan sesinya, tetap tidak ikut terkirim.
 * - **Tautan yang tidak terbaca DITOLAK, bukan ditebak** — dan `cek:video`
 *   gagal kalau berkas JSON-nya memuat tautan seperti itu, supaya salah tempel
 *   ketahuan sebelum terbit, bukan saat kandidat menemukan kotak kosong.
 */

import daftar from '../../prisma/data/video-youtube.json';
import type { KunciVideo } from './video-instruksi';

/** ID video YouTube selalu 11 huruf/angka/`-`/`_`. */
const POLA_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Mengambil ID video dari tautan YouTube yang biasa ditempel orang:
 * `youtu.be/ID`, `youtube.com/watch?v=ID`, `/embed/ID`, `/shorts/ID`, `/live/ID`,
 * atau ID-nya saja. Yang lain — termasuk tautan Drive — `null`.
 */
export function bacaIdYoutube(teks: string): string | null {
  const t = teks.trim();
  if (POLA_ID.test(t)) return t;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const bagian = url.pathname.split('/').filter(Boolean);
    if (bagian[0] === 'watch') id = url.searchParams.get('v');
    else if (['embed', 'shorts', 'live', 'v'].includes(bagian[0] ?? '')) id = bagian[1] ?? null;
  }
  return id && POLA_ID.test(id) ? id : null;
}

/**
 * Alamat sematan. `rel=0` membatasi saran video di akhir ke channel yang sama —
 * karena itu videonya diunggah di channel khusus rekrutmen.
 */
export function alamatSematYoutube(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
}

const isi = daftar as Record<string, string>;

/** ID YouTube untuk satu kunci, atau `null` kalau kosong/tidak terbaca. */
export function idYoutubeUntuk(kunci: KunciVideo): string | null {
  const teks = isi[kunci];
  return typeof teks === 'string' && teks.trim() !== '' ? bacaIdYoutube(teks) : null;
}

/** Isian berkas JSON yang terisi tapi tidak terbaca sebagai tautan YouTube. */
export function tautanYoutubeRusak(kunci: readonly KunciVideo[]): string[] {
  return kunci.filter((k) => {
    const teks = isi[k];
    return typeof teks === 'string' && teks.trim() !== '' && bacaIdYoutube(teks) === null;
  });
}

/** Kunci di berkas JSON yang tidak dikenal — biasanya salah ketik nama kunci. */
export function kunciYoutubeAsing(kunci: readonly KunciVideo[]): string[] {
  return Object.keys(isi).filter((k) => !k.startsWith('_') && !(kunci as readonly string[]).includes(k));
}

export type SumberVideo =
  | { jenis: 'YOUTUBE'; src: string }
  | { jenis: 'BERKAS'; src: string };

/** YouTube lebih dulu, lalu berkas Supabase, lalu tanpa video. */
export function pilihSumberVideo(
  idYoutube: string | null,
  alamatBerkas: string | null,
): SumberVideo | null {
  if (idYoutube) return { jenis: 'YOUTUBE', src: alamatSematYoutube(idYoutube) };
  if (alamatBerkas) return { jenis: 'BERKAS', src: alamatBerkas };
  return null;
}
