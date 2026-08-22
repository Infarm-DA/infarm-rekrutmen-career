import { NormBandType, NormValueBasis, type ScoreCategory } from '@prisma/client';
import { prisma } from '../prisma';
import type { NormLookup } from './types';

/**
 * Memuat norma dari DATABASE — tidak ada angka norma yang hardcode di kode.
 *
 * Pencocokan band: yang paling spesifik menang. Band dengan dimensi DAN
 * scoreSet terisi mengalahkan band yang salah satunya null, yang lagi-lagi
 * mengalahkan band yang keduanya null (norma tunggal untuk semua dimensi).
 */
export async function loadActiveNorm(testDefinitionId: string): Promise<NormLookup | null> {
  const table = await prisma.normTable.findFirst({
    where: { testDefinitionId, isActive: true },
    orderBy: [{ version: 'desc' }],
    include: { bands: { orderBy: { sortOrder: 'asc' } } },
  });
  return table ? toLookup(table) : null;
}

/** Memuat norma tertentu — dipakai saat menampilkan/menghitung ulang hasil lama. */
export async function loadNormById(normTableId: string): Promise<NormLookup | null> {
  const table = await prisma.normTable.findUnique({
    where: { id: normTableId },
    include: { bands: { orderBy: { sortOrder: 'asc' } } },
  });
  return table ? toLookup(table) : null;
}

type Band = {
  id: string;
  bandType: NormBandType;
  basis: NormValueBasis;
  dimension: string | null;
  scoreSet: string | null;
  rawMin: number;
  rawMax: number;
  category: ScoreCategory | null;
  label: string | null;
  description: string | null;
  normedScore: number | null;
  percentile: number | null;
};

function toLookup(table: {
  id: string;
  code: string;
  name: string;
  version: number;
  bands: Band[];
}): NormLookup {
  function match(
    bandType: NormBandType,
    basis: NormValueBasis | null,
    dimension: string,
    scoreSet: string,
    value: number,
  ): Band | null {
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
      const band = match(
        NormBandType.SCALE_CONVERSION,
        NormValueBasis.RAW,
        dimension,
        scoreSet,
        rawScore,
      );
      if (!band) return null;
      return {
        id: band.id,
        normedScore: band.normedScore,
        percentile: band.percentile,
        label: band.label,
      };
    },

    resolveCategory(dimension, scoreSet, value, basis) {
      const band = match(
        NormBandType.CATEGORY,
        basis === 'RAW' ? NormValueBasis.RAW : NormValueBasis.NORMED,
        dimension,
        scoreSet,
        value,
      );
      if (!band || !band.category) return null;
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
