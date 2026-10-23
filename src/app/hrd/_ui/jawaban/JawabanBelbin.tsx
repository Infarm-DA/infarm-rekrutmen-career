'use client';

import type { JawabanAudit } from '@/lib/jawaban-audit';
import { KELAS_TABEL } from '../Tabel';
import { JUDUL_KECIL, KELAS_KARTU_JAWABAN } from './bersama';

type DataBelbin = Extract<JawabanAudit, { jenis: 'BELBIN' }>;

/**
 * Matriks bagian × peran: poin yang dibagikan kandidat di tiap bagian (soal),
 * dari KONTRIBUSI engine. Tiap pernyataan Belbin milik satu peran, jadi satu
 * kolom = satu peran; kalimat pernyataannya terbaca di rincian per bagian di
 * bawah, apa adanya dari bank soal.
 */
export function JawabanBelbin({ data }: { data: DataBelbin }) {
  const peranUrut = [...data.peran].sort((a, b) => a.kode.localeCompare(b.kode));
  const poin = (s: DataBelbin['soal'][number], peran: string) =>
    s.pernyataan.filter((p) => p.peran === peran).reduce((a, b) => a + b.poin, 0);

  return (
    <div className="space-y-4">
      <section className={`${KELAS_KARTU_JAWABAN} overflow-hidden`}>
        <div className="px-5 pt-4">
          <p className={JUDUL_KECIL}>Poin per bagian dan peran</p>
          <p className="mt-0.5 text-meta text-tinta-redup">Setiap bagian seharusnya berisi tepat 10 poin. Jumlah di baris bawah = total peran di Ringkasan.</p>
        </div>
        <div className="mt-2 overflow-x-auto">
          <table className={KELAS_TABEL.tabel}>
            <thead>
              <tr>
                <th className={KELAS_TABEL.kepala}>Bagian</th>
                {peranUrut.map((p) => (
                  <th key={p.kode} className={`${KELAS_TABEL.kepala} text-right`} title={p.nama}>
                    {p.kode}
                  </th>
                ))}
                <th className={`${KELAS_TABEL.kepala} text-right`}>Total</th>
              </tr>
            </thead>
            <tbody>
              {data.soal.map((s) => (
                <tr key={s.nomor}>
                  <td className={`${KELAS_TABEL.sel} font-mono`}>{s.nomor}</td>
                  {peranUrut.map((p) => {
                    const n = poin(s, p.kode);
                    return (
                      <td key={p.kode} className={`${KELAS_TABEL.sel} text-right tabular-nums ${n === 0 ? 'text-zinc-300' : 'font-semibold text-tinta'}`}>
                        {n}
                      </td>
                    );
                  })}
                  <td className={`${KELAS_TABEL.sel} text-right tabular-nums ${s.total === 10 ? 'text-tinta' : 'font-semibold text-amber-800'}`}>
                    {s.total}
                    {s.total !== 10 && <span className="sr-only"> (seharusnya 10)</span>}
                  </td>
                </tr>
              ))}
              <tr className="bg-zinc-50">
                <td className={`${KELAS_TABEL.sel} font-semibold`}>Jumlah</td>
                {peranUrut.map((p) => (
                  <td key={p.kode} className={`${KELAS_TABEL.sel} text-right font-semibold tabular-nums`}>
                    {p.total}
                  </td>
                ))}
                <td className={`${KELAS_TABEL.sel} text-right font-semibold tabular-nums`}>{data.soal.reduce((a, s) => a + s.total, 0)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="px-5 pb-4 pt-2 text-meta text-tinta-redup">{peranUrut.map((p) => `${p.kode} = ${p.nama}`).join(' · ')}</p>
      </section>

      {data.soal.map((s) => (
        <details key={s.nomor} className={`${KELAS_KARTU_JAWABAN} group px-5 py-3`}>
          <summary className="cursor-pointer list-none text-isi font-semibold text-tinta">
            Bagian {s.nomor}
            {s.pengantar && <span className="ml-2 font-normal text-zinc-700">{s.pengantar}</span>}
          </summary>
          <ul className="mt-2 space-y-1">
            {s.pernyataan.map((p) => (
              <li key={p.kunci} className={`flex items-start gap-3 text-isi ${p.poin > 0 ? 'text-tinta' : 'text-zinc-500'}`}>
                <span className="w-6 shrink-0 text-right font-mono font-semibold tabular-nums">{p.poin}</span>
                <span className="flex-1">{p.teks}</span>
                <span className="shrink-0 font-mono text-label text-tinta-redup">{p.peran}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
