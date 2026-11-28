'use client';

import { useState } from 'react';

/**
 * Beberapa lipatan berjajar sebagai tombol "▸ …" dalam satu kartu (mockup
 * halaman 28 November 2026, bagian Riwayat Psikotes · Tes). Isi yang dibuka
 * tampil di bawah deretan tombol; lebih dari satu boleh terbuka sekaligus.
 */
export default function LipatTombol({ butir }: { butir: { judul: string; isi: React.ReactNode }[] }) {
  const [buka, setBuka] = useState<number[]>([]);
  return (
    <div>
      <div className="flex flex-wrap gap-1">
        {butir.map((b, i) => {
          const terbuka = buka.includes(i);
          return (
            <button
              key={i}
              type="button"
              aria-expanded={terbuka}
              onClick={() => setBuka((v) => (terbuka ? v.filter((x) => x !== i) : [...v, i]))}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-jendela-garis-isian bg-white px-2.5 py-[5px] text-isi font-semibold text-jendela-teks transition hover:bg-jendela-panel"
            >
              <span aria-hidden className="text-[9px]">{terbuka ? '▾' : '▸'}</span>
              {b.judul}
            </button>
          );
        })}
      </div>
      {butir.map((b, i) =>
        buka.includes(i) ? (
          <div key={i} className="mt-4 border-t border-jendela-garis-bagian pt-3 text-isi text-jendela-isi">
            <p className="m-0 mb-2 text-meta font-semibold text-jendela-abu">{b.judul}</p>
            {b.isi}
          </div>
        ) : null,
      )}
    </div>
  );
}
