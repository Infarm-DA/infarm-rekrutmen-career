'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { KELAS_ISIAN, KELAS_LABEL } from '../_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';

/**
 * Saringan halaman Kandidat (M2b): lowongan, departemen, periode — tinggal di
 * alamat (`?posisi=&departemen=&periode=`), sama seperti Progress rekrutmen.
 * Lowongan & departemen tidak dipakai bersamaan: memilih satu melepas yang lain.
 */
export function SaringKandidat({
  lowongan,
  departemen,
  periode = true,
}: {
  lowongan: { id: string; nama: string }[];
  departemen: { id: string; nama: string }[];
  /** Tab Pipeline = keadaan sekarang, jadi tanpa pilihan periode (23 November 2026). */
  periode?: boolean;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const ganti = (kunci: string, nilai: string, lepas?: string) => {
    const q = new URLSearchParams(sp.toString());
    if (nilai) q.set(kunci, nilai);
    else q.delete(kunci);
    if (lepas) q.delete(lepas);
    router.push(`/hrd?${q.toString()}`);
  };
  return (
    <div className="mt-4 flex flex-wrap items-end gap-3">
      <label className="block">
        <span className={`block ${KELAS_LABEL}`}>Lowongan</span>
        <Pilihan
          value={sp.get('posisi') ?? ''}
          onChange={(e) => ganti('posisi', e.target.value, 'departemen')}
          className={`${KELAS_ISIAN} mt-1 min-w-[14rem]`}
        >
          {/* "Semua lowongan" — tanpa pilihan angkanya memang mencakup lowongan yang sudah
              ditutup juga (dulu tertulis "dibuka", keliru). */}
          <option value="">Semua lowongan</option>
          {lowongan.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nama}
            </option>
          ))}
        </Pilihan>
      </label>
      {departemen.length > 0 && (
        <label className="block">
          <span className={`block ${KELAS_LABEL}`}>Departemen</span>
          <Pilihan
            value={sp.get('departemen') ?? ''}
            onChange={(e) => ganti('departemen', e.target.value, 'posisi')}
            className={`${KELAS_ISIAN} mt-1 min-w-[12rem]`}
          >
            <option value="">Semua departemen</option>
            {departemen.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nama}
              </option>
            ))}
          </Pilihan>
        </label>
      )}
      {periode && (
      <label className="block">
        <span className={`block ${KELAS_LABEL}`}>Periode</span>
        <Pilihan
          value={sp.get('periode') ?? '90'}
          onChange={(e) => ganti('periode', e.target.value === '90' ? '' : e.target.value)}
          className={`${KELAS_ISIAN} mt-1`}
        >
          <option value="30">30 hari terakhir</option>
          <option value="90">90 hari terakhir</option>
          <option value="TAHUN">Tahun ini</option>
          <option value="SEMUA">Semua periode</option>
        </Pilihan>
      </label>
      )}
      {/* Periode dipakai Keluar dari proses & Waktu per tahap; bagian lain = keadaan sekarang.
          Dikatakan supaya angka yang tidak berubah saat periode diganti tidak dikira galat. */}
      {periode && (
        <p className="m-0 pb-2 text-meta text-tinta-redup">Periode berlaku untuk Lama proses, Keluar dari proses, dan Waktu per tahap.</p>
      )}
    </div>
  );
}
