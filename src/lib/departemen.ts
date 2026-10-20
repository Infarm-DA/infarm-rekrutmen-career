/**
 * Aturan nama departemen (Tahap H2, 23 Oktober 2026).
 *
 * MURNI — tanpa database — supaya layar DAN server memakai aturan yang sama,
 * dan supaya `cek:lowongan` bisa mengujinya. Polanya disalin dari jenis form
 * (`slugJenisForm` / `periksaNamaJenisForm` di screening.ts), termasuk
 * batasnya: yang disamakan mesin cuma besar-kecil huruf dan spasi berlebih.
 * "Gudang" versus "Logistik & Gudang" tetap dua baris — hanya orang yang tahu
 * keduanya sama.
 */

export const BATAS_NAMA_DEPARTEMEN = 60;

export type DepartemenPilihan = { id: string; nama: string; dipakai: number };

export function slugDepartemen(nama: string): string {
  return nama.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Pesan masalah, kosong kalau nama boleh dipakai. */
export function periksaNamaDepartemen(nama: string, sudahAda: string[]): string[] {
  const bersih = nama.trim();
  if (bersih === '') return ['Nama departemen belum diisi.'];
  const masalah: string[] = [];
  if (bersih.length > BATAS_NAMA_DEPARTEMEN) {
    masalah.push(`Nama departemen terlalu panjang (${bersih.length}). Batasnya ${BATAS_NAMA_DEPARTEMEN} huruf.`);
  }
  if (sudahAda.map(slugDepartemen).includes(slugDepartemen(bersih))) {
    masalah.push(
      `Departemen "${bersih}" sudah ada. Dua departemen yang namanya cuma beda besar-kecil huruf tidak bisa dibedakan di daftar pilihan.`,
    );
  }
  return masalah;
}
