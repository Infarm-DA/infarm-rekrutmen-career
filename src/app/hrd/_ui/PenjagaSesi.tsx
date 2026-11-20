'use client';

import { useEffect, useState } from 'react';

/**
 * H6 (20 November 2026, temuan uji manual): sesi login yang habis saat HRD
 * menekan tombol dulu muncul sebagai pesan galat biasa di jendela yang sedang
 * terbuka — atau tidak muncul sama sekali — dan HRD harus menebak bahwa ia
 * perlu masuk lagi, lalu mencari halamannya kembali.
 *
 * Komponen ini memasang satu penyadap pada `fetch` untuk SELURUH halaman HRD:
 * jawaban 401 dari `/api/hrd/**` (middleware menjawab `SESI_HABIS`, guard
 * menjawab 401 untuk akun nonaktif) memunculkan satu bilah "Sesi Anda habis,
 * silakan masuk lagi" dengan tautan login yang membawa alamat halaman ini —
 * sesudah masuk, HRD kembali ke halaman yang sama (`FormMasuk`).
 *
 * Permintaannya sendiri tidak diubah: pemanggilnya tetap menerima 401 dan
 * menampilkan pesannya seperti biasa. Bilah ini hanya jalan keluarnya.
 */
export default function PenjagaSesi() {
  const [habis, setHabis] = useState(false);

  useEffect(() => {
    const asli = window.fetch;
    const dipasang: typeof window.fetch = async (input, init) => {
      const res = await asli(input, init);
      try {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const jalur = new URL(url, window.location.origin);
        if (res.status === 401 && jalur.origin === window.location.origin && jalur.pathname.startsWith('/api/hrd')) {
          setHabis(true);
        }
      } catch {
        // Alamat yang tidak terbaca bukan urusan penjaga ini.
      }
      return res;
    };
    window.fetch = dipasang;
    return () => {
      if (window.fetch === dipasang) window.fetch = asli;
    };
  }, []);

  if (!habis) return null;
  const kembali = typeof window === 'undefined' ? '/hrd' : window.location.pathname + window.location.search;
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-[60] bg-amber-100 px-4 py-3 text-center text-dasar text-amber-900 shadow print:hidden">
      Sesi Anda habis, silakan masuk lagi.{' '}
      <a href={`/hrd/login?callbackUrl=${encodeURIComponent(kembali)}`} className="font-semibold underline">
        Masuk lagi
      </a>{' '}
      — sesudahnya Anda kembali ke halaman ini.
    </div>
  );
}
