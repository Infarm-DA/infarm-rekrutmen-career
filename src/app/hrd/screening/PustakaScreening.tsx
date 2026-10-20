'use client';

import { useState } from 'react';
import type { JenisFormPilihan } from '@/lib/screening';
import { IconJawaban, IconLowongan, IconPerjanjian, IconSurat, IconUjian } from '../_ui/Icons';
import { BilahTab, type ButirTab } from '../_ui/Tab';
import FormManager, { type KeluargaForm } from './FormManager';
import NaskahManager, { type KeluargaNaskah } from './NaskahManager';
import TemplateWaManager from './TemplateWaManager';
import type { TemplateWaTampil } from '@/lib/template-wa-store';
import PemetaanManager, {
  type BarisPemetaan,
  type PilihanDokumen,
  type PilihanTest,
} from './PemetaanManager';

type Tab = 'NASKAH' | 'PRESCREENING' | 'FORM' | 'UJIAN' | 'PEMETAAN' | 'TEMPLATE_WA';

/**
 * Tiga pustaka + pemetaannya, di satu halaman.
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
 *
 * Tab keempat, **Ujian tulis** (27 Agustus 2026), memakai pustaka yang sama
 * dengan form — satu tabel, dibedakan satu kolom. Yang berbeda cuma bentuk
 * jawaban yang ditawarkan penyusunnya dan tempatnya saat dibaca HRD; lihat
 * catatan pada `ScreeningForm.ujian` di skema. Ia berdiri sebagai tab sendiri
 * karena menyusun soal ujian dan menyusun pertanyaan screening adalah dua
 * pekerjaan yang tidak pernah dikerjakan bersamaan, dan satu daftar berisi
 * keduanya membuat tiap kali menyusun dimulai dengan memilah dulu.
 *
 * **20 Oktober 2026**: tab "Naskah ketentuan" berganti label jadi **SoW**
 * (label saja — nama tabel dan model tidak berubah), dan tab **Prescreening**
 * ditambahkan tepat sesudahnya: keduanya dikirim bersama di tahap Lolos CV,
 * jadi urutan tab mengikuti urutan kiriman. Form screening berganti label jadi
 * "Form data diri" — sejak 29 Agustus 2026 itulah isinya, dan sejak
 * prescreening ada, "screening" di namanya menunjuk tab yang salah.
 */
export default function PustakaScreening({
  naskah,
  form,
  ujian,
  prescreening,
  jenis,
  isianBaku,
  lowongan,
  pilihanNaskah,
  pilihanForm,
  pilihanUjian,
  pilihanPrescreening,
  pilihanTest,
  templateWa,
  templateWaTersedia,
}: {
  naskah: KeluargaNaskah[];
  form: KeluargaForm[];
  ujian: KeluargaForm[];
  prescreening: KeluargaForm[];
  jenis: JenisFormPilihan[];
  isianBaku: { label: string; keterangan: string }[];
  lowongan: BarisPemetaan[];
  pilihanNaskah: PilihanDokumen[];
  pilihanForm: PilihanDokumen[];
  pilihanUjian: PilihanDokumen[];
  pilihanPrescreening: PilihanDokumen[];
  pilihanTest: PilihanTest[];
  /** Template WhatsApp undangan interview (22 September 2026). */
  templateWa: TemplateWaTampil[];
  templateWaTersedia: boolean;
}) {
  const [tab, setTab] = useState<Tab>('NASKAH');

  // Lowongan yang masih dibuka DAN naskahnya dipilih tapi belum terbit.
  //
  // Bukan lagi "belum memilih naskah" (28 Agustus 2026): tanpa naskah adalah
  // keadaan yang sah, dan menandainya amber selamanya membuat angka amber itu
  // berhenti berarti apa-apa. Yang masih ditandai adalah pekerjaan setengah
  // jadi — seseorang bermaksud mengirimkan naskah, dan naskahnya tidak akan
  // sampai ke kandidat mana pun.
  const belumLengkap = lowongan.filter(
    (l) =>
      l.aktif &&
      l.naskahId !== null &&
      pilihanNaskah.find((n) => n.akarId === l.naskahId)?.versiAktif === null,
  ).length;

  const butir: ButirTab<Tab>[] = [
    {
      kunci: 'NASKAH',
      teks: 'SoW',
      jumlah: naskah.length,
      ikon: <IconPerjanjian className="h-4 w-4" />,
    },
    {
      kunci: 'PRESCREENING',
      teks: 'Prescreening',
      jumlah: prescreening.length,
      ikon: <IconUjian className="h-4 w-4" />,
    },
    {
      kunci: 'FORM',
      teks: 'Form data diri',
      jumlah: form.length,
      ikon: <IconJawaban className="h-4 w-4" />,
    },
    {
      kunci: 'UJIAN',
      teks: 'Tes Teknis',
      jumlah: ujian.length,
      ikon: <IconUjian className="h-4 w-4" />,
    },
    {
      kunci: 'PEMETAAN',
      teks: 'Pemetaan lowongan',
      jumlah: lowongan.length,
      ikon: <IconLowongan className="h-4 w-4" />,
      perhatian: belumLengkap > 0,
    },
    // Paling kanan, SESUDAH Pemetaan: template WA tidak dipasang per lowongan,
    // jadi ia bukan bagian dari lingkaran "susun lalu pasangkan" di kiri.
    {
      kunci: 'TEMPLATE_WA',
      teks: 'Template WhatsApp',
      jumlah: templateWa.length,
      ikon: <IconSurat className="h-4 w-4" />,
    },
  ];

  return (
    <div className="mt-5">
      <BilahTab butir={butir} aktif={tab} onPilih={setTab} label="Sub-tab dokumen & form" />

      {tab === 'NASKAH' && <NaskahManager keluarga={naskah} isianBaku={isianBaku} />}
      {tab === 'PRESCREENING' && (
        <FormManager keluarga={prescreening} jenis={jenis} peran="PRESCREENING" />
      )}
      {tab === 'FORM' && <FormManager keluarga={form} jenis={jenis} />}
      {tab === 'UJIAN' && <FormManager keluarga={ujian} jenis={jenis} peran="UJIAN" />}
      {tab === 'PEMETAAN' && (
        <PemetaanManager
          lowongan={lowongan}
          pilihanNaskah={pilihanNaskah}
          pilihanForm={pilihanForm}
          pilihanUjian={pilihanUjian}
          pilihanPrescreening={pilihanPrescreening}
          pilihanTest={pilihanTest}
        />
      )}
      {tab === 'TEMPLATE_WA' && (
        <TemplateWaManager templates={templateWa} tersedia={templateWaTersedia} />
      )}
    </div>
  );
}
