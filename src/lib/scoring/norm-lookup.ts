import type { NormLookup } from './types';

/**
 * Pencari baris norma — MURNI, tanpa database (22 Oktober 2026).
 *
 * Dipisah dari `norms.ts` supaya `verify:*` dan `cek:norma` memakai pencari
 * yang SAMA dengan aplikasi. Sebelumnya tiap penguji punya pencarinya sendiri,
 * dan selisihnya tidak tertangkap apa pun: `resolveCategory()` aplikasi
 * menolak baris tanpa kategori, sedangkan pencari `verify:papi` menerimanya —
 * jadi tafsir PAPI kosong untuk semua orang sejak 11 Agustus 2026 sementara
 * pengujinya terus lolos.
 *
 * Pencocokan band: yang paling spesifik menang. Band dengan dimensi DAN
 * scoreSet terisi mengalahkan band yang salah satunya null, yang lagi-lagi
 * mengalahkan band yang keduanya null (norma tunggal untuk semua dimensi).
 */

export type BandLookup = {
  id: string;
  bandType: 'SCALE_CONVERSION' | 'CATEGORY';
  basis: 'RAW' | 'NORMED';
  dimension: string | null;
  scoreSet: string | null;
  rawMin: number;
  rawMax: number;
  category: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  label: string | null;
  description: string | null;
  normedScore: number | null;
  percentile: number | null;
};

export function toLookup(table: {
  id: string;
  code: string;
  name: string;
  version: number;
  bands: BandLookup[];
}): NormLookup {
  function match(
    bandType: BandLookup['bandType'],
    basis: BandLookup['basis'] | null,
    dimension: string,
    scoreSet: string,
    value: number,
  ): BandLookup | null {
    const candidates = table.bands.filter(
      (b) =>
        b.bandType === bandType &&
        (basis === null || b.basis === basis) &&
        value >= b.rawMin &&
        value <= b.rawMax &&
        (b.dimension === null || b.dimension === dimension) &&
        (b.scoreSet === null || b.scoreSet === scoreSet),
    );
    if (candidates.length === 0) return null;
    return candidates.reduce((a, b) => (specificity(b) > specificity(a) ? b : a));
  }

  return {
    normTableId: table.id,
    code: table.code,
    name: table.name,
    version: table.version,

    resolveScale(dimension, scoreSet, rawScore) {
      const band = match('SCALE_CONVERSION', 'RAW', dimension, scoreSet, rawScore);
      if (!band) return null;
      return {
        id: band.id,
        normedScore: band.normedScore,
        percentile: band.percentile,
        label: band.label,
      };
    },

    resolveCategory(dimension, scoreSet, value, basis) {
      const band = match('CATEGORY', basis, dimension, scoreSet, value);
      // Baris tanpa kategori TETAP dikembalikan — sesuai kontrak di types.ts:
      // `category: null` berarti rentang beserta penjelasannya tanpa tingkatan,
      // bentuk yang dipakai PAPI sejak 11 Agustus 2026. Dulu di sini tertulis
      // `!band.category` juga, sisa setup DISC, dan itu membuang seluruh
      // tafsir PAPI tanpa satu pun error.
      if (!band) return null;
      return {
        id: band.id,
        category: band.category,
        label: band.label,
        description: band.description,
      };
    },
  };
}

function specificity(band: { dimension: string | null; scoreSet: string | null }) {
  return (band.dimension ? 2 : 0) + (band.scoreSet ? 1 : 0);
}
