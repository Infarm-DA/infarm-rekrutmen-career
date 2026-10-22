import { prisma } from '../prisma';
import { toLookup } from './norm-lookup';
import type { NormLookup } from './types';

/**
 * Memuat norma dari DATABASE — tidak ada angka norma yang hardcode di kode.
 * Pencariannya di `norm-lookup.ts` (murni), supaya penguji tanpa database
 * memakai pencari yang sama persis.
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
