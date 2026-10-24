/**
 * Pencocok "9 pola" Kraepelin (M3b, 24 Oktober 2026) — SATU fungsi, dipakai
 * kartu hasil (pola kandidat ditandai), pemeriksa versi tafsir
 * (`periksaTafsir()`: tiap kombinasi jatuh ke tepat satu pola), dan
 * `cek:hasil`. Pencocok kedua untuk hal yang sama pasti menyimpang.
 *
 * MURNI, tanpa impor. Rentangnya DIBACA DARI DATA — teks `kombinasi` tiap pola
 * di versi tafsir, mis. "Ketelitian 5–7 + Kecepatan 5–7" — tidak ditulis di
 * kode. Bagian dibedakan menurut KATANYA (Ketelitian / Kecepatan), bukan
 * urutannya. Teks yang tidak terbaca = pola itu tidak memuat skor apa pun
 * (pemeriksa versi yang menyebutnya).
 */

type Rentang = [number, number];

function rentangDari(teks: string): Rentang | null {
  const m = teks.match(/(\d+)\s*(?:[–-]\s*(\d+))?/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2] ?? m[1]);
  return a <= b ? [a, b] : null;
}

/** Rentang Ketelitian & Kecepatan satu pola; null kalau teksnya tidak terbaca. */
export function rentangPola(kombinasi: string): { ketelitian: Rentang; kecepatan: Rentang } | null {
  let ketelitian: Rentang | null = null;
  let kecepatan: Rentang | null = null;
  for (const bagian of kombinasi.split('+')) {
    if (/ketelitian/i.test(bagian)) ketelitian = rentangDari(bagian.replace(/ketelitian/i, ''));
    else if (/kecepatan/i.test(bagian)) kecepatan = rentangDari(bagian.replace(/kecepatan/i, ''));
  }
  return ketelitian && kecepatan ? { ketelitian, kecepatan } : null;
}

/** Indeks SEMUA pola yang memuat sepasang skor (seharusnya tepat satu). */
export function polaYangMemuat(
  ketelitian: number,
  kecepatan: number,
  pola: readonly { kombinasi: string }[],
): number[] {
  const hasil: number[] = [];
  pola.forEach((p, i) => {
    const r = rentangPola(p.kombinasi);
    if (
      r &&
      ketelitian >= r.ketelitian[0] &&
      ketelitian <= r.ketelitian[1] &&
      kecepatan >= r.kecepatan[0] &&
      kecepatan <= r.kecepatan[1]
    ) {
      hasil.push(i);
    }
  });
  return hasil;
}

/**
 * Pola untuk sepasang skor — indeks di daftar pola, atau null kalau salah satu
 * skor kosong atau tidak tepat satu pola yang memuatnya (tidak ditebak).
 */
export function polaKraepelin(
  ketelitian: number | null,
  kecepatan: number | null,
  pola: readonly { kombinasi: string }[],
): number | null {
  if (ketelitian === null || kecepatan === null) return null;
  const i = polaYangMemuat(ketelitian, kecepatan, pola);
  return i.length === 1 ? i[0] : null;
}
