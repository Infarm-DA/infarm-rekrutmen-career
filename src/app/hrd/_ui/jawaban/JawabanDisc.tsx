'use client';

import type { JawabanAudit } from '@/lib/jawaban-audit';
import { Lencana } from '../Lencana';
import { KELAS_TABEL } from '../Tabel';
import { JUDUL_KECIL, KELAS_KARTU_JAWABAN, tulisJeda } from './bersama';

type DataDisc = Extract<JawabanAudit, { jenis: 'DISC' }>;

/**
 * Tiap blok: empat kata apa adanya dari bank soal beserta dimensinya, pilihan
 * Paling/Kurang kandidat, dan poin yang BENAR-BENAR dihitung engine (pernyataan
 * bertanda "*" pada kunci skoring dipilih tapi tidak menambah apa pun — itu
 * terlihat di sini sebagai pilihan tanpa poin).
 */
export function JawabanDisc({ data }: { data: DataDisc }) {
  return (
    <div className="space-y-4">
      <section className={`${KELAS_KARTU_JAWABAN} px-5 py-4`}>
        <p className={JUDUL_KECIL}>Jumlah per Line (tally sebelum konversi norma)</p>
        <div className="mt-2 overflow-x-auto">
          <table className={`${KELAS_TABEL.tabel} max-w-xl`}>
            <thead>
              <tr>
                <th className={KELAS_TABEL.kepala}>Dimensi</th>
                <th className={`${KELAS_TABEL.kepala} text-right`}>Line 1 · Paling</th>
                <th className={`${KELAS_TABEL.kepala} text-right`}>Line 2 · Kurang</th>
                <th className={`${KELAS_TABEL.kepala} text-right`}>Line 3 · selisih</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.map((l) => (
                <tr key={l.dimensi}>
                  <td className={`${KELAS_TABEL.sel} font-mono font-semibold`}>{l.dimensi}</td>
                  <td className={`${KELAS_TABEL.sel} text-right tabular-nums`}>{l.line1}</td>
                  <td className={`${KELAS_TABEL.sel} text-right tabular-nums`}>{l.line2}</td>
                  <td className={`${KELAS_TABEL.sel} text-right tabular-nums`}>{l.line3.toLocaleString('id-ID').replace('-', '−')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={`${KELAS_KARTU_JAWABAN} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className={KELAS_TABEL.tabel}>
            <thead>
              <tr>
                <th className={`${KELAS_TABEL.kepala} w-14`}>Blok</th>
                <th className={KELAS_TABEL.kepala}>Kata &amp; pilihan kandidat</th>
                <th className={KELAS_TABEL.kepala}>Poin dihitung</th>
                <th className={`${KELAS_TABEL.kepala} text-right`}>Waktu</th>
              </tr>
            </thead>
            <tbody>
              {data.blok.map((b) => (
                <tr key={b.nomor}>
                  <td className={`${KELAS_TABEL.sel} font-mono`}>{b.nomor}</td>
                  <td className={KELAS_TABEL.sel}>
                    <ul className="space-y-1">
                      {b.kata.map((k) => {
                        const peran = k.kunci === b.most ? 'Paling' : k.kunci === b.least ? 'Kurang' : null;
                        return (
                          <li key={k.kunci} className={`flex items-center gap-2 ${peran ? 'font-semibold text-tinta' : 'text-zinc-600'}`}>
                            <span className="flex-1">{k.pernyataan}</span>
                            <span className="font-mono text-label text-tinta-redup">{k.dimensi}</span>
                            <span className="w-16 text-right">{peran && <Lencana nada="netral">{peran}</Lencana>}</span>
                          </li>
                        );
                      })}
                    </ul>
                    {(!b.most || !b.least) && <p className="mt-1 text-meta text-amber-800">Blok ini tidak dijawab lengkap.</p>}
                  </td>
                  <td className={`${KELAS_TABEL.sel} text-meta`}>
                    {b.poin.length === 0 ? (
                      <span className="text-tinta-redup">tidak ada</span>
                    ) : (
                      b.poin.map((p, i) => (
                        <span key={i} className="block">
                          Line {p.line}: <span className="font-mono font-semibold">{p.dimensi}</span> +1
                        </span>
                      ))
                    )}
                    {[b.most && !b.poin.some((p) => p.line === 1) && 'Paling', b.least && !b.poin.some((p) => p.line === 2) && 'Kurang']
                      .filter(Boolean)
                      .map((x) => (
                        <span key={x as string} className="block text-tinta-redup">
                          {x}: bertanda * — tidak dihitung
                        </span>
                      ))}
                  </td>
                  <td className={`${KELAS_TABEL.sel} text-right text-meta text-tinta-redup`}>{tulisJeda(b.waktuMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
