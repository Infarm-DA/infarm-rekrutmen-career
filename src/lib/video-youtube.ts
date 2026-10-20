/**
 * Video instruksi lewat YouTube (21 September 2026, keputusan HRD).
 * MURNI: tanpa database, tanpa env, tanpa jaringan. Diuji `npm run cek:video`.
 *
 * Tautannya tersimpan di DATABASE sejak Tahap H4 (25 Oktober 2026), tabel
 * `video_youtube`, dan disunting admin di Psikotes → Video instruksi — berlaku
 * tanpa deploy. Pembacanya `src/lib/video-tautan.ts` (server). Berkas lama
 * `prisma/data/video-youtube.json` dibuang setelah isinya dipindah.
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
 * berbayar, mengosongkan tautannya di layar sudah cukup untuk kembali.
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
 * - **Tautan yang tidak terbaca DITOLAK, bukan ditebak** — `periksaTautanVideo()`
 *   menolaknya saat disimpan, di layar DAN di route admin, supaya salah tempel
 *   ketahuan saat itu juga, bukan saat kandidat menemukan kotak kosong.
 */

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

/**
 * ID YouTube dari tautan yang TERSIMPAN, atau `null` kalau kosong/tidak
 * terbaca. Yang tidak terbaca semestinya mustahil (ditolak saat disimpan);
 * kalau ada, ia diperlakukan sebagai kosong — jatuh ke berkas Supabase, bukan
 * kotak hitam.
 */
export function idYoutubeDari(tautan: string | null | undefined): string | null {
  return typeof tautan === 'string' && tautan.trim() !== '' ? bacaIdYoutube(tautan) : null;
}

/** Tautan Google Drive — dikenali supaya alasan penolakannya bisa disebut. */
function tautanDrive(teks: string): boolean {
  return /(^|[/.])drive\.google\.com|docs\.google\.com\/[^ ]*file\//i.test(teks);
}

export type HasilPeriksaTautan =
  | { kosong: true }
  | { kosong: false; id: string; tautan: string }
  | { kosong: false; id: null; tolak: string };

/**
 * Isian satu kotak tautan, sebelum disimpan — SATU pemeriksa untuk layar dan
 * route admin. Yang ditolak di sini tidak pernah sampai ke database.
 *
 * Kosong itu SAH: artinya kembali ke berkas Supabase (atau tanpa video).
 */
export function periksaTautanVideo(teks: string): HasilPeriksaTautan {
  const t = teks.trim();
  if (t === '') return { kosong: true };
  if (t.length > 500) return { kosong: false, id: null, tolak: 'Tautan terlalu panjang.' };
  if (tautanDrive(t)) {
    return {
      kosong: false,
      id: null,
      tolak: 'Tautan Google Drive ditolak — Drive memblokir video yang sering diputar.',
    };
  }
  const id = bacaIdYoutube(t);
  if (!id) {
    return {
      kosong: false,
      id: null,
      tolak: 'Bukan tautan video YouTube yang terbaca — tempel tautan seperti https://youtu.be/XXXXXXXXXXX.',
    };
  }
  return { kosong: false, id, tautan: t };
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
