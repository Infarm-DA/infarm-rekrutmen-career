'use client';

import { useState } from 'react';
import type { JenisFormPilihan } from '@/lib/screening';
import { ChipSaring } from '../_ui/Chip';
import FormManager, { type KeluargaForm } from './FormManager';
import NaskahManager, { type KeluargaNaskah } from './NaskahManager';

type Pustaka = 'PRESCREENING' | 'UJIAN' | 'FORM' | 'NASKAH';

/**
 * Pustaka dokumen lowongan, SATU TINGKAT (Tahap H2, 23 Oktober 2026, mockup
 * `PL-Dokumen`): Prescreening · Tes teknis · Formulir data diri, plus chip
 * redup "SoW lewat aplikasi · tidak dipakai".
 *
 * Menggantikan bilah tab bersarang lima butir. Dua yang hilang dari sana:
 *
 *  - **Pemetaan lowongan DIBUANG.** Seluruh isinya — mode prescreening, SoW,
 *    paket psikotes, tes teknis, formulir data diri — pindah ke halaman Rincian
 *    lowongan, tempat satu lowongan diatur utuh. Pemetaan di dua tempat pasti
 *    berselisih suatu hari.
 *  - **SoW pustaka disembunyikan, TIDAK dihapus.** Mode WhatsApp memakai tautan
 *    Google Docs di Rincian lowongan; pustaka ini tinggal untuk lowongan mode
 *    aplikasi, yang kandidatnya menekan Setuju/Tidak di halaman `/s/`.
 *
 * Pilihannya STATE, bukan alamat — alasan lamanya tetap: berpindah tidak boleh
 * memuat ulang halaman dan membuang draf yang sedang diketik.
 */
export default function PustakaScreening({
  naskah,
  form,
  ujian,
  prescreening,
  jenis,
  isianBaku,
}: {
  naskah: KeluargaNaskah[];
  form: KeluargaForm[];
  ujian: KeluargaForm[];
  prescreening: KeluargaForm[];
  jenis: JenisFormPilihan[];
  isianBaku: { label: string; keterangan: string }[];
}) {
  const [pustaka, setPustaka] = useState<Pustaka>('PRESCREENING');

  const chip: { kunci: Pustaka; teks: string; jumlah: number }[] = [
    { kunci: 'PRESCREENING', teks: 'Prescreening', jumlah: prescreening.length },
    { kunci: 'UJIAN', teks: 'Tes teknis', jumlah: ujian.length },
    { kunci: 'FORM', teks: 'Formulir data diri', jumlah: form.length },
  ];

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Jenis dokumen">
        {chip.map((c) => (
          <ChipSaring key={c.kunci} aktif={pustaka === c.kunci} onClick={() => setPustaka(c.kunci)}>
            {c.teks} <span className="tabular-nums text-tinta-redup">{c.jumlah}</span>
          </ChipSaring>
        ))}
        <span className="mx-1 h-4 w-px bg-zinc-200" aria-hidden />
        <button
          type="button"
          onClick={() => setPustaka('NASKAH')}
          aria-pressed={pustaka === 'NASKAH'}
          className={`rounded-full px-2.5 py-1 text-meta transition ${
            pustaka === 'NASKAH'
              ? 'bg-zinc-100 font-semibold text-zinc-700'
              : 'text-tinta-redup hover:text-zinc-700'
          }`}
        >
          SoW lewat aplikasi · tidak dipakai
        </button>
      </div>

      {pustaka === 'NASKAH' && (
        <p className="mt-3 max-w-baca text-meta leading-relaxed text-tinta-redup">
          Pustaka SoW hanya dipakai lowongan yang prescreening-nya <strong>lewat aplikasi</strong>:
          kandidat membacanya di akhir tautan lalu menekan setuju atau tidak. Lowongan lewat WhatsApp
          memakai <strong>tautan Google Docs</strong> di Rincian lowongan.
        </p>
      )}

      {pustaka === 'NASKAH' && <NaskahManager keluarga={naskah} isianBaku={isianBaku} />}
      {pustaka === 'PRESCREENING' && (
        <FormManager keluarga={prescreening} jenis={jenis} peran="PRESCREENING" />
      )}
      {pustaka === 'FORM' && <FormManager keluarga={form} jenis={jenis} />}
      {pustaka === 'UJIAN' && <FormManager keluarga={ujian} jenis={jenis} peran="UJIAN" />}
    </div>
  );
}
