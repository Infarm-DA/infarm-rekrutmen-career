import type { IsiTafsirKraepelin, KombinasiKraepelin } from './tafsir';

/**
 * Pemilih kombinasi Kraepelin TANPA berkas bawaan (BUG-029). Kartu hasil di
 * peramban memakai ini; `kraepelin-interpretasi.ts` membungkusnya dengan
 * bawaan berkas repo untuk server & skrip. Dipisah supaya JSON 75 KB itu
 * tidak ikut ke bundel browser setiap halaman hasil.
 *
 * `null` kalau salah satu skornya belum ada — kombinasi TIDAK ditebak dari
 * skor yang tinggal separuh.
 */
export function pilihKombinasiKraepelin(
  ketelitian: number | null,
  kecepatan: number | null,
  isi: IsiTafsirKraepelin,
): KombinasiKraepelin | null {
  if (ketelitian === null || kecepatan === null) return null;
  return isi.kombinasi.find((k) => k.ketelitian === ketelitian && k.kecepatan === kecepatan) ?? null;
}
