'use client';

import { useMemo, useState } from 'react';
import type { JawabanAudit, SoalKraepelin } from '@/lib/jawaban-audit';
import type { StatusHitungUlang } from '@/lib/hitung-ulang-banding';
import { Lencana } from '../Lencana';
import { Tombol } from '../Tombol';
import { KELAS_TABEL } from '../Tabel';
import { JUDUL_KECIL, KELAS_KARTU_JAWABAN, tulisJeda } from './bersama';

type DataKraepelin = Extract<JawabanAudit, { jenis: 'KRAEPELIN_KOTAK' }>;

/**
 * Warna per soal (keputusan HRD 23 Oktober 2026): benar abu tua, salah
 * rose-300 — fakta per soal, bukan penilaian kandidat — dan dilewati abu muda
 * BERGARIS. Pola ikut membedakan, bukan warna saja; tiap kotak juga punya
 * aria-label dan legendanya bertulisan.
 *
 * "Dilewati" = soal yang hangus jadi penanda saat PINDAH ditekan (label
 * `PINDAH` di rincian engine). "Tidak dicapai" = soal sesudah yang terakhir
 * dibuka kandidat; ia tidak dihitung apa pun, dan digambar terpisah.
 */
const BERGARIS = 'bg-[repeating-linear-gradient(45deg,theme(colors.zinc.100)_0_4px,theme(colors.zinc.300)_4px_8px)]';
const GAYA: Record<SoalKraepelin['status'], string> = {
  BENAR: 'border-zinc-600 bg-zinc-600 text-white',
  SALAH: 'border-rose-400 bg-rose-300 text-zinc-900',
  PINDAH: `border-zinc-200 ${BERGARIS} text-zinc-600`,
  RUSAK: 'border-amber-300 bg-amber-100 text-amber-800',
  TIDAK_DICAPAI: 'border-dashed border-zinc-300 bg-white text-zinc-400',
};
const KATA: Record<SoalKraepelin['status'], string> = {
  BENAR: 'Benar',
  SALAH: 'Salah',
  PINDAH: 'Dilewati saat pindah bagian',
  RUSAK: 'Soal rusak — tidak dinilai',
  TIDAK_DICAPAI: 'Tidak dicapai',
};

function LencanaStatus({ s }: { s: SoalKraepelin['status'] }) {
  return (
    <Lencana nada={s === 'SALAH' ? 'merah' : s === 'RUSAK' ? 'amber' : 'netral'} className={s === 'PINDAH' ? 'border border-dashed border-zinc-400' : ''}>
      {KATA[s]}
    </Lencana>
  );
}

function Contoh({ s, teks }: { s: SoalKraepelin['status']; teks: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-3.5 w-3.5 rounded border ${GAYA[s]}`} aria-hidden />
      {teks}
    </span>
  );
}

/** Kotak yang SAMA dengan yang dilihat kandidat — tanda garis bawah/atas digambar seperti runner. */
function KotakSoal({ s }: { s: SoalKraepelin }) {
  return (
    <table className="border-collapse border-2 border-zinc-700">
      <tbody>
        {s.kotak.map((baris, b) => (
          <tr key={b}>
            {baris.map((angka, k) => {
              const t = s.tanda[b]?.[k] ?? '.';
              return (
                <td key={k} className={`h-9 w-9 border border-zinc-300 text-center align-middle ${t === 'B' ? 'bg-zinc-100' : ''}`}>
                  <span
                    className={`font-mono text-[17px] leading-none text-tinta ${
                      t === 'B' ? 'border-b-2 border-tinta pb-0.5 font-bold' : t === 'A' ? 'border-t-2 border-tinta pt-0.5' : ''
                    }`}
                  >
                    {angka}
                  </span>
                  <span className="sr-only">{t === 'B' ? ' bergaris bawah' : t === 'A' ? ' bergaris atas' : ''}</span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const kunciTeks = (s: SoalKraepelin) =>
  s.suku && s.kunci !== null ? `${s.suku[0]} + ${s.suku[1]} = ${s.suku[0] + s.suku[1]} → ${s.kunci}` : '—';

export function JawabanKraepelin({
  data,
  hitungUlang,
  skor,
}: {
  data: DataKraepelin;
  hitungUlang: StatusHitungUlang;
  skor: { kecepatan: number | null; ketelitian: number | null; versiNorma: string | null };
}) {
  const soalPer = useMemo(() => new Map(data.soal.map((s) => [s.nomor, s])), [data.soal]);
  const pertamaSalah = data.soal.find((s) => s.status === 'SALAH')?.nomor ?? data.soal[0]?.nomor ?? 1;
  const [pilih, setPilih] = useState<number>(pertamaSalah);

  /**
   * Soal dibuat ulang dari BENIH (kotak tidak disimpan per sesi — keputusan
   * HRD 23 Oktober 2026; dijaga `cek:kraepelin-benih`). Kisinya hanya
   * ditampilkan kalau hitung ulangnya COCOK: kalau tidak, soal yang tergambar
   * belum terbukti sama dengan yang dilihat kandidat. Ringkasan tetap tampil.
   */
  if (data.versiSoal !== null && hitungUlang.status !== 'COCOK') {
    return (
      <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-isi text-zinc-700">
        Soal sesi ini tidak tersimpan — tidak bisa diaudit per soal. Soal Kraepelin disusun ulang dari benih, dan hitung ulang
        atas susunan itu {hitungUlang.status === 'TIDAK_COCOK' ? 'tidak cocok' : 'tidak bisa dijalankan'}, jadi kotak yang
        tergambar belum terbukti sama dengan yang dilihat kandidat. Ringkasannya tetap seperti tersimpan.
      </p>
    );
  }

  const hitung = (st: SoalKraepelin['status']) => data.soal.filter((s) => s.status === st).length;
  const terpilih = soalPer.get(pilih) ?? data.soal[0];
  const tidakDicapai = data.soal.filter((s) => s.status === 'TIDAK_DICAPAI');
  const masalah = data.soal.filter((s) => s.status === 'SALAH' || s.status === 'PINDAH' || s.status === 'RUSAK');
  const tertinggi = Math.max(1, ...data.segmen.map((g) => g.sampaiSoal - g.dariSoal + 1));
  const urutTerpilih = terpilih ? data.soal.findIndex((s) => s.nomor === terpilih.nomor) : -1;
  const segTerpilih = data.segmen.find((g) => g.nomor === terpilih?.bagian);

  return (
    <div className="space-y-4">
      <section className={`${KELAS_KARTU_JAWABAN} flex flex-wrap items-end gap-x-8 gap-y-3 px-5 py-4`} aria-label="Ringkas">
        {[
          ['Benar', hitung('BENAR')],
          ['Salah', hitung('SALAH')],
          ['Dilewati', hitung('PINDAH')],
          ['Tidak dicapai', tidakDicapai.length],
          ['Soal kandidat ini', data.jumlahSoal],
        ].map(([l, n]) => (
          <div key={l as string} className="flex flex-col gap-0.5">
            <span className={JUDUL_KECIL}>{l}</span>
            <b className="font-mono text-[22px] font-semibold tabular-nums text-tinta">{n}</b>
          </div>
        ))}
        <div className="ml-auto flex flex-col items-end gap-1 text-right">
          <span className="text-isi">
            Kecepatan <b>{skor.kecepatan ?? '—'}</b> / 7 · Ketelitian <b>{skor.ketelitian ?? '—'}</b> / 7
          </span>
          {skor.versiNorma && <span className="text-meta text-tinta-redup">{skor.versiNorma}</span>}
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <section className={`${KELAS_KARTU_JAWABAN} min-w-0 flex-[999_1_640px] space-y-4 px-5 py-4`} aria-labelledby="kisi-kraepelin">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h3 id="kisi-kraepelin" className="text-[15px] font-semibold text-tinta">
                {data.jumlahSoal} soal kandidat ini
              </h3>
              <p className="text-meta text-tinta-redup">
                {data.versiSoal
                  ? `Soal Kraepelin diacak per kandidat — dibuat ulang dari benih (pembuat soal ${data.versiSoal}), hitung ulangnya cocok.`
                  : 'Soal dari bank soal bersama (sesi sebelum pengacakan).'}{' '}
                Klik kotak untuk melihat soalnya.
              </p>
            </div>
            <div className="flex flex-wrap gap-3.5 text-meta text-zinc-700">
              <Contoh s="BENAR" teks="Benar" />
              <Contoh s="SALAH" teks="Salah" />
              <Contoh s="PINDAH" teks="Dilewati saat pindah bagian" />
              <Contoh s="TIDAK_DICAPAI" teks="Tidak dicapai" />
            </div>
          </div>

          {/* Per bagian = segmen antar PINDAH dari summary engine; panjangnya berbeda tiap bagian. */}
          <div>
            <p className={JUDUL_KECIL}>Per bagian</p>
            <div className="mt-2 overflow-x-auto">
              <div className="flex h-[130px] min-w-max items-end gap-1.5 border-b border-zinc-300 pl-1">
                {data.segmen.map((g) => {
                  const t = (n: number) => `${(n / tertinggi) * 120}px`;
                  return (
                    <div
                      key={g.nomor}
                      role="img"
                      aria-label={`Bagian ${g.nomor}: ${g.benar} benar, ${g.salah} salah, ${g.dilewati} dilewati`}
                      title={`Bagian ${g.nomor}: ${g.benar} benar · ${g.salah} salah · ${g.dilewati} dilewati`}
                      className="flex w-5 flex-col justify-end"
                    >
                      <div className={BERGARIS} style={{ height: t(g.dilewati) }} />
                      <div className="bg-rose-300" style={{ height: t(g.salah) }} />
                      <div className="rounded-t-sm bg-zinc-600" style={{ height: t(g.benar) }} />
                    </div>
                  );
                })}
              </div>
              <div className="flex min-w-max gap-1.5 pl-1 text-label tabular-nums text-tinta-redup">
                {data.segmen.map((g) => (
                  <span key={g.nomor} className="w-5 text-center">
                    {g.nomor}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            {data.segmen.map((g) => (
              <div key={g.nomor} className="grid grid-cols-[72px_minmax(0,1fr)_88px] items-start gap-2">
                <span className="pt-1.5 text-meta text-zinc-700">Bagian {g.nomor}</span>
                <div className="flex flex-wrap gap-1">
                  {data.soal
                    .filter((s) => s.bagian === g.nomor)
                    .map((s) => (
                      <button
                        key={s.nomor}
                        type="button"
                        onClick={() => setPilih(s.nomor)}
                        aria-label={`Soal ${s.nomor}, ${KATA[s.status]}`}
                        aria-pressed={s.nomor === pilih}
                        className={`flex h-[30px] w-[34px] items-center justify-center rounded-md border font-mono text-[11px] font-medium ${GAYA[s.status]} ${
                          s.nomor === pilih ? 'ring-2 ring-brand-600 ring-offset-2' : ''
                        }`}
                      >
                        {s.nomor}
                      </button>
                    ))}
                </div>
                <span className="pt-1.5 text-right text-meta tabular-nums text-tinta-redup" title="benar · salah · dilewati">
                  {g.benar} · {g.salah} · {g.dilewati}
                </span>
              </div>
            ))}
            {tidakDicapai.length > 0 && (
              <div className="grid grid-cols-[72px_minmax(0,1fr)_88px] items-start gap-2">
                <span className="pt-1.5 text-meta text-tinta-redup">Tidak dicapai</span>
                <div className="flex flex-wrap gap-1">
                  {tidakDicapai.map((s) => (
                    <button
                      key={s.nomor}
                      type="button"
                      onClick={() => setPilih(s.nomor)}
                      aria-label={`Soal ${s.nomor}, tidak dicapai`}
                      aria-pressed={s.nomor === pilih}
                      className={`flex h-[30px] w-[34px] items-center justify-center rounded-md border font-mono text-[11px] ${GAYA.TIDAK_DICAPAI} ${
                        s.nomor === pilih ? 'ring-2 ring-brand-600 ring-offset-2' : ''
                      }`}
                    >
                      {s.nomor}
                    </button>
                  ))}
                </div>
                <span className="pt-1.5 text-right text-meta text-tinta-redup">tidak dihitung</span>
              </div>
            )}
          </div>
        </section>

        {terpilih && (
          <aside className={`${KELAS_KARTU_JAWABAN} sticky top-0 min-w-0 flex-[1_1_340px] space-y-3.5 px-5 py-4`} aria-labelledby="soal-kraepelin">
            <div className="flex items-baseline justify-between gap-2">
              <h3 id="soal-kraepelin" className="text-[15px] font-semibold text-tinta">
                Soal {terpilih.nomor}
              </h3>
              <span className="text-meta text-tinta-redup">
                {segTerpilih
                  ? `Bagian ${segTerpilih.nomor} · soal ke-${terpilih.nomor - segTerpilih.dariSoal + 1} dari ${segTerpilih.sampaiSoal - segTerpilih.dariSoal + 1}`
                  : 'tidak dicapai'}
              </span>
            </div>
            <div className="space-y-1.5">
              <p className={JUDUL_KECIL}>Yang dilihat kandidat</p>
              {terpilih.kotak.length > 0 ? <KotakSoal s={terpilih} /> : <p className="text-meta text-amber-800">Kotak soal ini tidak terbaca.</p>}
              <p className="text-meta text-tinta-redup">Dua angka bergaris bawah dijumlahkan; yang bergaris atas pengecoh. Jawabannya angka terakhir.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5">
                <p className={JUDUL_KECIL}>Kunci</p>
                <p className="font-mono text-[16px] font-semibold text-tinta">{kunciTeks(terpilih)}</p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5">
                <p className={JUDUL_KECIL}>Jawaban kandidat</p>
                <p className="font-mono text-[16px] font-semibold text-tinta">
                  {terpilih.status === 'PINDAH' ? 'PINDAH' : terpilih.jawaban ?? '—'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <LencanaStatus s={terpilih.status} />
              <span className="text-meta text-tinta-redup">
                Jeda dari jawaban sebelumnya: {tulisJeda(terpilih.jedaMs)}
                {terpilih.terlambat && ' · tersimpan setelah waktu habis'}
              </span>
            </div>
            {terpilih.masalah && <p className="text-meta text-amber-800">{terpilih.masalah}</p>}
            <div className="flex gap-2">
              <Tombol varian="sekunder" disabled={urutTerpilih <= 0} onClick={() => setPilih(data.soal[urutTerpilih - 1].nomor)}>
                Soal sebelumnya
              </Tombol>
              <Tombol
                varian="sekunder"
                disabled={urutTerpilih < 0 || urutTerpilih >= data.soal.length - 1}
                onClick={() => setPilih(data.soal[urutTerpilih + 1].nomor)}
              >
                Soal berikutnya
              </Tombol>
            </div>
          </aside>
        )}
      </div>

      <section className={`${KELAS_KARTU_JAWABAN} overflow-hidden`} aria-labelledby="salah-dilewati">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-zinc-200 px-5 py-3.5">
          <h3 id="salah-dilewati" className="text-[15px] font-semibold text-tinta">
            Hanya salah &amp; dilewati{' '}
            <span className="text-meta font-normal text-tinta-redup">
              · {masalah.length} dari {data.jumlahSoal} soal
            </span>
          </h3>
          <span className="text-meta text-tinta-redup">Urut nomor soal</span>
        </div>
        <div className="max-h-[340px] overflow-auto">
          <table className={KELAS_TABEL.tabel}>
            <thead className="sticky top-0">
              <tr>
                {['No', 'Bagian', 'Angka bergaris', 'Kunci', 'Jawaban', 'Status', ''].map((h, i) => (
                  <th key={i} className={KELAS_TABEL.kepala}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {masalah.map((s) => (
                <tr key={s.nomor}>
                  <td className={`${KELAS_TABEL.sel} align-middle font-mono`}>{s.nomor}</td>
                  <td className={`${KELAS_TABEL.sel} align-middle`}>{s.bagian ?? '—'}</td>
                  <td className={`${KELAS_TABEL.sel} align-middle font-mono`}>{s.suku ? `${s.suku[0]} dan ${s.suku[1]}` : '—'}</td>
                  <td className={`${KELAS_TABEL.sel} align-middle font-mono`}>{s.kunci ?? '—'}</td>
                  <td className={`${KELAS_TABEL.sel} align-middle font-mono`}>{s.status === 'PINDAH' ? 'PINDAH' : s.jawaban ?? '—'}</td>
                  <td className={`${KELAS_TABEL.sel} align-middle`}>
                    <LencanaStatus s={s.status} />
                  </td>
                  <td className={`${KELAS_TABEL.sel} text-right align-middle`}>
                    <Tombol varian="sekunder" onClick={() => setPilih(s.nomor)}>
                      Lihat
                    </Tombol>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
