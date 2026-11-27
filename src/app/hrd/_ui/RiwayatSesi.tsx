'use client';

import { useEffect, useState } from 'react';
import type { ButirRiwayat } from '@/lib/riwayat-sesi';

/**
 * Bagian Riwayat di Detail kandidat (9i butir 10). Tertutup secara bawaan; isinya
 * dibaca saat dibuka — kebanyakan pembacaan Detail kandidat tidak membutuhkannya.
 *
 * `polos` (mockup M-05, 27 Nov 2026): tanpa lipatan sendiri — dipasang di dalam
 * lipatan "Riwayat & lainnya" yang baru menggambarnya saat dibuka — dan dimuat
 * langsung, sebagai garis waktu terbaru di atas.
 */
export function RiwayatSesi({ sesiId, polos = false }: { sesiId: string; polos?: boolean }) {
  const [isi, setIsi] = useState<ButirRiwayat[] | null>(null);
  const [galat, setGalat] = useState(false);
  const [memuat, setMemuat] = useState(false);

  async function muat() {
    if (isi || memuat) return;
    setMemuat(true);
    setGalat(false);
    const res = await fetch(`/api/hrd/sessions/${sesiId}/riwayat`).catch(() => null);
    const out = res ? ((await res.json().catch(() => ({}))) as { riwayat?: ButirRiwayat[] }) : {};
    setMemuat(false);
    if (!res?.ok || !out.riwayat) {
      setGalat(true);
      return;
    }
    setIsi(out.riwayat);
  }

  useEffect(() => {
    if (polos) void muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polos, sesiId]);

  if (polos) {
    const urut = isi ? [...isi].sort((a, b) => new Date(b.pada).getTime() - new Date(a.pada).getTime()) : null;
    return (
      <div className="text-isi">
        {memuat && <p className="m-0 text-meta text-jendela-abu">Memuat riwayat…</p>}
        {galat && (
          <p className="m-0 text-meta text-rose-700">
            Riwayat gagal dimuat.{' '}
            <button type="button" onClick={() => void muat()} className="underline">
              Coba lagi
            </button>
          </p>
        )}
        {urut && urut.length === 0 && <p className="m-0 text-meta text-jendela-abu">Belum ada tindakan yang tercatat.</p>}
        {urut && urut.length > 0 && (
          <ol className="m-0 max-h-80 list-none overflow-auto p-0">
            {urut.map((b, i) => (
              <li key={`${b.pada}-${i}`} className="relative pb-3 pl-6 last:pb-0">
                {i < urut.length - 1 && <span className="absolute left-[6px] top-4 h-full w-px bg-jendela-garis-isian" aria-hidden />}
                <span
                  className={`absolute left-0 top-1 h-3.5 w-3.5 rounded-full border-2 ${i === 0 ? 'border-jendela-hijau bg-jendela-hijau' : 'border-jendela-radio bg-white'}`}
                  aria-hidden
                />
                <p className="m-0 text-meta text-jendela-abu">
                  {new Date(b.pada).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
                <p className="m-0 whitespace-pre-wrap text-jendela-teks">{b.teks}</p>
                <p className="m-0 text-meta text-jendela-abu">oleh {b.oleh}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  }

  return (
    <details
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open) void muat();
      }}
      className="rounded-xl border border-zinc-200 bg-white p-3"
    >
      <summary className="cursor-pointer text-meta font-medium text-tinta-redup">
        Riwayat
      </summary>
      <div className="mt-2 text-isi">
        {memuat && <p className="m-0 text-meta text-tinta-redup">Memuat riwayat…</p>}
        {galat && (
          <p className="m-0 text-meta text-rose-700">
            Riwayat gagal dimuat.{' '}
            <button type="button" onClick={() => void muat()} className="underline">
              Coba lagi
            </button>
          </p>
        )}
        {isi && isi.length === 0 && <p className="m-0 text-meta text-tinta-redup">Belum ada tindakan yang tercatat.</p>}
        {isi && isi.length > 0 && (
          <ol className="m-0 max-h-72 list-none space-y-2 overflow-auto p-0">
            {isi.map((b, i) => (
              <li key={`${b.pada}-${i}`} className="border-l-2 border-zinc-200 pl-2">
                <p className="m-0 text-meta text-tinta-redup">
                  {new Date(b.pada).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}{' '}
                  WIB · {b.oleh}
                </p>
                <p className="m-0 whitespace-pre-wrap text-tinta">{b.teks}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </details>
  );
}
