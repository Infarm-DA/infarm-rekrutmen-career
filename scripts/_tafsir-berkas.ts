import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SPEK_TAFSIR, bacaBerkasTafsir, periksaTafsir, type IsiTafsir, type KodeTafsir } from '../src/lib/tafsir';

/**
 * Tafsir dari berkas di prisma/data/, lewat pembaca & pemeriksa yang SAMA
 * dengan importer, route, dan layar (1 November 2026). Dipakai `verify:*` dan
 * `cek:tafsir`, TANPA database — pasangan `_norma-berkas.ts`.
 */
export function teksTafsirBerkas(kode: KodeTafsir): Record<string, string> {
  const teks: Record<string, string> = {};
  for (const b of SPEK_TAFSIR[kode].berkas) teks[b.id] = readFileSync(resolve(b.path), 'utf8');
  return teks;
}

export function isiTafsirBerkas(kode: KodeTafsir): IsiTafsir {
  const h = bacaBerkasTafsir(kode, teksTafsirBerkas(kode));
  if (!h.isi || h.masalah.length > 0) throw new Error(`Tafsir ${kode} tidak terbaca: ${h.masalah.join('; ')}`);
  const p = periksaTafsir(h.isi);
  if (p.masalah.length > 0) throw new Error(`Tafsir ${kode} ditolak pemeriksa: ${p.masalah.join('; ')}`);
  return h.isi;
}
