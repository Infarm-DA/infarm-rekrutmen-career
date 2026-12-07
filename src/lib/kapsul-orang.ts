/**
 * Kapsul di kolom Pelamar (7 Desember 2026, keputusan pemilik): paling banyak DUA yang
 * tampil, sisanya satu kapsul abu "+N". BLACKLIST selalu pertama, lalu Lamaran ganda /
 * Pernah melamar, lalu kapsul lain menurut urutan aslinya. Murni, `cek:daftar-hitam`.
 */
export const MAKS_KAPSUL = 2;

const PERINGKAT: Record<string, number> = { blacklist: 0, ganda: 1, pernah: 1 };
const LAIN = 2;

export function susunKapsul<T extends { kunci: string }>(semua: readonly T[]): { tampil: T[]; lebih: T[] } {
  // `sort` stabil: urutan di dalam satu kelompok tidak berubah.
  const urut = [...semua].sort((a, b) => (PERINGKAT[a.kunci] ?? LAIN) - (PERINGKAT[b.kunci] ?? LAIN));
  return { tampil: urut.slice(0, MAKS_KAPSUL), lebih: urut.slice(MAKS_KAPSUL) };
}
