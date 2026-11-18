/**
 * Catatan "koneksi terputus" Kraepelin kotak untuk HRD (T048, keputusan pemilik
 * 16 November 2026). Murni, diuji `npm run cek:sesi`.
 *
 * Kandidat yang terputus bisa melewatkan aba-aba PINDAH, lalu tercatat kurang
 * pindah. Skornya TIDAK diubah — yang ditambahkan cuma keterangan supaya HRD
 * tahu kenapa angkanya bisa begitu. Tidak pernah tampil di /u.
 *
 * Dua sumber, keduanya dicatat di `catatan_pengaturan` jenis
 * `KONEKSI_TERPUTUS` (sasaran `attempt:<id>`, `sesudah: { detik, sumber }`),
 * tanpa migrasi:
 *  - `SIMPAN`: peramban gagal menyimpan jawaban lalu pulih (dari kegagalan
 *    pertama sampai berhasil lagi);
 *  - `BUKA_ULANG`: halaman tes dibuka ulang di tengah tes — selang sejak
 *    jawaban terakhir yang sampai ke server.
 * Yang dicatat hanya selang ≥ `AMBANG_TERPUTUS_DETIK` (satu tempo PINDAH).
 */
export const AMBANG_TERPUTUS_DETIK = 15;
export const BATAS_LAPORAN_TERPUTUS = 20;

export type SumberTerputus = 'SIMPAN' | 'BUKA_ULANG';

export function layakDicatat(detik: number): boolean {
  return Number.isFinite(detik) && detik >= AMBANG_TERPUTUS_DETIK;
}

/** Ringkasan untuk HRD: jumlah kejadian + total detik. Null = tidak ada catatan. */
export function ringkasTerputus(daftarDetik: readonly number[]): { kali: number; detik: number } | null {
  const sah = daftarDetik.filter((d) => layakDicatat(d)).map((d) => Math.round(d));
  if (sah.length === 0) return null;
  return { kali: sah.length, detik: sah.reduce((a, b) => a + b, 0) };
}

/** "Koneksi kandidat terputus 2 kali, total 45 detik. Skor tidak diubah." */
export function kalimatTerputus(r: { kali: number; detik: number }): string {
  return `Koneksi kandidat terputus ${r.kali} kali, total ${r.detik} detik. Skor tidak diubah.`;
}

/** Baca `sesudah.detik` dari baris catatan; yang tidak terbaca = 0 (tidak dihitung). */
export function detikDariCatatan(sesudah: unknown): number {
  const d = Number((sesudah as { detik?: unknown } | null)?.detik);
  return Number.isFinite(d) ? d : 0;
}
