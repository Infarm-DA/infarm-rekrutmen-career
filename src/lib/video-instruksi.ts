/**
 * Video instruksi tes — daftar, letak berkas, dan siapa boleh memintanya.
 * MURNI: tanpa database, tanpa env, tanpa jaringan. Diuji `npm run cek:video`.
 *
 * ## Kenapa di Supabase Storage (14 September 2026, keputusan HRD)
 *
 * Videonya sampai ±60 MB. Cara lama — berkas di `prisma/data/cfit-video/`,
 * dibaca utuh lalu dikirim lewat route aplikasi — tidak sanggup memikulnya:
 * function Vercel membatasi satu kiriman sekitar 4,5 MB, dan berkas sebesar itu
 * di repo membuat paket function melewati batas ukurannya. Video dari penyimpanan
 * yang memang melayani video juga bisa dilompati dan diputar sambil dimuat.
 *
 * ## Nama berkasnya TETAP
 *
 * HRD mengunggah lewat dashboard Supabase dengan nama di bawah — tidak ada
 * importer, tidak ada kolom database, tidak ada config yang perlu diisi. Berkas
 * yang belum diunggah berarti layar tampil tanpa video, persis seperti sebelum
 * video ada. Mengganti video = mengunggah ulang dengan nama yang sama.
 */

/** Nama bucket di Supabase Storage. Bucket-nya PRIVAT — tidak ada tautan publik. */
export const BUCKET_VIDEO = 'video-instruksi';

type Tujuan = 'CFIT' | 'KRAEPELIN_KOTAK';

const DAFTAR = {
  'cfit-pembuka': { letak: 'cfit/pembuka.mp4', tujuan: 'CFIT', judul: 'CFIT — petunjuk umum' },
  'cfit-bagian-1': { letak: 'cfit/bagian-1.mp4', tujuan: 'CFIT', judul: 'CFIT — bagian 1' },
  'cfit-bagian-2': { letak: 'cfit/bagian-2.mp4', tujuan: 'CFIT', judul: 'CFIT — bagian 2' },
  'cfit-bagian-3': { letak: 'cfit/bagian-3.mp4', tujuan: 'CFIT', judul: 'CFIT — bagian 3' },
  'cfit-bagian-4': { letak: 'cfit/bagian-4.mp4', tujuan: 'CFIT', judul: 'CFIT — bagian 4' },
  kraepelin: { letak: 'kraepelin/petunjuk.mp4', tujuan: 'KRAEPELIN_KOTAK', judul: 'Kraepelin — petunjuk' },
} as const satisfies Record<string, { letak: string; tujuan: Tujuan; judul: string }>;

export type KunciVideo = keyof typeof DAFTAR;

export const KUNCI_VIDEO = Object.keys(DAFTAR) as KunciVideo[];

/**
 * Kunci yang sah. Kunci datang dari URL, jadi dicocokkan ke DAFTAR TERTUTUP —
 * letak berkasnya tidak pernah disusun dari teks yang dikirim peminta.
 */
export function kunciVideoSah(x: unknown): x is KunciVideo {
  return typeof x === 'string' && Object.prototype.hasOwnProperty.call(DAFTAR, x);
}

/** Letak berkas di dalam bucket, mis. `cfit/bagian-2.mp4`. */
export function letakVideo(kunci: KunciVideo): string {
  return DAFTAR[kunci].letak;
}

export function judulVideo(kunci: KunciVideo): string {
  return DAFTAR[kunci].judul;
}

/** Folder-folder yang perlu dibaca untuk tahu berkas mana yang sudah ada. */
export const FOLDER_VIDEO = [...new Set(KUNCI_VIDEO.map((k) => letakVideo(k).split('/')[0]))];

/** Bentuk test yang dibaca aturan izin — string, supaya modul ini tetap murni. */
export type TesUntukVideo = { type: string; scoringMethod: string };

function tujuanTes(tes: TesUntukVideo): Tujuan | null {
  if (tes.type === 'CFIT') return 'CFIT';
  // Kraepelin bercabang pada METODE SCORING, bukan TestType — kedua bentuknya
  // memakai TestType yang sama, dan bentuk kolom tidak punya video ini.
  if (tes.scoringMethod === 'KRAEPELIN_GRID_ACCURACY') return 'KRAEPELIN_KOTAK';
  return null;
}

/**
 * Video ini boleh diminta attempt dengan test ini?
 *
 * Tanpa pemeriksaan ini, satu token sah untuk tes DISC cukup untuk meminta video
 * CFIT — tidak berbahaya besar, tapi tidak ada alasan membukanya. Termasuk
 * `CFIT_CONTOH` di simulasi: `TestType`-nya CFIT, dan videonya memang sama.
 */
export function videoBolehUntuk(kunci: KunciVideo, tes: TesUntukVideo): boolean {
  return tujuanTes(tes) === DAFTAR[kunci].tujuan;
}

/** Video pembuka di halaman petunjuk sebelum "Mulai test sekarang", kalau ada. */
export function kunciVideoPembuka(tes: TesUntukVideo): KunciVideo | null {
  const tujuan = tujuanTes(tes);
  if (tujuan === 'CFIT') return 'cfit-pembuka';
  if (tujuan === 'KRAEPELIN_KOTAK') return 'kraepelin';
  return null;
}

/** Video layar instruksi satu bagian CFIT; `null` untuk nomor di luar 1–4. */
export function kunciVideoBagianCfit(nomor: number): KunciVideo | null {
  const kunci = `cfit-bagian-${nomor}`;
  return kunciVideoSah(kunci) ? kunci : null;
}

/**
 * Alamat yang ditaruh di `<video src>` — route aplikasi, BUKAN tautan Supabase.
 *
 * Tautan Supabase-nya dibuat route itu setelah token diperiksa, dan berlaku
 * sementara. Kalau tautan tertandanya ditulis langsung ke halaman, ia ikut
 * tersimpan di sumber halaman dan bisa diteruskan tanpa token.
 */
export function alamatVideo(token: string, attemptId: string, kunci: KunciVideo): string {
  return `/api/candidate/${token}/attempt/${attemptId}/video/${kunci}`;
}

/**
 * Menyusun tautan lengkap dari jawaban `sign` Supabase, yang berupa jalur relatif
 * (`/object/sign/…?token=…`). Kalau suatu hari jawabannya sudah lengkap, dipakai
 * apa adanya. Jawaban yang bukan keduanya menghasilkan `null`, bukan ditebak.
 */
export function gabungTautanTertanda(supabaseUrl: string, signedURL: unknown): string | null {
  if (typeof signedURL !== 'string' || signedURL === '') return null;
  if (/^https:\/\//.test(signedURL)) return signedURL;
  if (!signedURL.startsWith('/')) return null;
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1${signedURL}`;
}
