'use client';

/**
 * "Riwayat lamaran kandidat ini" (mockup R-02, 27 November 2026) — satu bagian di Detail
 * kandidat, di atas Kontak. Satu paragraf rata kanan-kiri per lamaran SEBELUMNYA (bukan
 * GANDA), terbaru dulu; kalimatnya disusun `kalimatRiwayatLamaran()` (murni, `cek:tahap`).
 * Hanya untuk HRD — kandidat tidak diberi tahu apa pun.
 */

import Link from 'next/link';
import { Fragment } from 'react';
import { kalimatRiwayatLamaran, type LamaranLain } from '@/lib/lamaran-ganda';

const tglPendek = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

export function RiwayatLamaranKandidat({
  nama,
  sebelumnya,
  alamat,
  lihatHasil,
  tutup,
}: {
  /** Nama depan kandidat (atau email kalau tanpa nama). */
  nama: string;
  sebelumnya: LamaranLain[];
  alamat: (id: string) => string;
  lihatHasil: (l: LamaranLain) => void;
  tutup: () => void;
}) {
  if (sebelumnya.length === 0) return null;
  return (
    <section className="rounded-xl border border-soil-200 bg-soil-25 px-5 py-[18px]">
      <div className="mb-3 flex items-center gap-2.5">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="text-soil-600">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <h3 className="m-0 font-judul text-[16px] font-bold text-zinc-900">Riwayat lamaran kandidat ini</h3>
        <span className="ml-auto text-[12.5px] font-semibold text-soil-600">{sebelumnya.length} lamaran sebelumnya</span>
      </div>
      {sebelumnya.map((l, i) => (
        <Fragment key={l.id}>
          {i > 0 && <div className="mb-3.5 h-px bg-soil-200" />}
          <p className="m-0 hyphens-auto text-justify text-[14px] leading-[1.65] text-zinc-800" lang="id">
            {kalimatRiwayatLamaran(nama, l, i === 0).map((p, j) => (p.tebal ? <b key={j}>{p.teks}</b> : <Fragment key={j}>{p.teks}</Fragment>))}
          </p>
          <div className={`mt-2 flex flex-wrap gap-4 text-[13.5px] font-semibold ${i < sebelumnya.length - 1 ? 'mb-4' : ''}`}>
            {l.psikotes && l.psikotes.selesai > 0 && (
              <button type="button" onClick={() => lihatHasil(l)} className="text-brand-600 hover:text-brand-700">
                Lihat hasil psikotes{l.psikotes.pada ? ` ${tglPendek(l.psikotes.pada)}` : ''}
              </button>
            )}
            <Link href={alamat(l.id)} onClick={tutup} className="text-brand-600 hover:text-brand-700">
              Buka lamaran lama
            </Link>
          </div>
        </Fragment>
      ))}
    </section>
  );
}
