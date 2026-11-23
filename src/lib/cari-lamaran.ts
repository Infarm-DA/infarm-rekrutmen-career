/**
 * Pencarian kandidat di Progress rekrutmen (F1, 23 November 2026, permintaan
 * pemilik) — nama, email, atau nomor HP, di SELURUH tab.
 *
 * Murni (diuji `npm run cek:masuk`). Pelaksananya `idLamaranCocok()` di
 * `cari-lamaran-db.ts`; hasilnya menyaring lewat jalur yang SAMA dengan
 * saringan Posisi, jadi angka tiap tab ikut menghitung hasil pencarian.
 *
 * - Teks dicocokkan sebagai potongan, tanpa peduli huruf besar-kecil. `%` dan
 *   `_` di ketikan di-escape: keduanya huruf biasa bagi HRD, bukan pola.
 * - Nomor: hanya angkanya; awalan 62 / 0 dibuang supaya 0813…, +62813…, dan
 *   813… sama-sama ketemu (nomor tersimpan juga dibandingkan sebagai angka saja).
 *   Pencarian nomor baru dipakai kalau ketikannya PALING SEDIKIT 4 angka —
 *   "12" akan cocok dengan hampir semua nomor.
 * - Kurang dari 2 huruf = tidak mencari.
 */
export const MIN_CARI = 2;
export const MAKS_CARI = 80;

export type KataCari = {
  /** Ketikan apa adanya (dirapikan), untuk ditampilkan kembali. */
  teks: string;
  /** Pola ILIKE `%…%`, `%`/`_`/`\` sudah di-escape. */
  pola: string;
  /** Angka nomor tanpa awalan 62/0, atau null kalau bukan pencarian nomor. */
  angka: string | null;
};

export function bacaKataCari(mentah: string | null | undefined): KataCari | null {
  const teks = (mentah ?? '').replace(/\s+/g, ' ').trim().slice(0, MAKS_CARI);
  if (teks.length < MIN_CARI) return null;
  const pola = `%${teks.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  let angka: string | null = null;
  // Ketikan yang isinya nomor: angka dengan hiasan (spasi, -, +, titik, kurung) saja.
  if (/^[\d\s\-+().]+$/.test(teks)) {
    const d = teks.replace(/\D/g, '').replace(/^62/, '').replace(/^0+/, '');
    if (d.length >= 4) angka = d;
  }
  return { teks, pola, angka };
}
