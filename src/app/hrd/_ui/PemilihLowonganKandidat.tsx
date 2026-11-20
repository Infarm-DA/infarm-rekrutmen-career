'use client';

import { Lencana } from './Lencana';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { Pilihan } from './Pilihan';
import { KELAS_ISIAN_JENDELA, KELAS_ISIAN_KURANG, tombolJendela } from './PolaJendela';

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

export function DaftarLowongan({
  lowongan,
  teksKosong = '— Pilih posisi —',
}: {
  lowongan: OpsiLowongan[];
  teksKosong?: string;
}) {
  return (
    <>
      <option value="">{teksKosong}</option>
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
              ? `wajib dipilih: “${k.ketikanTakCocok}” tidak ada di daftar lowongan`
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
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-[14rem] flex-auto">
        <span className="text-isi font-medium text-jendela-teks">
          Terapkan satu posisi ke semua (opsional)
        </span>
        <Pilihan value={nilai} onChange={(e) => ubah(e.target.value)} className={`${KELAS_ISIAN} mt-1 w-full`}>
          <DaftarLowongan lowongan={lowongan} />
        </Pilihan>
      </label>
      <button disabled={!nilai} onClick={terapkan} className={tombolJendela('sekunder')}>
        Terapkan ke {jumlah} kandidat
      </button>
    </div>
  );
}

/**
 * Pemilih posisi RINGKAS untuk tabel jendela Tidak lolos (pola B, mockup J03,
 * 20 November 2026): isian 38px, yang wajib tapi kosong bergaris jingga — tanpa
 * lencana "wajib dipilih" yang menambah satu baris per orang. Usulan subjek dan
 * ketikan yang tidak cocok tetap disebut, sebagai teks kecil di bawahnya.
 *
 * Komponen terpisah dari `PilihPosisiKandidat`, bukan saklar di dalamnya:
 * "Pindahkan ke Lolos CV" belum ikut pola B, dan bentuknya tidak boleh ikut
 * berubah dari sini.
 */
export function PilihPosisiRingkas({
  kandidat: k,
  lowongan,
  nilai,
  ubah,
  kurang,
  teksKosong,
  id,
  label,
  autoFocus,
}: {
  kandidat: KandidatPemetaan;
  lowongan: OpsiLowongan[];
  nilai: string;
  ubah: (id: string) => void;
  /** Wajib tapi belum ada posisi (sendiri maupun dari baris "semua"). */
  kurang: boolean;
  /** Tulisan pilihan kosong — "Sama seperti semua" kalau baris "semua" sudah diisi. */
  teksKosong?: string;
  id?: string;
  /** Nama aksesibel; tanpa ini "Posisi untuk <nama>". */
  label?: string;
  autoFocus?: boolean;
}) {
  const usulan = !k.positionIdTercatat && k.usulanPositionId && nilai === k.usulanPositionId;
  return (
    <div className="min-w-0">
      <Pilihan
        id={id}
        value={nilai}
        autoFocus={autoFocus}
        onChange={(e) => ubah(e.target.value)}
        aria-label={label ?? `Posisi untuk ${k.nama}`}
        className={`${KELAS_ISIAN_JENDELA} w-full ${kurang ? KELAS_ISIAN_KURANG : ''}`}
      >
        <DaftarLowongan lowongan={lowongan} teksKosong={teksKosong} />
      </Pilihan>
      {usulan ? (
        <p className="mt-1 text-meta text-jendela-hijau">usulan dari subjek — sudah dicek</p>
      ) : kurang && k.ketikanTakCocok ? (
        <p className="mt-1 break-words text-meta text-jendela-abu">“{k.ketikanTakCocok}” tidak ada di daftar lowongan</p>
      ) : null}
    </div>
  );
}
