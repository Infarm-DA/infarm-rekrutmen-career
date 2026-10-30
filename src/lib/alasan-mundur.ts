/**
 * Alasan "Mengundurkan diri" (keputusan HRD 9h, jawaban 7, 30 Oktober 2026).
 *
 * Daftarnya BERKAS DATA — `prisma/data/alasan-mundur.json` — supaya HRD bisa
 * mengganti daftar sementara ini tanpa menyentuh kode (berlaku sesudah deploy).
 * Terpisah dari alasan Tidak lolos (`alasan-tidak-lolos.ts`): yang satu
 * keputusan kita, yang lain keputusan kandidat.
 *
 * Kodenya disimpan di `applications.alasan_mundur` (TEKS, bukan enum — daftar
 * sementara tidak boleh menuntut migrasi tiap berubah). Label + catatan
 * tambahan ditulis juga ke `keluar_alasan`, kolom yang sudah dibaca layar;
 * teks bebas lama di sana tetap ditampilkan apa adanya.
 *
 * MURNI: dipakai layar DAN server, diuji `npm run cek:masuk`.
 */
import data from '../../prisma/data/alasan-mundur.json';

export type AlasanMundur = { kode: string; label: string; catatanWajib: boolean };

export const DAFTAR_ALASAN_MUNDUR: readonly AlasanMundur[] = data.alasan;

export function alasanMundur(kode: string | null | undefined): AlasanMundur | null {
  return DAFTAR_ALASAN_MUNDUR.find((a) => a.kode === kode) ?? null;
}

/** Null = sah. Kode wajib dari daftar; catatan wajib untuk alasan bertanda `catatanWajib` ("Lainnya"). */
export function periksaAlasanMundur(kode: string | null | undefined, catatan: string | null | undefined): string | null {
  const a = alasanMundur(kode);
  if (!a) return 'Alasan mengundurkan diri wajib dipilih.';
  if (a.catatanWajib && !catatan?.trim()) return `Catatan wajib diisi untuk alasan "${a.label}".`;
  return null;
}

/** Teks untuk `keluar_alasan`: label + catatan tambahan (bentuk yang sama dengan Tidak lolos). */
export function teksAlasanMundur(kode: string, catatan?: string | null): string {
  const c = catatan?.trim();
  const label = alasanMundur(kode)?.label ?? kode;
  return label + (c ? ` — Catatan: ${c}` : '');
}
