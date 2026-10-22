import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SPEK_NORMA, bacaBerkasNorma, keBand, periksaNorma, type IsiNorma, type KodeNorma } from '../src/lib/norma';
import { toLookup, type BandLookup } from '../src/lib/scoring/norm-lookup';
import type { NormLookup } from '../src/lib/scoring/types';

/**
 * Norma dari berkas di prisma/data/, lewat jalur yang SAMA dengan aplikasi
 * (22 Oktober 2026): pembaca & pemeriksa importer (`bacaBerkasNorma`,
 * `periksaNorma`), penyusun baris database (`keBand`), lalu pencari aplikasi
 * (`toLookup`). Dipakai `verify:*` dan `cek:norma`, TANPA database.
 *
 * Dulu tiap penguji punya pencari tiruannya sendiri; yang PAPI menerima baris
 * tanpa kategori sementara aplikasi menolaknya, dan selisih itu membuat tafsir
 * PAPI kosong di produksi sementara `verify:papi` terus lolos.
 */
export function isiNormaBerkas(kode: KodeNorma): IsiNorma {
  const teks: Record<string, string> = {};
  for (const b of SPEK_NORMA[kode].berkas) teks[b.id] = readFileSync(resolve(b.path), 'utf8');
  const h = bacaBerkasNorma(kode, teks);
  if (!h.isi) throw new Error(`Norma ${kode} tidak terbaca: ${h.masalah.join('; ')}`);
  const p = periksaNorma(kode, h.isi);
  if (p.masalah.length > 0) throw new Error(`Norma ${kode} ditolak pemeriksa: ${p.masalah.join('; ')}`);
  return h.isi;
}

export function bandNormaBerkas(kode: KodeNorma): BandLookup[] {
  return keBand(kode, isiNormaBerkas(kode)).map((b) => ({
    ...b,
    id: `${b.dimension}|${b.scoreSet}|${b.rawMin}|${b.rawMax}`,
    percentile: null,
  }));
}

/** Pindah ke `src/lib/norma-cakupan.ts` (22 Okt 2026) supaya panel Kelengkapan memakai pemeriksa yang sama. */
export { nilaiTakDitemukan } from '../src/lib/norma-cakupan';

export function normaBerkas(kode: KodeNorma): NormLookup {
  const spek = SPEK_NORMA[kode];
  return toLookup({ id: `berkas-${kode}`, code: spek.kodeTabel, name: `${spek.namaTabel} (berkas)`, version: 1, bands: bandNormaBerkas(kode) });
}
