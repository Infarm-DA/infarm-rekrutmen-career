/**
 * Pengiriman berurutan yang SEDANG berjalan di peramban ini (model notifikasi,
 * 12 November 2026, permintaan HRD).
 *
 * Dulu perulangan kirim hidup di dalam jendelanya: menutup jendela berarti
 * menghentikan pengiriman. Sekarang jendelanya boleh ditutup. Perulangan tetap
 * berjalan (janji JavaScript tidak ikut mati saat komponennya dilepas), dan
 * kemajuannya dibaca dari sini oleh `NotifikasiKirim` di bilah HRD. Karena
 * bilahnya ada di layout, pindah halaman di dalam aplikasi juga tidak
 * menghentikannya. Yang menghentikannya: muat ulang, tutup tab, atau tombol
 * Hentikan di notifikasi.
 *
 * Disimpan di memori modul, bukan state React: jendela pengirimnya bisa sudah
 * dilepas saat kemajuannya masih diperbarui.
 */

export type KirimanBerjalan = {
  id: string;
  judul: string;
  selesai: number;
  total: number;
  /** HRD menekan Hentikan. Berlaku sebelum kandidat berikutnya. */
  berhenti: boolean;
  /** Terisi saat perulangannya selesai. */
  hasil: { teks: string; gagal: string[] } | null;
};

let daftar: KirimanBerjalan[] = [];
const KOSONG: KirimanBerjalan[] = [];
const pendengar = new Set<() => void>();
let nomor = 0;

function umumkan(baru: KirimanBerjalan[]) {
  daftar = baru;
  for (const f of pendengar) f();
}

function ubah(id: string, sebagian: Partial<KirimanBerjalan>) {
  umumkan(daftar.map((k) => (k.id === id ? { ...k, ...sebagian } : k)));
}

export function langganKiriman(f: () => void): () => void {
  pendengar.add(f);
  return () => pendengar.delete(f);
}

export function bacaKiriman(): KirimanBerjalan[] {
  return daftar;
}

export function bacaKirimanServer(): KirimanBerjalan[] {
  return KOSONG;
}

export function mulaiKiriman(judul: string, total: number): string {
  nomor += 1;
  const id = `kirim-${nomor}`;
  umumkan([...daftar, { id, judul, selesai: 0, total, berhenti: false, hasil: null }]);
  return id;
}

export function majukanKiriman(id: string, selesai: number): void {
  ubah(id, { selesai });
}

export function hentikanKiriman(id: string): void {
  ubah(id, { berhenti: true });
}

export function harusBerhenti(id: string): boolean {
  return daftar.find((k) => k.id === id)?.berhenti ?? false;
}

export function akhiriKiriman(id: string, teks: string, gagal: string[]): void {
  ubah(id, { hasil: { teks, gagal } });
}

export function buangKiriman(id: string): void {
  umumkan(daftar.filter((k) => k.id !== id));
}
