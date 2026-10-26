'use client';

import { KELAS_ISIAN, KELAS_LABEL } from './Isian';
import {
  KODE_ALASAN_TIDAK_LOLOS,
  LABEL_ALASAN_TIDAK_LOLOS,
  type KodeAlasanTidakLolos,
} from '@/lib/alasan-tidak-lolos';
import { Pilihan } from './Pilihan';

/**
 * Dropdown alasan tidak lolos (26 Oktober 2026, keputusan HRD) — SATU
 * komponen untuk setiap jalan "Tidak lolos": jendela Tidak lolos di semua tab,
 * keputusan di halaman sesi, hasil interview, dan Tinjau hasil tanpa lamaran.
 * WAJIB; server menolak tanpa kode. Tidak pernah sampai ke kandidat.
 */
export function PilihAlasanTidakLolos({
  nilai,
  ubah,
  id = 'alasan-tidak-lolos',
}: {
  nilai: KodeAlasanTidakLolos | '';
  ubah: (kode: KodeAlasanTidakLolos | '') => void;
  id?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={`block ${KELAS_LABEL}`}>
        Alasan tidak lolos <span className="text-rose-600">*</span>
      </label>
      <Pilihan
        id={id}
        value={nilai}
        onChange={(e) => ubah(e.target.value as KodeAlasanTidakLolos | '')}
        className={`${KELAS_ISIAN} mt-1 w-full ${nilai ? '' : 'border-amber-400'}`}
      >
        <option value="">— Pilih alasan —</option>
        {KODE_ALASAN_TIDAK_LOLOS.map((k) => (
          <option key={k} value={k}>
            {LABEL_ALASAN_TIDAK_LOLOS[k]}
          </option>
        ))}
      </Pilihan>
      <p className="mt-1 text-meta text-tinta-redup">Hanya untuk HRD — tidak pernah masuk pesan ke kandidat.</p>
    </div>
  );
}
