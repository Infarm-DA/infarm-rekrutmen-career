'use client';

import { Lencana } from './Lencana';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { Pilihan } from './Pilihan';

/**
 * Pemilih lowongan per kandidat — SATU komponen untuk "Pindahkan ke Lolos CV"
 * dan "Tidak lolos" di Inbox (26 Oktober 2026). Dua salinan untuk satu
 * pemilihan pasti menyimpang, dan yang menyimpang muncul sebagai usulan subjek
 * yang ditandai di satu jendela tapi tidak di jendela lain.
 *
 * Usulan dari subjek terisi lebih dulu dan DITANDAI; yang kosong amber beserta
 * ketikan pelamarnya kalau ada.
 */

export type KandidatPemetaan = {
  id: string;
  nama: string;
  subjek: string | null;
  /** Lowongan yang sudah tercatat, kalau ada — menang atas usulan subjek. */
  positionIdTercatat: string | null;
  /** Usulan dari subjek email (sudah dicocokkan ke daftar lowongan), kalau ada. */
  usulanPositionId: string | null;
  /** Ketikan posisi yang TIDAK cocok — untuk alasan amber. */
  ketikanTakCocok: string | null;
};

export type OpsiLowongan = { id: string; sebutan: string; isActive: boolean };

/** Nilai awal pemilih: yang tercatat, lalu usulan subjek, selain itu kosong. */
export function posisiAwal(k: KandidatPemetaan): string {
  return k.positionIdTercatat ?? k.usulanPositionId ?? '';
}

export function DaftarLowongan({ lowongan }: { lowongan: OpsiLowongan[] }) {
  return (
    <>
      <option value="">— Pilih posisi —</option>
      {lowongan.map((l) => (
        <option key={l.id} value={l.id}>
          {l.sebutan}
          {!l.isActive ? ' (ditutup)' : ''}
        </option>
      ))}
    </>
  );
}

/** Kotak pilihan + penanda usulan/wajib untuk SATU kandidat. */
export function PilihPosisiKandidat({
  kandidat: k,
  lowongan,
  nilai,
  ubah,
}: {
  kandidat: KandidatPemetaan;
  lowongan: OpsiLowongan[];
  nilai: string;
  ubah: (id: string) => void;
}) {
  const usulan = !k.positionIdTercatat && k.usulanPositionId && nilai === k.usulanPositionId;
  return (
    <>
      <Pilihan
        value={nilai}
        onChange={(e) => ubah(e.target.value)}
        aria-label={`Posisi untuk ${k.nama}`}
        className={`${KELAS_ISIAN} w-full ${nilai ? '' : 'border-amber-400'}`}
      >
        <DaftarLowongan lowongan={lowongan} />
      </Pilihan>
      <div className="mt-1">
        {usulan ? (
          <Lencana nada="hijau">usulan dari subjek — sudah dicek</Lencana>
        ) : !nilai ? (
          <Lencana nada="amber">
            {k.ketikanTakCocok
              ? `wajib dipilih — “${k.ketikanTakCocok}” tidak ada di daftar lowongan`
              : 'wajib dipilih'}
          </Lencana>
        ) : null}
      </div>
    </>
  );
}

/** "Terapkan satu posisi ke semua" — hanya untuk lebih dari satu kandidat. */
export function TerapkanPosisiSemua({
  jumlah,
  lowongan,
  nilai,
  ubah,
  terapkan,
}: {
  jumlah: number;
  lowongan: OpsiLowongan[];
  nilai: string;
  ubah: (id: string) => void;
  terapkan: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-xl bg-brand-50 p-3">
      <label className="min-w-[14rem] flex-auto">
        <span className="text-label font-semibold uppercase tracking-label text-soil">
          Terapkan satu posisi ke semua (opsional)
        </span>
        <Pilihan value={nilai} onChange={(e) => ubah(e.target.value)} className={`${KELAS_ISIAN} mt-1 w-full`}>
          <DaftarLowongan lowongan={lowongan} />
        </Pilihan>
      </label>
      <button disabled={!nilai} onClick={terapkan} className={kelasTombol('sekunder', 'sedang')}>
        Terapkan ke {jumlah} kandidat
      </button>
    </div>
  );
}
