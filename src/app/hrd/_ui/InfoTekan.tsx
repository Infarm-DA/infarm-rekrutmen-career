'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Tanda ⓘ yang memunculkan keterangan saat DITEKAN (pola halaman 23 November
 * 2026, aturan 5: paling banyak satu kalimat di kepala, sisanya ⓘ).
 *
 * Ditekan, bukan disentuh tetikus: tooltip tidak ada di layar sentuh, dan
 * keterangan di sini kadang wajib tetap terbaca (mis. "Terkirim ≠ sampai" di
 * Surat belum terkirim). Tombolnya selalu terlihat dan menyebut labelnya untuk
 * pembaca layar; Esc atau klik di luar menutupnya.
 */
export default function InfoTekan({ label, children }: { label: string; children: React.ReactNode }) {
  // Letak kotak dihitung dari tombolnya dan digambar `fixed`: di dalam tabel
  // ber-`overflow-x-auto` kotak `absolute` terpotong tepi tabelnya.
  const [buka, setBuka] = useState<{ x: number; y: number } | null>(null);
  const wadah = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!buka) return;
    const tutup = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !wadah.current?.contains(e.target as Node)) setBuka(null);
    };
    const gulir = () => setBuka(null);
    document.addEventListener('mousedown', tutup);
    document.addEventListener('keydown', tutup);
    window.addEventListener('scroll', gulir, true);
    return () => {
      document.removeEventListener('mousedown', tutup);
      document.removeEventListener('keydown', tutup);
      window.removeEventListener('scroll', gulir, true);
    };
  }, [buka]);

  return (
    <span ref={wadah} className="relative inline-block align-baseline">
      <button
        type="button"
        onClick={(e) => {
          if (buka) return setBuka(null);
          const r = e.currentTarget.getBoundingClientRect();
          // 26rem = 416px; jangan sampai melewati tepi kanan layar.
          setBuka({ x: Math.max(8, Math.min(r.left, window.innerWidth - 424)), y: r.bottom + 6 });
        }}
        aria-expanded={buka !== null}
        aria-label={label}
        title={label}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-[10px] font-bold leading-none text-jendela-abu hover:text-jendela-teks"
      >
        i
      </button>
      {buka && (
        <span
          role="note"
          style={{ left: buka.x, top: buka.y }}
          className="fixed z-50 block w-[26rem] whitespace-normal text-left font-normal normal-case tracking-normal max-w-[80vw] rounded-xl border border-jendela-garis-kartu bg-white px-6 py-5 text-isi leading-5 text-jendela-isi shadow-lg"
        >
          {children}
        </span>
      )}
    </span>
  );
}
