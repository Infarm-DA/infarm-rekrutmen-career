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

/**
 * Nilai yang punya baris tapi TIDAK ditemukan pencari aplikasi (atau ditemukan
 * di baris lain). Diperiksa setiap bilangan bulat dari batas bawah sampai batas
 * atas tiap dimensi. `bolehBerlubang` hanya untuk DISC: sel kosongnya memang
 * tidak punya baris dan tidak boleh diisi.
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

export function normaBerkas(kode: KodeNorma): NormLookup {
  const spek = SPEK_NORMA[kode];
  return toLookup({ id: `berkas-${kode}`, code: spek.kodeTabel, name: `${spek.namaTabel} (berkas)`, version: 1, bands: bandNormaBerkas(kode) });
}
