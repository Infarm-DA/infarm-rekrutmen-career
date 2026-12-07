'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const JARAK = 4;
const TEPI = 8;
/** Lebar paling besar kotaknya (px) — sama dengan `max-w` di bawah. */
const LEBAR = 280;

/**
 * Kapsul abu "+N" (7 Desember 2026): kapsul yang tidak muat. Kursor di atasnya = kotak
 * berisi kapsul tersembunyi, selama kursornya di sana; diklik = kotak yang sama tinggal
 * terbuka sampai klik di luar, Esc, atau tabel digulir.
 *
 * Digambar lewat portal ke `body`: sel Pelamar ber-`overflow-hidden` dan kontainer
 * tabelnya memotong apa pun yang keluar — termasuk `position: fixed`.
 */
export function KapsulLebih({ jumlah, sebut, kelas, children }: { jumlah: number; sebut: string; kelas: string; children: React.ReactNode }) {
  const [buka, setBuka] = useState<null | 'sorot' | 'klik'>(null);
  const [letak, setLetak] = useState({ left: 0, top: 0 });
  const tombol = useRef<HTMLButtonElement>(null);
  const kotak = useRef<HTMLDivElement>(null);

  const tampilkan = (cara: 'sorot' | 'klik') => {
    const r = tombol.current?.getBoundingClientRect();
    if (!r) return;
    setLetak({ left: Math.max(TEPI, Math.min(r.left, window.innerWidth - LEBAR - TEPI)), top: r.bottom + JARAK });
    setBuka(cara);
  };

  // Baris paling bawah: kalau kotaknya melewati tepi layar, pindah ke ATAS tombolnya.
  useEffect(() => {
    const k = kotak.current?.getBoundingClientRect();
    const t = tombol.current?.getBoundingClientRect();
    if (buka && k && t && k.bottom > window.innerHeight - TEPI) setLetak((l) => ({ ...l, top: t.top - k.height - JARAK }));
  }, [buka]);

  useEffect(() => {
    if (!buka) return;
    const tutup = () => setBuka(null);
    const diLuar = (e: PointerEvent) => {
      const n = e.target as Node;
      if (!tombol.current?.contains(n) && !kotak.current?.contains(n)) tutup();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && tutup();
    document.addEventListener('pointerdown', diLuar);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', tutup, true);
    window.addEventListener('resize', tutup);
    return () => {
      document.removeEventListener('pointerdown', diLuar);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', tutup, true);
      window.removeEventListener('resize', tutup);
    };
  }, [buka]);

  return (
    <>
      <button
        ref={tombol}
        type="button"
        data-kapsul-lebih
        aria-label={`${jumlah} penanda lain: ${sebut}`}
        aria-expanded={buka === 'klik'}
        onMouseEnter={() => buka !== 'klik' && tampilkan('sorot')}
        onMouseLeave={() => setBuka((b) => (b === 'sorot' ? null : b))}
        onClick={(e) => {
          // Hanya membuka kotaknya — tidak pernah baris atau centangnya.
          e.stopPropagation();
          if (buka === 'klik') setBuka(null);
          else tampilkan('klik');
        }}
        className={`${kelas} bg-zinc-100 text-zinc-600 hover:bg-zinc-200`}
      >
        +{jumlah}
      </button>
      {buka &&
        createPortal(
          <div
            ref={kotak}
            data-kotak-kapsul
            style={letak}
            // Isi yang ditekan (mis. "Pernah melamar" → Detail kandidat) sekaligus menutup kotaknya.
            onClick={(e) => {
              e.stopPropagation();
              if ((e.target as HTMLElement).closest('button')) setBuka(null);
            }}
            className={`fixed z-40 flex w-max max-w-[280px] flex-col items-start gap-1.5 rounded-lg border border-zinc-200 bg-white p-2 shadow-lg ${buka === 'sorot' ? 'pointer-events-none' : ''}`}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}
