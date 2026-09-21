/**
 * Interpretasi 49 kombinasi Kraepelin bentuk KOTAK — MURNI, tanpa database dan
 * tanpa env. Diuji `npm run cek:hasil`.
 *
 * Isinya dokumen HRD "Panduan Interpretasi Hasil Tes Kraepelin Modifikasi",
 * disimpan sebagai BERKAS DATA di `prisma/data/kraepelin-interpretasi.json` —
 * disalin lewat program, bukan diketik ulang, dan tidak disunting. Mengganti
 * kalimatnya = sunting berkas itu; berlaku sesudah deploy, sama seperti
 * `cfit-kategori.json`.
 *
 * **Versi 17 September 2026 menggantikan versi 15 September seluruhnya.**
 * Disalin dari `.docx`-nya, bukan dari PDF: ekstraksi PDF memotong kata di ujung
 * baris ("kehati-hatian" jadi "kehatihatian"), sedangkan docx menyimpan satu
 * paragraf utuh. Setiap potongannya lalu dicocokkan dengan PDF yang dikirim HRD,
 * dan 285 dari 285 cocok.
 *
 * Versi baru itu menutup DUA kejanggalan versi lama, dan `cek:hasil` menguncinya
 * supaya tidak kembali lewat naskah yang tertukar:
 *
 *   - 11 kombinasi (Ketelitian 5 × semua kecepatan, dan Ketelitian 1–4 ×
 *     Kecepatan 5) dulu berbunyi "performa lemah pada kedua aspek" — termasuk
 *     yang berjudul "Profil Unggul". Sekarang kalimat itu hanya ada di kelompok
 *     Ketelitian 1–3 × Kecepatan 1–3.
 *   - Profil umum dulu menyebut rentang tabel norma naskah (≥ 99, < 59, lebih
 *     dari 11) yang berbeda dari norma aplikasi. Sekarang ≥ 98, ≤ 59, dan ≥ 11 —
 *     sama persis dengan `kraepelin-norma.csv`.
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

export type PolaKraepelin = {
  /** Mis. "Ketelitian 5–7 + Kecepatan 5–7". */
  kombinasi: string;
  /** Sebutan profil — sama dengan ekor judul tiap kombinasi yang masuk pola ini. */
  sebutan: string;
  interpretasi: string;
};

/**
 * Bagian 4 dokumen HRD: sembilan pola besar yang merangkum 49 kombinasi.
 *
 * Belum ditampilkan di layar mana pun. Disimpan karena ia bagian dari dokumennya,
 * dan karena `cek:hasil` memakainya memastikan kedua bagian dokumen itu tidak
 * saling membantah — judul setiap kombinasi harus berekor sebutan pola yang
 * rentangnya memuat skor kombinasi itu.
 */
export const POLA_KRAEPELIN: readonly PolaKraepelin[] = data.ringkasanPola;

/** Bagian 5 dokumen HRD: "Hal yang Perlu Dihindari Saat Membaca Hasil", apa adanya. */
export const HAL_DIHINDARI_KRAEPELIN: readonly string[] = data.halDihindari;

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
