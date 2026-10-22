import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pecahCsv } from '../src/lib/norma';

/**
 * Lembar tafsir PAPI dari HRD, apa adanya (22 Oktober 2026).
 *
 * `prisma/data/papi-lembar-hrd.csv` adalah salinan MENTAH "Norma PAPI.xlsx"
 * (rentang + Value 1–4, termasuk tanda "√"), disalin lewat program. Aplikasi
 * tidak membacanya; `cek:norma` memakainya untuk memastikan
 * `papi-norms.csv` memuat SETIAP butir lembar, tidak lebih dan tidak kurang.
 *
 * Kenapa perlu: berkas norma 20 Oktober 2026 hanya menyalin Value 1. Tujuh
 * puluh dua butir Value 2–4 tidak pernah sampai ke layar, dan tidak satu
 * pemeriksa pun bisa tahu — yang dibandingkan cuma berkas norma dengan
 * dirinya sendiri.
 */

export const BERKAS_LEMBAR_PAPI = 'prisma/data/papi-lembar-hrd.csv';

/**
 * Koreksi yang dikonfirmasi HRD, satu per butir, berlaku di atas isi lembar.
 * Selain yang tertulis di sini, teks butir = sel lembar yang dirapikan.
 */
export const KOREKSI_LEMBAR_PAPI: { rentang: string; butir: number; dari: string; jadi: string; sebab: string }[] = [
  {
    rentang: 'I=8-9',
    butir: 3,
    dari: 'daripada akuras',
    jadi: 'daripada akurasi',
    sebab: 'salah ketik "akuras", dikonfirmasi HRD 22 Oktober 2026',
  },
];

export type RentangLembar = {
  /** Tulisan rentang di lembar, mis. "A=0-4", "F=7". */
  rentang: string;
  faktor: string;
  min: number;
  max: number;
  /** Isi sel Value 1–4 apa adanya (yang kosong tetap ada sebagai ''). */
  sel: string[];
  /** Butir siap tampil: sel terisi, "√" dibuang, spasi dirapikan, koreksi diterapkan. */
  butir: string[];
};

/** Satu sel lembar → teks butir, atau null kalau sel itu bukan butir. */
export function rapikanSel(sel: string): string | null {
  const t = sel.replace(/^\s*√\s*/, '').replace(/\s+/g, ' ').trim();
  if (t === '' || t === '-') return null;
  return t;
}

export function bacaLembarPapi(teks = readFileSync(resolve(BERKAS_LEMBAR_PAPI), 'utf8')): RentangLembar[] {
  const out: RentangLembar[] = [];
  let kepala = false;
  for (const baris of teks.replace(/^﻿/, '').split(/\r?\n/)) {
    if (baris.trim() === '' || baris.startsWith('#')) continue;
    if (!kepala) {
      kepala = true;
      continue;
    }
    // pecahCsv meng-trim tiap kolom; spasi di tepi sel memang tidak bermakna.
    const [rentang, ...sel] = pecahCsv(baris);
    const m = /^([A-Z])=(\d+)(?:-(\d+))?$/.exec(rentang);
    if (!m) throw new Error(`Lembar PAPI: rentang "${rentang}" tidak terbaca.`);
    const butir = sel.map(rapikanSel).filter((b): b is string => b !== null);
    for (const k of KOREKSI_LEMBAR_PAPI.filter((x) => x.rentang === rentang)) {
      const i = k.butir - 1;
      if (!butir[i]?.includes(k.dari)) throw new Error(`Koreksi ${rentang} butir ${k.butir}: "${k.dari}" tidak ditemukan.`);
      butir[i] = butir[i].replace(k.dari, k.jadi);
    }
    out.push({ rentang, faktor: m[1], min: Number(m[2]), max: Number(m[3] ?? m[2]), sel, butir });
  }
  return out;
}

/** Pemisah butir di kolom deskripsi `papi-norms.csv` — dibaca `splitBullets()` engine. */
export const PEMISAH_BUTIR = ' | ';
