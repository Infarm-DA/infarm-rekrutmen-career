'use client';

import { useState } from 'react';
import { tabLamaranLabel } from '@/lib/labels';
import { MINIMAL_N, tulisDurasi, type RingkasTahap, type Statistik } from '@/lib/durasi-tahap';
import { SaklarSegmen } from '../_ui/SaklarSegmen';
import { BagianHalaman, InfoHalaman, KELAS_KARTU_HALAMAN } from '../_ui/PolaHalaman';

/**
 * "Waktu per tahap" (M2b, mockup `Kandidat-Ringkasan`). Angkanya dihitung
 * server (`ringkasWaktu()`); di sini cuma pilihan Median/P90 dan baris yang
 * bisa dibuka. Warna NETRAL — waktu bukan penilaian (aturan M3): abu tua =
 * menunggu HRD, abu muda = menunggu kandidat atau jadwal; "*" = bercampur.
 */
export function WaktuTahap({ waktu: semua, kaki }: { waktu: RingkasTahap[]; kaki?: React.ReactNode }) {
  const [ukur, setUkur] = useState<'median' | 'p90'>('median');
  // Pola halaman 6 (contoh 23 November 2026): baris alur lama tanpa data disembunyikan.
  const waktu = semua.filter((t) => !(t.tahap === 'TES_TEKNIS' && t.total.n === 0));
  const adaCukup = waktu.some((t) => t.total.n >= MINIMAL_N);
  const nilai = (s: Statistik) => (ukur === 'median' ? s.median : s.p90);
  const maks = Math.max(1, ...waktu.map((t) => (nilai(t.hrd) ?? 0) + (nilai(t.kandidat) ?? 0)));
  const palingLama = waktu
    .filter((t) => t.total.median !== null)
    .reduce<RingkasTahap | null>((m, t) => (!m || (t.total.median ?? 0) > (m.total.median ?? 0) ? t : m), null);

  // Semua tahap belum cukup data → satu kalimat, bukan tabel penuh "Data belum cukup".
  if (!adaCukup) {
    const terkumpul = waktu.filter((t) => t.total.n > 0);
    return (
      <BagianHalaman judul="Waktu per tahap">
        <div className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
          <p className="m-0 text-dasar text-jendela-teks">
            Belum ada tahap dengan minimal {MINIMAL_N} kandidat dalam periode ini, jadi lamanya belum dihitung.
          </p>
          <p className="m-0 mt-1 text-isi text-jendela-abu">
            {terkumpul.length === 0
              ? 'Belum ada kandidat yang selesai melewati satu tahap pun.'
              : `Sudah terkumpul: ${terkumpul.map((t) => `${tabLamaranLabel[t.tahap].text} ${t.total.n}`).join(' · ')}.`}{' '}
            Angkanya muncul sendiri begitu datanya cukup.
          </p>
          {kaki && <div className="mt-4 space-y-1 border-t border-jendela-garis-bagian pt-3 text-meta text-jendela-abu">{kaki}</div>}
        </div>
      </BagianHalaman>
    );
  }

  return (
    <BagianHalaman
      judul="Waktu per tahap"
      inti="Kandidat yang sudah keluar dari tahap dalam periode ini."
      kanan={
        <SaklarSegmen
          label="Ukuran"
          pilihan={[
            { kunci: 'median', teks: 'Median' },
            { kunci: 'p90', teks: 'P90' },
          ]}
          nilai={ukur}
          onPilih={setUkur}
        />
      }
    >
    <div className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
      <div className="flex flex-wrap gap-4 text-meta text-jendela-abu">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-zinc-700" /> Menunggu HRD
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-sm bg-zinc-300" /> Menunggu kandidat atau jadwal
        </span>
        <span>* bercampur (jam jawaban WA tidak tercatat)</span>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-isi">
          <thead className="text-left text-meta font-semibold text-jendela-abu">
            <tr>
              <th className="py-2 pr-3">Tahap</th>
              <th className="py-2 pr-3">{ukur === 'median' ? 'Median' : 'P90'} per bagian</th>
              <th className="py-2 pr-3">HRD</th>
              <th className="py-2 pr-3">Kandidat</th>
              <th className="py-2 pr-3">Total</th>
              <th className="py-2 pr-3">P90 total</th>
              <th className="py-2 text-right">n</th>
            </tr>
          </thead>
          {waktu.map((t) => {
            const cukup = t.total.n >= MINIMAL_N;
            const h = nilai(t.hrd);
            const k = nilai(t.kandidat);
            return (
              <tbody key={t.tahap} className="border-t border-zinc-100">
                <tr>
                  <td className="py-2 pr-3 font-semibold text-tinta">
                    {tabLamaranLabel[t.tahap].text}
                    {palingLama?.tahap === t.tahap && (
                      <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-700">
                        paling lama
                      </span>
                    )}
                  </td>
                  {cukup ? (
                    <>
                      <td className="py-2 pr-3">
                        <div className="flex h-2.5 w-40 overflow-hidden rounded-sm bg-zinc-100" aria-hidden>
                          <span className="bg-zinc-700" style={{ width: `${((h ?? 0) / maks) * 100}%` }} />
                          <span className="bg-zinc-300" style={{ width: `${((k ?? 0) / maks) * 100}%` }} />
                        </div>
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{tulisDurasi(h, 'HRD')}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        {tulisDurasi(k, 'KANDIDAT')}
                        {t.adaBercampur && '*'}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{tulisDurasi(nilai(t.total), 'KANDIDAT')}</td>
                      <td className="py-2 pr-3 tabular-nums">{tulisDurasi(t.total.p90, 'KANDIDAT')}</td>
                    </>
                  ) : (
                    <td colSpan={5} className="py-2 pr-3 text-tinta-redup">
                      Data belum cukup (minimal {MINIMAL_N} kandidat)
                    </td>
                  )}
                  <td className="py-2 text-right tabular-nums">{t.total.n}</td>
                </tr>
                <tr>
                  <td colSpan={7} className="pb-2">
                    <details>
                      <summary className="cursor-pointer text-meta text-tinta-redup">Rincian bagian</summary>
                      <ul className="mt-1 space-y-1 pl-4 text-meta">
                        {t.bagian.map((b) => (
                          <li key={b.kunci} className="flex flex-wrap justify-between gap-2">
                            <span>
                              {b.label}{' '}
                              <span className="text-tinta-redup">
                                · {b.pihak === 'HRD' ? 'HRD' : b.pihak === 'JADWAL' ? 'jadwal' : b.pihak === 'BERCAMPUR' ? 'bercampur' : 'kandidat'}
                              </span>
                            </span>
                            <span className="tabular-nums text-tinta">
                              {b.stat.n >= MINIMAL_N ? tulisDurasi(nilai(b.stat), b.pihak) : 'data belum cukup'}{' '}
                              <span className="text-tinta-redup">(n {b.stat.n})</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </td>
                </tr>
              </tbody>
            );
          })}
        </table>
      </div>
      {kaki && <div className="mt-3 space-y-1 border-t border-zinc-100 pt-3 text-meta text-tinta-redup">{kaki}</div>}
    </div>
      <InfoHalaman>Waktu HRD dalam jam kerja (1 hari kerja = 9 jam), waktu kandidat dalam jam kalender.</InfoHalaman>
    </BagianHalaman>
  );
}
