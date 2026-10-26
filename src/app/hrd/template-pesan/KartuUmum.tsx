import { Kartu } from '../_ui/Kartu';
import { Lencana } from '../_ui/Lencana';

/**
 * Kolom kiri template yang cuma punya SATU versi umum — undangan psikotes,
 * tidak lolos, dan email undangan interview (26 Oktober 2026). Satu komponen
 * supaya ketiga halaman itu tidak menggambar kotak "Umum · default" dengan
 * bunyi dan bentuk yang lama-lama berbeda.
 *
 * Tanpa `'use client'` dan tanpa impor server: dipakai halaman server DAN
 * pembungkus klien undangan interview.
 */
export function KartuUmum({
  judul,
  dipakai,
  keterangan,
}: {
  judul: string;
  dipakai: string;
  keterangan: string;
}) {
  return (
    <Kartu className="h-fit p-3">
      <p className="px-1 pb-2 text-label font-semibold uppercase tracking-label text-soil">{judul}</p>
      <div className="flex items-start justify-between gap-2 rounded-[10px] border border-brand-600 bg-brand-50 px-3 py-2.5 text-isi">
        <span>
          <strong className="block">Umum</strong>
          <span className="text-meta text-tinta-redup">{dipakai}</span>
        </span>
        <Lencana nada="hijau">default</Lencana>
      </div>
      <p className="mt-2 px-1 text-meta text-tinta-redup">{keterangan}</p>
    </Kartu>
  );
}
