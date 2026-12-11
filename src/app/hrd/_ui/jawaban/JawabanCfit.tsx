'use client';

import { useMemo, useState } from 'react';
import type { JawabanAudit, SoalCfit } from '@/lib/jawaban-audit';
import { ChipSaring } from '../Chip';
import { Lencana } from '../Lencana';
import { KELAS_TABEL } from '../Tabel';
import { GambarDiperbesar } from '../GambarDiperbesar';
import { KELAS_ISIAN } from '../Isian';
import { KELAS_KARTU_JAWABAN, jamWib, tulisDetik } from './bersama';
import { Pilihan } from '../Pilihan';

type DataCfit = Extract<JawabanAudit, { jenis: 'CFIT' }>;
export type SaringCfit = 'SEMUA' | 'BENAR' | 'SALAH' | 'KURANG' | 'KOSONG';

const COCOK: Record<SaringCfit, (s: SoalCfit) => boolean> = {
  SEMUA: () => true,
  BENAR: (s) => s.status === 'BENAR',
  SALAH: (s) => s.status === 'SALAH',
  KURANG: (s) => s.kurangHuruf > 0,
  KOSONG: (s) => s.status === 'KOSONG',
};
const LABEL: Record<SaringCfit, string> = {
  SEMUA: 'Semua',
  BENAR: 'Benar',
  SALAH: 'Salah',
  KURANG: 'Kunci ganda kurang huruf',
  KOSONG: 'Tidak dijawab',
};

const huruf = (h: string[]) => (h.length === 0 ? '—' : h.map((x) => x.toLowerCase()).join(' + '));

/**
 * Status tiap soal dibaca dari rincian ENGINE (`scoreCfit`), bukan dihitung
 * ulang di layar — sebelum M4 halaman hasil punya salinan aturan "benar hanya
 * kalau semua kuncinya tepat", dan salinan itu yang dibuang.
 */
function StatusSoal({ s }: { s: SoalCfit }) {
  if (s.status === 'BENAR') return <Lencana nada="netral">Benar</Lencana>;
  if (s.status === 'SALAH')
    return <Lencana nada="merah">{s.kurangHuruf > 0 ? `Salah · kurang ${s.kurangHuruf} huruf` : 'Salah'}</Lencana>;
  if (s.status === 'KOSONG') return <Lencana nada="netral">Tidak dijawab</Lencana>;
  return <Lencana nada="amber">Tanpa kunci — tidak dinilai</Lencana>;
}

export function JawabanCfit({ data, saringAwal = 'SEMUA' }: { data: DataCfit; saringAwal?: SaringCfit }) {
  const [saring, setSaring] = useState<SaringCfit>(saringAwal);
  const [bagian, setBagian] = useState<number | 0>(0);
  const [besar, setBesar] = useState<SoalCfit | null>(null);
  const labelBagian = useMemo(() => new Map(data.bagian.map((b) => [b.nomor, `${b.nomor}. ${b.label}`])), [data.bagian]);
  const src = (n: number) => `/api/hrd/cfit/gambar/${n}${data.bank === 'CONTOH' ? '?bank=contoh' : ''}`;

  const dalamBagian = data.soal.filter((s) => bagian === 0 || s.bagian === bagian);
  const tampil = dalamBagian.filter(COCOK[saring]);
  const bag = bagian === 0 ? null : data.bagian.find((b) => b.nomor === bagian) ?? null;
  const detikBagian = (n: number) => data.bagian.find((b) => b.nomor === n)?.detik ?? null;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Saring soal">
          {(Object.keys(LABEL) as SaringCfit[]).map((k) => (
            <ChipSaring key={k} aktif={saring === k} onClick={() => setSaring(k)}>
              {LABEL[k]} <b className="tabular-nums">{dalamBagian.filter(COCOK[k]).length}</b>
            </ChipSaring>
          ))}
        </div>
        <label className="flex items-center gap-2 text-meta text-tinta-redup">
          Bagian
          <Pilihan value={bagian} onChange={(e) => setBagian(Number(e.target.value))} className={`${KELAS_ISIAN} w-auto py-1.5`}>
            <option value={0}>Semua bagian</option>
            {data.bagian.map((b) => (
              <option key={b.nomor} value={b.nomor}>
                {b.nomor}. {b.label}
              </option>
            ))}
          </Pilihan>
        </label>
      </div>

      <section className={`${KELAS_KARTU_JAWABAN} overflow-hidden`} aria-label="Daftar soal">
        <div className="overflow-x-auto">
          <table className={KELAS_TABEL.tabel}>
            <thead>
              <tr>
                {['No', 'Bagian', 'Soal', 'Kunci', 'Jawaban kandidat', 'Status'].map((h) => (
                  <th key={h} className={KELAS_TABEL.kepala}>
                    {h}
                  </th>
                ))}
                <th className={`${KELAS_TABEL.kepala} text-right`}>Batas waktu bagian</th>
              </tr>
            </thead>
            <tbody>
              {tampil.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-isi text-tinta-redup">
                    Tidak ada soal di saringan ini.
                  </td>
                </tr>
              )}
              {tampil.map((s) => (
                <tr key={s.nomor}>
                  <td className={`${KELAS_TABEL.sel} align-middle font-mono tabular-nums`}>
                    {s.nomor}
                    {s.nomorDiBagian !== null && <span className="block text-label text-tinta-redup">di gambar {s.nomorDiBagian}</span>}
                  </td>
                  <td className={`${KELAS_TABEL.sel} align-middle`}>{labelBagian.get(s.bagian) ?? `Bagian ${s.bagian}`}</td>
                  <td className={`${KELAS_TABEL.sel} align-middle`}>
                    <button
                      type="button"
                      onClick={() => setBesar(s)}
                      aria-label={`Perbesar gambar soal ${s.nomor}`}
                      className="block rounded-md border border-zinc-200 bg-zinc-50 p-0.5 hover:border-zinc-400"
                    >
                      {/* <img> biasa, bukan next/image: pengoptimal Next melayani lewat URL-nya sendiri tanpa izin. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src(s.nomor)} alt={`Soal ${s.nomor}`} loading="lazy" className="h-14 w-auto max-w-[180px] rounded bg-white object-contain" />
                    </button>
                  </td>
                  <td className={`${KELAS_TABEL.sel} align-middle font-mono`}>{huruf(s.kunci)}</td>
                  <td className={`${KELAS_TABEL.sel} align-middle font-mono`}>
                    {huruf(s.jawaban)}
                    {s.terlambat && <span className="ml-2 font-sans text-label text-amber-800">tersimpan setelah waktu habis</span>}
                  </td>
                  <td className={`${KELAS_TABEL.sel} align-middle`}>
                    <StatusSoal s={s} />
                  </td>
                  <td className={`${KELAS_TABEL.sel} text-right align-middle text-meta text-tinta-redup`}>{tulisDetik(detikBagian(s.bagian))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap justify-between gap-3 bg-zinc-50 px-4 py-3 text-meta text-tinta-redup">
          <span>
            {tampil.length} dari {data.soal.length} soal. Gambar dimuat lewat jalur terlindungi dan menampilkan versi gambar yang
            berlaku sekarang.
          </span>
          {bag && (
            <span>
              {bag.mulaiPada
                ? `Mulai bagian ${jamWib(bag.mulaiPada)}${bag.detik !== null ? ` · batas ${jamWib(new Date(new Date(bag.mulaiPada).getTime() + bag.detik * 1000).toISOString())}` : ''}`
                : 'Bagian ini tidak pernah dimulai'}
            </span>
          )}
        </div>
      </section>

      {besar && <GambarDiperbesar src={src(besar.nomor)} alt={`Soal ${besar.nomor}`} onTutup={() => setBesar(null)} />}
    </div>
  );
}
