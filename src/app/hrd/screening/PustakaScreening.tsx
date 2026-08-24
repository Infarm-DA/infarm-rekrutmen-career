'use client';

import { useState } from 'react';
import type { JenisFormPilihan } from '@/lib/screening';
import FormManager, { type KeluargaForm } from './FormManager';
import NaskahManager, { type KeluargaNaskah } from './NaskahManager';

/**
 * Dua pustaka di satu halaman: naskah perjanjian dan form pertanyaan.
 *
 * Satu halaman, bukan dua, karena keduanya selalu disiapkan berbarengan dan
 * dipilih berbarengan di halaman Lowongan. Dua halaman berarti dua tempat yang
 * harus diingat, dan yang terlupakan biasanya yang kedua.
 *
 * Sub-tabnya di sini — bukan di alamat halaman — supaya berpindah tab tidak
 * memuat ulang seluruh halaman dan membuang draf yang sedang diketik.
 */
export default function PustakaScreening({
  naskah,
  form,
  jenis,
  isianBaku,
}: {
  naskah: KeluargaNaskah[];
  form: KeluargaForm[];
  jenis: JenisFormPilihan[];
  isianBaku: { label: string; keterangan: string }[];
}) {
  const [tab, setTab] = useState<'NASKAH' | 'FORM'>('NASKAH');

  const tombol = (kunci: 'NASKAH' | 'FORM', teks: string, jumlah: number) => (
    <button
      key={kunci}
      onClick={() => setTab(kunci)}
      aria-current={tab === kunci ? 'page' : undefined}
      className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
        tab === kunci
          ? 'bg-brand-600 text-white shadow-sm'
          : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
      }`}
    >
      {teks}
      <span
        className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
          tab === kunci ? 'bg-white/20' : 'bg-slate-100 text-slate-500'
        }`}
      >
        {jumlah}
      </span>
    </button>
  );

  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-2">
        {tombol('NASKAH', 'Naskah ketentuan', naskah.length)}
        {tombol('FORM', 'Form', form.length)}
      </div>

      {tab === 'NASKAH' ? (
        <NaskahManager keluarga={naskah} isianBaku={isianBaku} />
      ) : (
        <FormManager keluarga={form} jenis={jenis} />
      )}
    </div>
  );
}
