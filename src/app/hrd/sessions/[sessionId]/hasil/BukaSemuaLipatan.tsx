'use client';

import { useEffect } from 'react';

/**
 * Halaman cetak gabungan (M3b): SEMUA lipatan terbuka — di layar sejak dimuat,
 * dan sekali lagi tepat sebelum dicetak. Peramban tidak mencetak isi
 * `<details>` yang tertutup; tanpa ini kalimat tafsir yang dilipat hilang dari
 * kertasnya. Pola yang sama dengan `PanelTab` di `/u`.
 */
export default function BukaSemuaLipatan() {
  useEffect(() => {
    const buka = () => document.querySelectorAll('details').forEach((d) => (d.open = true));
    buka();
    window.addEventListener('beforeprint', buka);
    return () => window.removeEventListener('beforeprint', buka);
  }, []);
  return null;
}
