'use client';

import { useEffect, useState } from 'react';
import { Tombol } from './Tombol';

/**
 * Gambar yang SAMA dibuka memenuhi layar, 100–300% lebar layar — bentuk yang
 * sama dengan "Perbesar gambar" di runner kandidat, ditulis terpisah supaya
 * runner tidak tersentuh.
 *
 * Dipakai Bank soal CFIT dan tampilan Jawaban hasil (M4) — satu komponen.
 * Sumber gambarnya selalu route HRD yang terlindungi, tidak pernah public/.
 */
export function GambarDiperbesar({ src, alt, onTutup }: { src: string; alt: string; onTutup: () => void }) {
  const [skala, setSkala] = useState(100);
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onTutup();
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [onTutup]);
  return (
    <div role="dialog" aria-modal="true" aria-label={alt} className="fixed inset-0 z-50 flex flex-col bg-zinc-900/90">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2">
        <div className="flex gap-1">
          {[100, 150, 200, 300].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setSkala(n)}
              aria-pressed={skala === n}
              className={`rounded px-2.5 py-1 text-meta font-semibold ${
                skala === n ? 'bg-brand-600 text-white' : 'bg-zinc-100 text-zinc-700'
              }`}
            >
              {n}%
            </button>
          ))}
        </div>
        <Tombol onClick={onTutup}>Tutup ✕</Tombol>
      </div>
      <div className="flex-1 overflow-auto p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} style={{ width: `${skala}%`, maxWidth: 'none' }} className="mx-auto block rounded bg-white" />
      </div>
    </div>
  );
}
