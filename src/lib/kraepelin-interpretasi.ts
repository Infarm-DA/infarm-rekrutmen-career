/**
 * Interpretasi 49 kombinasi Kraepelin bentuk KOTAK — MURNI, tanpa database dan
 * tanpa env. Diuji `npm run cek:hasil`.
 *
 * Isinya dokumen HRD "Panduan Interpretasi Hasil Tes Kraepelin Modifikasi"
 * (15 September 2026), disimpan sebagai BERKAS DATA di
 * `prisma/data/kraepelin-interpretasi.json` — disalin dari PDF-nya lewat
 * program, bukan diketik ulang, dan tidak disunting. Mengganti kalimatnya =
 * sunting berkas itu; berlaku sesudah deploy, sama seperti `cfit-kategori.json`.
 *
 * Dipilih dari DUA SKOR 1–7 yang sudah dihitung engine (Ketelitian × Kecepatan),
 * bukan dari angka benar/salah mentah. Sebabnya: kombinasinya menjelaskan skor,
 * dan skor itu sudah melewati koreksi selisih pindah. Membaca ulang benar/salah
 * di sini berarti aturan norma kedua yang bisa berselisih dengan yang pertama.
 *
 * Dihitung SAAT DITAMPILKAN, tidak disimpan di `summary` — alasan yang sama
 * dengan kategori CFIT: hasil lama langsung ikut punya interpretasi, dan
 * kalimat yang diganti HRD tidak meninggalkan salinan basi di database.
 */

import data from '../../prisma/data/kraepelin-interpretasi.json';

export type InterpretasiKraepelin = {
  ketelitian: number;
  kecepatan: number;
  judul: string;
  profilUmum: string;
  polaKerja: string;
  implikasi: string;
  rekomendasi: string;
};

/** Seluruh 49 kombinasi, urut seperti di dokumen HRD. */
export const KOMBINASI_KRAEPELIN: readonly InterpretasiKraepelin[] = data.kombinasi;

/** "Catatan penting" bagian 1 dokumen HRD, apa adanya. */
export const CATATAN_KRAEPELIN: string = data.catatan;

/**
 * Interpretasi untuk sepasang skor. `null` kalau salah satu skornya belum ada
 * (tidak ada rentang norma yang cocok) — kombinasi TIDAK ditebak dari skor
 * yang tinggal separuh.
 */
export function interpretasiKraepelin(
  ketelitian: number | null,
  kecepatan: number | null,
): InterpretasiKraepelin | null {
  if (ketelitian === null || kecepatan === null) return null;
  return (
    KOMBINASI_KRAEPELIN.find((k) => k.ketelitian === ketelitian && k.kecepatan === kecepatan) ?? null
  );
}
