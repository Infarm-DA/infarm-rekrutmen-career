/** Yang sama untuk setiap adaptor penyedia sungguhan (7 Desember 2026). MURNI. */

/** Batas satu panggilan. Route ber-`maxDuration` 60 detik; sisanya untuk database. */
export const BATAS_WAKTU_MS = 45_000;

/** Termasuk token "berpikir" model. Ringkasannya sendiri ±500 token. */
export const MAKS_TOKEN_KELUARAN = 8_000;

/** Instruksi sistem = prompt + berkas aturan. Tanpa tanggal/id apa pun, supaya cache penyedia mengenalinya. */
export function instruksiSistem(prompt: string, aturan: string): string {
  return `${prompt.trim()}\n\n---\n\n${aturan.trim()}\n`;
}

/**
 * Alamat TIRUAN penyedia untuk uji (`AI_ALAMAT_TIRUAN`, mis. http://127.0.0.1:3999).
 * Hanya di luar produksi DAN hanya ke mesin sendiri: alamat lain diabaikan, supaya satu
 * env yang keliru tidak mengirim kunci API ke server orang.
 */
export function alamatTiruan(env: Record<string, string | undefined>): string | null {
  const t = env.AI_ALAMAT_TIRUAN?.trim();
  if (!t || env.VERCEL_ENV) return null;
  return /^http:\/\/(127\.0\.0\.1|localhost):\d{2,5}$/.test(t) ? t : null;
}
