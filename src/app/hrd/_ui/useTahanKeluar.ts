'use client';

import { useEffect } from 'react';

/**
 * Menahan orang meninggalkan halaman selagi pengiriman berurutan berjalan
 * (22 September 2026, permintaan HRD — dipindah ke sini 20 Oktober 2026 supaya
 * tindakan massal Progress rekrutmen dan jendela kirim memakai SATU aturan).
 *
 * Pengulangannya hidup di halaman itu. Pindah tab, muat ulang, atau menutup
 * halaman menghentikannya di tengah: yang sudah dikerjakan tetap beres, sisanya
 * tidak tersentuh — tanpa satu pun kabar.
 *
 * Dua lapis, karena dua jalannya berbeda: `beforeunload` untuk muat ulang &
 * menutup halaman, dan penyadap klik untuk tautan di dalam aplikasi (bilah tab
 * dan menu adalah navigasi Next.js, yang tidak memicu `beforeunload`).
 * Tautan yang membuka tab baru — CV, tombol "Buka WhatsApp" — dan unduhan
 * lampiran DIBIARKAN.
 */
export function useTahanKeluar(aktif: boolean, pesan: string) {
  useEffect(() => {
    if (!aktif) return;
    const sebelumKeluar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const saatKlik = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a') : null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      if (a.getAttribute('href')?.includes('/lampiran/')) return;
      if (!window.confirm(pesan)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', sebelumKeluar);
    document.addEventListener('click', saatKlik, true);
    return () => {
      window.removeEventListener('beforeunload', sebelumKeluar);
      document.removeEventListener('click', saatKlik, true);
    };
  }, [aktif, pesan]);
}
