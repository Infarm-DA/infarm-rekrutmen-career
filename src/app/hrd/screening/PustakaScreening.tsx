'use client';

import { useState } from 'react';
import type { JenisFormPilihan } from '@/lib/screening';
import { IconJawaban, IconLowongan, IconPerjanjian } from '../_ui/Icons';
import { BilahTab, type ButirTab } from '../_ui/Tab';
import FormManager, { type KeluargaForm } from './FormManager';
import NaskahManager, { type KeluargaNaskah } from './NaskahManager';
import PemetaanManager, {
  type BarisPemetaan,
  type PilihanDokumen,
  type PilihanTest,
} from './PemetaanManager';

type Tab = 'NASKAH' | 'FORM' | 'PEMETAAN';

/**
 * Dua pustaka + pemetaannya, di satu halaman.
 *
 * Satu halaman, bukan dua, karena keduanya selalu disiapkan berbarengan.
 * Sejak 26 Agustus 2026 tab ketiga menutup lingkarannya: naskah dan form yang
 * baru disusun langsung dipasangkan ke lowongannya di sini juga. Sebelumnya
 * pemasangan itu ada di halaman Lowongan, jadi satu pekerjaan yang utuh —
 * "siapkan dokumen untuk lowongan X" — terpotong jadi dua halaman, dan yang
 * sering terlupakan adalah bagian kedua.
 *
 * Sub-tabnya di sini — bukan di alamat halaman — supaya berpindah tab tidak
 * memuat ulang seluruh halaman dan membuang draf yang sedang diketik.
 */
export default function PustakaScreening({
  naskah,
  form,
  jenis,
  isianBaku,
  lowongan,
  pilihanNaskah,
  pilihanForm,
  pilihanTest,
}: {
  naskah: KeluargaNaskah[];
  form: KeluargaForm[];
  jenis: JenisFormPilihan[];
  isianBaku: { label: string; keterangan: string }[];
  lowongan: BarisPemetaan[];
  pilihanNaskah: PilihanDokumen[];
  pilihanForm: PilihanDokumen[];
  pilihanTest: PilihanTest[];
}) {
  const [tab, setTab] = useState<Tab>('NASKAH');

  // Lowongan yang masih dibuka tapi belum memilih naskah. Ditampilkan sebagai
  // angka pada tab karena tab yang isinya "ada yang perlu dikerjakan" tidak
  // terbaca dari judulnya — dan tautan screening lowongan itu akan ditolak.
  const belumLengkap = lowongan.filter((l) => l.aktif && l.naskahId === null).length;

  const butir: ButirTab<Tab>[] = [
    {
      kunci: 'NASKAH',
      teks: 'Naskah ketentuan',
      jumlah: naskah.length,
      ikon: <IconPerjanjian className="h-4 w-4" />,
    },
    {
      kunci: 'FORM',
      teks: 'Formulir screening',
      jumlah: form.length,
      ikon: <IconJawaban className="h-4 w-4" />,
    },
    {
      kunci: 'PEMETAAN',
      teks: 'Pemetaan lowongan',
      jumlah: lowongan.length,
      ikon: <IconLowongan className="h-4 w-4" />,
      perhatian: belumLengkap > 0,
    },
  ];

  return (
    <div className="mt-5">
      <BilahTab butir={butir} aktif={tab} onPilih={setTab} label="Sub-tab dokumen & form" />

      {tab === 'NASKAH' && <NaskahManager keluarga={naskah} isianBaku={isianBaku} />}
      {tab === 'FORM' && <FormManager keluarga={form} jenis={jenis} />}
      {tab === 'PEMETAAN' && (
        <PemetaanManager
          lowongan={lowongan}
          pilihanNaskah={pilihanNaskah}
          pilihanForm={pilihanForm}
          pilihanTest={pilihanTest}
        />
      )}
    </div>
  );
}
