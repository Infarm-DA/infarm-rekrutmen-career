'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KELAS_ISIAN_JENDELA } from '../_ui/PolaJendela';
import { IconCari } from '../_ui/Icons';
import { Lencana } from '../_ui/Lencana';

/** Satu butir lowongan, sudah disusun server — isinya tidak berubah dari daftar lama. */
export type ButirLowonganTemplate = {
  id: string;
  nama: string;
  /** Kalimat keadaan versi ("3 versi aktif", "belum ada template, …"). */
  keadaan: string;
  /** Kalimat keadaan ditulis jingga (belum bisa dikirimi prescreening). */
  kurang: boolean;
  /** Lowongan ditutup: kalimat kandidat Lolos CV + lencana "ditutup". */
  ditutup: string | null;
};

/**
 * Daftar lowongan Template pesan → Prescreening (mockup H-10, 28 November 2026).
 *
 * Dulu ±110 butir tanpa batas tinggi: halamannya 10.000 px dan pratinjau
 * penyunting terdorong jauh ke bawah. Sekarang tingginya dibatasi (bergulir
 * sendiri) dan ada kotak "Cari lowongan". Pilihan tetap tinggal di alamat
 * (`?lowongan=`); butir terpilih digulir ke pandangan saat halaman dibuka,
 * supaya pilihan di ujung daftar tetap terlihat sesudah muat ulang.
 */
export default function DaftarLowonganTemplate({
  butir,
  terpilihId,
}: {
  butir: ButirLowonganTemplate[];
  terpilihId: string | null;
}) {
  const [cari, setCari] = useState('');
  const wadah = useRef<HTMLUListElement>(null);

  const tersaring = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return k ? butir.filter((b) => b.nama.toLowerCase().includes(k)) : butir;
  }, [butir, cari]);

  useEffect(() => {
    const el = wadah.current?.querySelector<HTMLElement>('[aria-current="true"]');
    // Gulir di dalam daftar saja — scrollIntoView ikut menggulir halaman.
    if (el && wadah.current) wadah.current.scrollTop = el.offsetTop - wadah.current.offsetTop - 8;
  }, [terpilihId]);

  return (
    <>
      <div className="relative my-2">
        <IconCari className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-jendela-samar" />
        <input
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          placeholder="Cari lowongan"
          aria-label="Cari lowongan"
          className={`${KELAS_ISIAN_JENDELA} w-full pl-9 !text-isi`}
        />
      </div>
      <ul ref={wadah} className="m-0 flex max-h-[520px] list-none flex-col overflow-y-auto border-b border-jendela-garis-bagian p-0">
        {tersaring.length === 0 && <li className="px-2.5 py-2 text-meta text-jendela-abu">Tidak ada lowongan yang cocok.</li>}
        {tersaring.map((b) => {
          const aktif = b.id === terpilihId;
          return (
            <li key={b.id}>
              <Link
                href={`/hrd/template-pesan?tab=prescreening&lowongan=${b.id}`}
                aria-current={aktif ? 'true' : undefined}
                className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-[9px] text-jendela-teks no-underline hover:text-jendela-teks ${
                  aktif ? 'border-jendela-hijau bg-jendela-kartu-aktif' : 'border-transparent hover:bg-jendela-panel'
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-isi font-semibold">{b.nama}</span>
                  <span className={`block text-meta ${b.kurang ? 'text-jendela-kurang' : 'text-jendela-abu'}`}>{b.keadaan}</span>
                  {b.ditutup && <span className="block text-meta text-jendela-abu">{b.ditutup}</span>}
                </span>
                {b.ditutup && <Lencana nada="netral">ditutup</Lencana>}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
