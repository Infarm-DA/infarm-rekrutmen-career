/**
 * Pemberitahuan "versi baru tersedia" (26 Oktober 2026) — aturan MURNI, diuji
 * `npm run cek:pembaruan`. Tanpa impor, jadi aman di browser.
 *
 * Versinya SHA commit deployment Vercel. Halaman yang sudah terbuka membawa
 * versi saat bundelnya dibuat; route `/api/versi` menjawab versi deployment
 * yang SEDANG aktif. Berbeda = ada deployment baru, dan halaman ini masih
 * memakai kode lama.
 *
 * Arah salahnya selalu ke DIAM: versi kosong di salah satu sisi (laptop,
 * staging tanpa variabel Vercel), jawaban yang tidak terbaca, atau jaringan
 * gagal — semuanya berarti tidak ada pemberitahuan. Pemberitahuan palsu
 * menyuruh orang memuat ulang di tengah isian tanpa alasan apa pun.
 */

/**
 * Paling sering sekali per MENIT — termasuk pemeriksaan karena tab difokuskan.
 * Dulu 5 menit (26 Oktober 2026); diturunkan 23 November 2026 (uji Preview B7):
 * ditambah 5–10 menit build Vercel, banner baru muncul sampai ±15 menit sesudah
 * push, dan terbaca "tidak muncul". Yang dibaca cuma berkas statis kecil dari
 * CDN (tanpa function), jadi biayanya hampir nol.
 */
export const SELANG_PERIKSA_MS = 60_000;

export type HasilPeriksa = { ok: true; versi: string | null } | { ok: false };

/** Versi yang dipakai membandingkan; kosong/spasi = tidak ada. */
export function rapikanVersi(v: string | null | undefined): string | null {
  const t = (v ?? '').trim();
  return t ? t : null;
}

/** Badan JSON `/api/versi` → versinya; bentuk lain = tidak terbaca (bukan galat). */
export function bacaJawabanVersi(badan: unknown): HasilPeriksa {
  if (!badan || typeof badan !== 'object' || !('versi' in badan)) return { ok: false };
  const v = (badan as { versi: unknown }).versi;
  if (v !== null && typeof v !== 'string') return { ok: false };
  return { ok: true, versi: rapikanVersi(v) };
}

/** Tampilkan pemberitahuan? Hanya kalau KEDUA versi terbaca dan berbeda. */
export function adaVersiBaru(versiHalaman: string | null | undefined, hasil: HasilPeriksa): boolean {
  if (!hasil.ok) return false;
  const kini = rapikanVersi(versiHalaman);
  return kini !== null && hasil.versi !== null && kini !== hasil.versi;
}

/**
 * Boleh memeriksa sekarang? Tab tersembunyi tidak pernah memeriksa (tidak ada
 * yang membaca pemberitahuannya), dan jeda antar pemeriksaan minimal
 * `SELANG_PERIKSA_MS` — fokus yang berulang-ulang tidak menambah permintaan.
 */
export function bolehPeriksa(sekarang: number, terakhir: number | null, terlihat: boolean): boolean {
  if (!terlihat) return false;
  return terakhir === null || sekarang - terakhir >= SELANG_PERIKSA_MS;
}
