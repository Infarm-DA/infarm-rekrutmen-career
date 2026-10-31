'use client';

import { useState } from 'react';
import type { ButirRiwayat } from '@/lib/riwayat-sesi';

/**
 * Bagian Riwayat di Detail kandidat (9i butir 10). Tertutup secara bawaan; isinya
 * dibaca saat dibuka — kebanyakan pembacaan Detail kandidat tidak membutuhkannya.
 */
export function RiwayatSesi({ sesiId }: { sesiId: string }) {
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

  return (
    <details
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open) void muat();
      }}
      className="rounded-xl border border-zinc-200 bg-white p-3"
    >
      <summary className="cursor-pointer text-label font-semibold uppercase tracking-label text-soil">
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
