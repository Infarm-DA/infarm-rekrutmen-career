/**
 * `cache()` React yang aman dipakai di mana saja (optimasi kecepatan #1, 30 November 2026).
 *
 * Di server component Next ia menyimpan SATU hasil per permintaan (layout & halaman
 * berbagi). Di route handler dan skrip Node ia hanya meneruskan panggilan: React tidak
 * punya penyimpan per permintaan di sana, dan paket npm `react` 18.3.1 bahkan tidak
 * mengekspor `cache` (yang punya hanya React bawaan Next). Lihat `baca-sekali.ts`.
 *
 * Hanya untuk fungsi yang argumennya nilai sederhana (string, angka) atau tanpa argumen —
 * argumen objek dicocokkan menurut identitas.
 */
import * as React from 'react';

type Fungsi = (...a: never[]) => unknown;
const cacheReact = (React as unknown as { cache?: <F extends Fungsi>(f: F) => F }).cache;

export function sekaliPerPermintaan<F extends Fungsi>(f: F): F {
  return typeof cacheReact === 'function' ? cacheReact(f) : f;
}
