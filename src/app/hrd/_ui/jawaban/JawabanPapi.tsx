'use client';

import { useEffect, useState } from 'react';
import type { JawabanAudit } from '@/lib/jawaban-audit';
import { ChipSaring } from '../Chip';
import { KELAS_TABEL } from '../Tabel';
import { KELAS_ISIAN } from '../Isian';
import { KELAS_KARTU_JAWABAN, tulisJeda } from './bersama';
import { Pilihan } from '../Pilihan';

type DataPapi = Extract<JawabanAudit, { jenis: 'PAPI' }>;

/**
 * 90 pasang pernyataan PAPI, apa adanya dari bank soal. Pilihan kandidat
 * ditandai; "faktor yang mendapat poin" dibaca dari KONTRIBUSI engine — bukan
 * dari faktor pernyataan yang dipilih, walau biasanya sama: yang ditampilkan
 * harus yang benar-benar dihitung.
 */
export function JawabanPapi({ data, faktorAwal = null }: { data: DataPapi; faktorAwal?: string | null }) {
  const [faktor, setFaktor] = useState<string | null>(faktorAwal);
  const [hanyaKosong, setHanyaKosong] = useState(false);
  useEffect(() => setFaktor(faktorAwal), [faktorAwal]);

  const nama = new Map(data.faktor.map((f) => [f.kode, f.nama]));
  const kosong = data.soal.filter((s) => s.dipilih === null).length;
  const tampil = data.soal.filter((s) => (hanyaKosong ? s.dipilih === null : faktor ? s.faktorPoin === faktor : true));

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <ChipSaring aktif={!faktor && !hanyaKosong} onClick={() => (setFaktor(null), setHanyaKosong(false))}>
            Semua <b>{data.soal.length}</b>
          </ChipSaring>
          <ChipSaring aktif={hanyaKosong} onClick={() => (setHanyaKosong(true), setFaktor(null))}>
            Tidak dijawab <b>{kosong}</b>
          </ChipSaring>
        </div>
        <label className="flex items-center gap-2 text-meta text-tinta-redup">
          Penyumbang faktor
          <Pilihan
            value={faktor ?? ''}
            onChange={(e) => (setFaktor(e.target.value || null), setHanyaKosong(false))}
            className={`${KELAS_ISIAN} w-auto py-1.5`}
          >
            <option value="">Semua faktor</option>
            {data.faktor.map((f) => (
              <option key={f.kode} value={f.kode}>
                {f.kode} · {f.nama} ({data.soal.filter((s) => s.faktorPoin === f.kode).length})
              </option>
            ))}
          </Pilihan>
        </label>
      </div>
      {faktor && (
        <p className="text-meta text-tinta-redup">
          {tampil.length} soal menyumbang poin ke {nama.get(faktor) ?? faktor} ({faktor}) — sama dengan skornya di Ringkasan.
        </p>
      )}

      <section className={`${KELAS_KARTU_JAWABAN} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className={KELAS_TABEL.tabel}>
            <thead>
              <tr>
                <th className={`${KELAS_TABEL.kepala} w-14`}>No</th>
                <th className={KELAS_TABEL.kepala}>Pasangan pernyataan</th>
                <th className={KELAS_TABEL.kepala}>Faktor yang mendapat poin</th>
                <th className={`${KELAS_TABEL.kepala} text-right`}>Waktu</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((s) => (
                <tr key={s.nomor}>
                  <td className={`${KELAS_TABEL.sel} font-mono`}>{s.nomor}</td>
                  <td className={KELAS_TABEL.sel}>
                    <ul className="space-y-1">
                      {s.pilihan.map((p) => {
                        const dipilih = p.kunci === s.dipilih;
                        return (
                          <li
                            key={p.kunci}
                            className={`flex items-start gap-2 rounded-md border px-2 py-1 ${dipilih ? 'border-zinc-500 bg-zinc-50 font-semibold text-tinta' : 'border-transparent text-zinc-600'}`}
                          >
                            <span className="w-4 shrink-0 font-mono text-meta">{p.kunci.toLowerCase()}</span>
                            <span className="flex-1">{p.pernyataan}</span>
                            <span className="shrink-0 font-mono text-label text-tinta-redup">{p.faktor}</span>
                            {dipilih && <span className="shrink-0 text-label font-semibold uppercase tracking-label text-zinc-700">dipilih</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </td>
                  <td className={KELAS_TABEL.sel}>
                    {s.faktorPoin ? (
                      <span>
                        <span className="font-mono">{s.faktorPoin}</span> · {nama.get(s.faktorPoin) ?? s.faktorPoin} +1
                      </span>
                    ) : (
                      <span className="text-tinta-redup">{s.dipilih ? 'tidak ada (pilihan tidak terbaca)' : '— tidak dijawab'}</span>
                    )}
                  </td>
                  <td className={`${KELAS_TABEL.sel} text-right text-meta text-tinta-redup`}>{tulisJeda(s.waktuMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
