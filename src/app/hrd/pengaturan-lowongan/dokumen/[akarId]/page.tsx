import { notFound } from 'next/navigation';
import { requireHrd } from '@/lib/guards';
import { isianBakuUntuk } from '@/lib/screening';
import { susunPustakaDokumen } from '../../../screening/pustaka-dokumen';
import PenyuntingDokumen from './PenyuntingDokumen';

export const dynamic = 'force-dynamic';

/**
 * Penyunting dokumen HALAMAN PENUH (M1, 23 Oktober 2026, mockup
 * `PL-Dokumen-Prescreening` · `-TesTeknis` · `-DataDiri`) — alamat BARU,
 * bukan pengganti alamat lama (aturan alamat HRD).
 *
 * `akarId` = baris AKAR satu dokumen; versi yang disunting dipilih di layar
 * (versi berlaku, atau draf yang ada). Izinnya sama dengan Pengaturan lowongan:
 * semua HRD.
 *
 * Datanya dari `susunPustakaDokumen()` — penyusun yang sama dengan daftar dan
 * Rincian lowongan, supaya "dipakai di lowongan" di sini tidak berselisih
 * dengan yang tertulis di daftar.
 */
export default async function HalamanPenyuntingDokumen({ params }: { params: { akarId: string } }) {
  await requireHrd();

  const pustaka = await susunPustakaDokumen();
  const keluarga = [...pustaka.keluargaPrescreening, ...pustaka.keluargaUjian, ...pustaka.keluargaFormBiasa].find(
    (k) => k.akarId === params.akarId,
  );
  if (!keluarga) notFound();

  return (
    <PenyuntingDokumen
      keluarga={keluarga}
      jenis={pustaka.pilihanJenis}
      isianBaku={isianBakuUntuk(keluarga.peran).map((i) => ({ kunci: i.kunci, label: i.label, keterangan: i.keterangan }))}
    />
  );
}
