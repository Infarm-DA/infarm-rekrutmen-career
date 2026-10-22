import type { BandLookup } from './scoring/norm-lookup';
import type { NormLookup } from './scoring/types';

/**
 * Nilai yang punya baris tapi TIDAK ditemukan pencari aplikasi (atau ditemukan
 * di baris lain). Diperiksa setiap bilangan bulat dari batas bawah sampai batas
 * atas tiap dimensi. `bolehBerlubang` hanya untuk DISC: sel kosongnya memang
 * tidak punya baris dan tidak boleh diisi.
 *
 * MURNI, dan SATU untuk tiga pemakai (22 Oktober 2026): `cek:norma` (berkas),
 * `periksa:norma` (database), dan panel Kelengkapan di Psikotes → Tes. Dulu
 * tinggal di `scripts/_norma-berkas.ts`, jadi layar tidak bisa memakainya —
 * dan tafsir PAPI yang tidak terbaca pencari sejak 11 Agustus 2026 tidak
 * terlihat di layar mana pun.
 */
export function nilaiTakDitemukan(
  lookup: NormLookup,
  bands: Pick<BandLookup, 'id' | 'bandType' | 'dimension' | 'scoreSet' | 'rawMin' | 'rawMax'>[],
  bolehBerlubang: boolean,
): { diperiksa: number; salah: string[] } {
  const kelompok = new Map<string, typeof bands>();
  for (const b of bands) {
    const k = `${b.dimension}|${b.scoreSet}`;
    kelompok.set(k, [...(kelompok.get(k) ?? []), b]);
  }
  const salah: string[] = [];
  let diperiksa = 0;
  for (const [k, milik] of kelompok) {
    const [dimensi, set] = k.split('|');
    const lo = Math.min(...milik.map((b) => b.rawMin));
    const hi = Math.max(...milik.map((b) => b.rawMax));
    for (let v = lo; v <= hi; v++) {
      const pemilik = milik.find((b) => v >= b.rawMin && v <= b.rawMax);
      if (!pemilik) {
        if (!bolehBerlubang) salah.push(`${k}@${v} tanpa baris`);
        continue;
      }
      const hit =
        pemilik.bandType === 'CATEGORY'
          ? lookup.resolveCategory(dimensi, set, v, 'RAW')
          : lookup.resolveScale(dimensi, set, v);
      diperiksa++;
      if (hit?.id !== pemilik.id) salah.push(`${k}@${v}`);
    }
  }
  return { diperiksa, salah };
}
