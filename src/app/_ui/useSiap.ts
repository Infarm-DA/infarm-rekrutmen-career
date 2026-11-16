'use client';

import { useEffect, useState } from 'react';

/**
 * `false` selama halaman digambar server dan dihidrasi, `true` setelah
 * JavaScript halaman benar-benar hidup (16 November 2026, uji klik di HP lambat).
 *
 * Di HP lambat tombol sudah terlihat beberapa detik sebelum penangan kliknya
 * terpasang. Klik di jeda itu diam, atau lebih buruk: formulir terkirim dengan
 * cara bawaan peramban (GET, isian masuk ke alamat). Tombol yang memakai ini
 * tampak belum aktif dengan tulisan "Memuat…" sampai siap — bukan diam.
 *
 * Satu sumber untuk semua pemakai, supaya aturannya tidak ditulis ulang.
 */
export function useSiap(): boolean {
  const [siap, setSiap] = useState(false);
  useEffect(() => setSiap(true), []);
  return siap;
}
