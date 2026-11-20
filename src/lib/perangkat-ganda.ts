/**
 * Catatan perangkat kandidat untuk HRD (A1 & A7, uji manual 20 November 2026).
 * Murni dan tanpa impor — dipakai runner di peramban, route kandidat, dan
 * tampilan HRD. KETERANGAN saja: skor tidak diubah, tidak pernah tampil di /u.
 *
 * Dua jenis catatan di `catatan_pengaturan` (tanpa migrasi), sasaran
 * `attempt:<id>`, `olehId` kosong:
 *
 *  - `PERANGKAT_PERTAMA` `{ perangkat }` — perangkat (tab) yang PERTAMA mengirim
 *    jawaban / detak waktu dengan id. Yang paling awal menang kalau dua tercatat
 *    bersamaan. `PERANGKAT_GANDA` `{ perangkat }` — sekali per id lain yang
 *    datang selama attempt terbuka. HRD membaca "Dikerjakan dari N perangkat".
 *  - `GAMBAR_CFIT_GAGAL` `{ nomor }` — gambar soal CFIT tidak termuat di
 *    perangkat kandidat walau sudah diulang. Sekali per nomor.
 *
 * Kenapa id per TAB (sessionStorage), bukan per perangkat: dua tab di perangkat
 * yang sama sama berbahayanya dengan dua perangkat — jawaban terakhir menang.
 * Permintaan TANPA id (halaman lama yang belum dimuat ulang) tidak pernah
 * dihitung sebagai perangkat lain, jadi deploy ini tidak menuduh siapa pun.
 */

/** Header yang membawa id perangkat — header, bukan badan, supaya skema jawaban tidak berubah. */
export const HEADER_PERANGKAT = 'x-perangkat-tes';

/** Kalimat untuk kandidat — satu untuk kelima runner. */
export const PESAN_PERANGKAT_LAIN = 'Tes ini juga sedang dibuka di perangkat lain. Kerjakan di satu perangkat saja.';

/** Batas catatan per attempt — jaring pengaman terhadap peramban yang mengarang id. */
export const BATAS_PERANGKAT_GANDA = 5;
export const BATAS_GAMBAR_GAGAL = 60;

/** Id yang dibuat runner: huruf, angka, tanda hubung, 8–64 karakter. Selain itu = tanpa id. */
export function bacaIdPerangkat(nilai: string | null | undefined): string | null {
  if (typeof nilai !== 'string') return null;
  const t = nilai.trim();
  return /^[A-Za-z0-9-]{8,64}$/.test(t) ? t : null;
}

export function idDariCatatan(sesudah: unknown): string | null {
  const p = (sesudah as { perangkat?: unknown } | null)?.perangkat;
  return typeof p === 'string' ? p : null;
}

export function nomorDariCatatan(sesudah: unknown): number | null {
  const n = Number((sesudah as { nomor?: unknown } | null)?.nomor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** "Dikerjakan dari 2 perangkat." — null kalau hanya satu. */
export function kalimatPerangkatGanda(jumlahPerangkat: number): string | null {
  return jumlahPerangkat >= 2 ? `Dikerjakan dari ${jumlahPerangkat} perangkat.` : null;
}

/** "Gambar soal 3, 5 tidak termuat di perangkat kandidat — IQ perlu diperiksa." — null kalau tidak ada. */
export function kalimatGambarGagal(nomor: readonly number[]): string | null {
  const urut = [...new Set(nomor)].sort((a, b) => a - b);
  if (urut.length === 0) return null;
  return `Gambar soal ${urut.join(', ')} tidak termuat di perangkat kandidat — IQ perlu diperiksa.`;
}
