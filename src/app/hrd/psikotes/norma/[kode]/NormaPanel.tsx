'use client';

import { useMemo, useState } from 'react';
import {
  ARAH_CFIT,
  SPEK_NORMA,
  bacaBerkasNorma,
  bandingkanNorma,
  namaBerkas,
  periksaNorma,
  type BarisRentang,
  type IsiNorma,
  type KodeNorma,
} from '@/lib/norma';
import { Kartu } from '../../../_ui/Kartu';
import { SaklarSegmen } from '../../../_ui/SaklarSegmen';
import { ChipSaring } from '../../../_ui/Chip';
import { KELAS_ISIAN, KELAS_LABEL } from '../../../_ui/Isian';
import { KELAS_TABEL } from '../../../_ui/Tabel';
import PenerapanPanel from './PenerapanPanel';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';

/**
 * Psikotes → Norma: UBAH SEL (perubahan kecil) dan UNGGAH BERKAS (perubahan
 * besar), Tahap H5 — mockup `PS-Norma`.
 *
 * Tiga hal yang jangan diubah tanpa membaca CLAUDE.md "Norma dari layar":
 *   - Pemeriksanya `periksaNorma()` — SAMA dengan importer dan route. Di sini ia
 *     menunjukkan masalahnya selagi diketik; route-nya yang benar-benar menjaga.
 *   - Unggah dibaca `bacaBerkasNorma()` untuk pratinjau, tapi yang dikirim
 *     TEKS berkasnya, dan server membacanya ulang sendiri.
 *   - Sel yang dikosongkan tetap kosong. Tidak ada yang mengisinya — angka
 *     hasil interpolasi adalah angka karangan.
 */

type Mode = 'SEL' | 'UNGGAH';
type DrafBaris = { min: string; max: string; skor: string; arah: string; deskripsi: string };

function teks(n: number | null | undefined): string {
  return n === null || n === undefined || Number.isNaN(n) ? '' : String(n);
}

/** Kotak kosong = bukan angka (ditolak pemeriksa), bukan nol. */
function angka(s: string): number {
  const t = s.trim();
  return t === '' ? Number.NaN : Number(t.replace(',', '.'));
}

function drafRentang(isi: IsiNorma | null): DrafBaris[] {
  if (!isi || isi.bentuk !== 'RENTANG') return [];
  return isi.baris.map((b) => ({
    min: teks(b.min),
    max: teks(b.max),
    skor: teks(b.skor),
    arah: b.arah,
    deskripsi: b.deskripsi ?? '',
  }));
}

function drafKisi(isi: IsiNorma | null): string[][][] {
  if (!isi || isi.bentuk !== 'KISI') return [];
  return isi.tabel.map((t) => t.sel.map((r) => r.map((v) => teks(v))));
}

const NAMA_DIMENSI: Record<string, string> = {
  KECEPATAN: 'Kecepatan · dari jumlah benar',
  KETELITIAN: 'Ketelitian · dari jumlah salah',
};

export default function NormaPanel({
  kode,
  aktif,
  isi,
  bolehUbah,
  tes,
}: {
  kode: KodeNorma;
  aktif: { id: string; versi: number } | null;
  isi: IsiNorma | null;
  bolehUbah: boolean;
  /** Untuk contoh lama vs baru — kartu hasil yang sama dengan halaman hasil. */
  tes: { jenis: string; metodeScoring: string } | null;
}) {
  const spek = SPEK_NORMA[kode];
  const [mode, setMode] = useState<Mode>('SEL');

  // ---------- ubah sel ----------
  const asliRentang = useMemo(() => drafRentang(isi), [isi]);
  const asliKisi = useMemo(() => drafKisi(isi), [isi]);
  const [rentang, setRentang] = useState<DrafBaris[]>(asliRentang);
  const [kisi, setKisi] = useState<string[][][]>(asliKisi);
  const dimensiDaftar = useMemo(
    () => (isi?.bentuk === 'RENTANG' ? [...new Set(isi.baris.map((b) => b.dimensi))] : []),
    [isi],
  );
  const [dimensi, setDimensi] = useState<string>(dimensiDaftar[0] ?? '');
  const [tabelKe, setTabelKe] = useState(0);

  const isiDraf: IsiNorma | null = useMemo(() => {
    if (!isi) return null;
    if (isi.bentuk === 'RENTANG') {
      const urutan = new Map<string, number>();
      return {
        bentuk: 'RENTANG',
        baris: isi.baris.map((b, i): BarisRentang => {
          const d = rentang[i];
          const ke = (urutan.get(b.dimensi) ?? 0) + 1;
          urutan.set(b.dimensi, ke);
          return {
            dimensi: b.dimensi,
            min: angka(d.min),
            max: angka(d.max),
            skor: kode === 'PAPI' ? null : angka(d.skor),
            arah: kode === 'CFIT' ? d.arah : 'TEPAT',
            deskripsi: kode === 'PAPI' ? d.deskripsi.trim() || null : null,
            asal: kode === 'CFIT' ? `Baris ${ke}` : `${b.dimensi} baris ${ke}`,
          };
        }),
      };
    }
    return {
      bentuk: 'KISI',
      tabel: isi.tabel.map((t, ti) => ({
        ...t,
        sel: t.sel.map((r, i) => r.map((_, j) => (kisi[ti][i][j].trim() === '' ? null : angka(kisi[ti][i][j])))),
      })),
    };
  }, [isi, rentang, kisi, kode]);

  const selBerubah = useMemo(() => {
    let n = 0;
    rentang.forEach((d, i) => {
      const a = asliRentang[i];
      (['min', 'max', 'skor', 'arah', 'deskripsi'] as const).forEach((k) => {
        if (d[k].trim() !== a[k].trim()) n++;
      });
    });
    kisi.forEach((t, ti) => t.forEach((r, i) => r.forEach((v, j) => v.trim() !== asliKisi[ti][i][j] && n++)));
    return n;
  }, [rentang, kisi, asliRentang, asliKisi]);

  // ---------- unggah ----------
  const [berkasTeks, setBerkasTeks] = useState<Record<string, string>>({});
  const [berkasNama, setBerkasNama] = useState<Record<string, string>>({});
  const [galat, setGalat] = useState<{ pesan: string; daftar: string[] } | null>(null);
  const hasilUnggah = useMemo(
    () => (Object.keys(berkasTeks).length === 0 ? null : bacaBerkasNorma(kode, berkasTeks, isi)),
    [berkasTeks, kode, isi],
  );
  const perubahanUnggah = useMemo(
    () => (hasilUnggah?.isi && isi ? bandingkanNorma(kode, isi, hasilUnggah.isi) : []),
    [hasilUnggah, isi, kode],
  );

  // ---------- pemeriksa ----------
  const calon: IsiNorma | null = mode === 'SEL' ? isiDraf : (hasilUnggah?.isi ?? null);
  const periksa = useMemo(() => (calon ? periksaNorma(kode, calon) : null), [calon, kode]);
  const masalahBerkas = mode === 'UNGGAH' ? (hasilUnggah?.masalah ?? []) : [];
  const masalah = [...masalahBerkas, ...(periksa?.masalah ?? [])];
  const adaPerubahan = mode === 'SEL' ? selBerubah > 0 : perubahanUnggah.length > 0;

  // ---------- calon versi baru (dikirim PenerapanPanel) ----------
  const draf =
    calon === null
      ? null
      : {
          kode,
          asal: mode === 'SEL' ? 'UBAH_SEL' : 'UNGGAH',
          dariVersiId: aktif?.id ?? null,
          ...(mode === 'SEL' ? { isi: calon } : { berkas: berkasTeks }),
        };

  // ---------- tampilan ----------
  if (!isi) {
    return (
      <Kartu className="p-6 text-isi text-tinta-redup">
        Belum ada versi norma yang berlaku untuk tes ini. Versi pertama dimasukkan lewat{' '}
        <code>npm run import:…</code> dari berkas di <code>prisma/data/</code>.
      </Kartu>
    );
  }

  const tampilBaris =
    isi.bentuk === 'RENTANG'
      ? isi.baris.map((b, i) => ({ b, i })).filter(({ b }) => dimensiDaftar.length <= 1 || b.dimensi === dimensi)
      : [];

  const kelasSel = (berubah: boolean) =>
    `${KELAS_ISIAN} w-full tabular-nums ${berubah ? '!border-amber-500 !bg-amber-50 font-semibold' : ''}`;

  return (
    <div className="space-y-4">
      {bolehUbah && (
        <SaklarSegmen<Mode>
          label="Cara mengubah norma"
          nilai={mode}
          onPilih={(m) => {
            setMode(m);
            setGalat(null);
          }}
          pilihan={[
            { kunci: 'SEL', teks: 'Ubah sel · perubahan kecil' },
            { kunci: 'UNGGAH', teks: 'Unggah berkas · perubahan besar' },
          ]}
        />
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Kartu className="p-4">
          {mode === 'SEL' || !bolehUbah ? (
            isi.bentuk === 'RENTANG' ? (
              <>
                {dimensiDaftar.length > 1 && (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {dimensiDaftar.map((d) => (
                      <ChipSaring key={d} aktif={d === dimensi} onClick={() => setDimensi(d)}>
                        {NAMA_DIMENSI[d] ?? d}
                      </ChipSaring>
                    ))}
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className={KELAS_TABEL.tabel}>
                    <thead>
                      <tr>
                        {(kode === 'KRAEPELIN'
                          ? ['Skor', 'Dari', 'Sampai']
                          : kode === 'CFIT'
                            ? ['Benar dari', 'Sampai', 'IQ', 'Arah']
                            : ['Skor dari', 'Sampai', 'Deskripsi hasil']
                        ).map((k) => (
                          <th key={k} className={KELAS_TABEL.kepala}>
                            {k}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tampilBaris.map(({ i }) => {
                        const d = rentang[i];
                        const a = asliRentang[i];
                        const ubah = (k: keyof DrafBaris, v: string) =>
                          setRentang((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
                        const sel = (k: keyof DrafBaris, lebar = 'w-24') => (
                          <td className={KELAS_TABEL.sel}>
                            <input
                              value={d[k]}
                              disabled={!bolehUbah}
                              inputMode="numeric"
                              aria-label={k}
                              onChange={(e) => ubah(k, e.target.value)}
                              className={`${kelasSel(d[k].trim() !== a[k].trim())} ${lebar}`}
                            />
                            {d[k].trim() !== a[k].trim() && (
                              <div className="mt-0.5 text-meta text-amber-700">semula {a[k] || '(kosong)'}</div>
                            )}
                          </td>
                        );
                        return (
                          <tr key={i}>
                            {kode === 'KRAEPELIN' && (
                              <>
                                {sel('skor', 'w-16')}
                                {sel('min')}
                                {sel('max')}
                              </>
                            )}
                            {kode === 'CFIT' && (
                              <>
                                {sel('min', 'w-20')}
                                {sel('max', 'w-20')}
                                {sel('skor', 'w-20')}
                                <td className={KELAS_TABEL.sel}>
                                  <Pilihan
                                    value={d.arah}
                                    disabled={!bolehUbah}
                                    onChange={(e) => ubah('arah', e.target.value)}
                                    className={kelasSel(d.arah !== a.arah)}
                                  >
                                    {ARAH_CFIT.map((x) => (
                                      <option key={x} value={x}>
                                        {x === 'TEPAT' ? 'tepat' : x === 'DI_BAWAH' ? 'di bawah (batas)' : 'di atas (batas)'}
                                      </option>
                                    ))}
                                  </Pilihan>
                                  {d.arah !== a.arah && <div className="mt-0.5 text-meta text-amber-700">semula {a.arah}</div>}
                                </td>
                              </>
                            )}
                            {kode === 'PAPI' && (
                              <>
                                {sel('min', 'w-16')}
                                {sel('max', 'w-16')}
                                <td className={KELAS_TABEL.sel}>
                                  <textarea
                                    value={d.deskripsi}
                                    disabled={!bolehUbah}
                                    rows={2}
                                    onChange={(e) => ubah('deskripsi', e.target.value)}
                                    className={`${kelasSel(d.deskripsi.trim() !== a.deskripsi.trim())} min-w-[320px]`}
                                  />
                                  {d.deskripsi.trim() !== a.deskripsi.trim() && (
                                    <div className="mt-0.5 text-meta text-amber-700">semula: {a.deskripsi || '(kosong)'}</div>
                                  )}
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-meta text-tinta-redup">
                  {kode === 'KRAEPELIN' && 'Angka terakhir 999 berarti "ke atas". '}
                  {kode === 'CFIT' &&
                    'Baris batas (di bawah / di atas) tidak menghasilkan angka IQ. Yang tersimpan keterangannya. '}
                  {/* Uji akhir 21 Nov 2026 (T01): cara mengubah hanya untuk yang boleh mengubah —
                      HRD baca-saja melihat sel terkunci, kalimat ini membuatnya mencari tombol yang tidak ada. */}
                  {bolehUbah &&
                    'Menambah atau membuang baris rentang dilakukan lewat unggah berkas. Sel yang diubah ditandai kuning beserta nilai semulanya.'}
                </p>
              </>
            ) : (
              <>
                <div className="mb-3">
                  <SaklarSegmen<string>
                    label="Tabel DISC"
                    nilai={String(tabelKe)}
                    onPilih={(k) => setTabelKe(Number(k))}
                    pilihan={isi.tabel.map((t, ti) => ({
                      kunci: String(ti),
                      teks: t.id === 'LINE12' ? 'Line 1 & 2 · per tally' : 'Line 3 · per selisih',
                    }))}
                  />
                </div>
                <div className="max-h-[560px] overflow-auto">
                  <table className={KELAS_TABEL.tabel}>
                    <thead className="sticky top-0 z-10">
                      <tr>
                        <th className={KELAS_TABEL.kepala}>{isi.tabel[tabelKe].kunciNama}</th>
                        {isi.tabel[tabelKe].kolom.map((k) => (
                          <th key={k.kepala} className={KELAS_TABEL.kepala}>
                            {k.kepala}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {isi.tabel[tabelKe].kunci.map((key, i) => (
                        <tr key={key}>
                          <td className={`${KELAS_TABEL.sel} font-mono tabular-nums`}>{key}</td>
                          {isi.tabel[tabelKe].kolom.map((k, j) => {
                            const v = kisi[tabelKe][i][j];
                            const a = asliKisi[tabelKe][i][j];
                            const berubah = v.trim() !== a;
                            return (
                              <td key={k.kepala} className="border-b border-zinc-100 px-1.5 py-1.5 align-top">
                                <input
                                  value={v}
                                  disabled={!bolehUbah}
                                  inputMode="decimal"
                                  aria-label={`${k.kepala} pada ${key}`}
                                  title={berubah ? `semula ${a || '(kosong)'}` : undefined}
                                  onChange={(e) =>
                                    setKisi((s) =>
                                      s.map((t, ti) =>
                                        ti !== tabelKe
                                          ? t
                                          : t.map((r, ri) => (ri !== i ? r : r.map((c, ci) => (ci === j ? e.target.value : c)))),
                                      ),
                                    )
                                  }
                                  className={`${kelasSel(berubah)} w-[72px]`}
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-meta text-tinta-redup">
                  Nilai di luar tabel memakai baris terdekat. Sel kosong tetap kosong, tidak diisi tebakan.
                </p>
              </>
            )
          ) : (
            <div className="space-y-3">
              <p className="text-isi text-tinta">
                Format berkasnya sama dengan berkas di repo:{' '}
                {spek.berkas.map((b) => (
                  <code key={b.id} className="mr-1">
                    {b.path}
                  </code>
                ))}
                {kode === 'DISC' && 'Boleh salah satu saja. Yang tidak diunggah disalin dari versi berlaku.'}
              </p>
              {spek.berkas.map((b) => (
                <label key={b.id} className="block">
                  <span className={KELAS_LABEL}>{namaBerkas(b)}</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="mt-1 block text-isi"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 300_000) {
                        setGalat({ pesan: `${f.name} terlalu besar (maksimal 300 KB).`, daftar: [] });
                        return;
                      }
                      const t = await f.text();
                      setGalat(null);
                      setBerkasTeks((s) => ({ ...s, [b.id]: t }));
                      setBerkasNama((s) => ({ ...s, [b.id]: f.name }));
                    }}
                  />
                  {berkasNama[b.id] && <span className="text-meta text-tinta-redup">terbaca: {berkasNama[b.id]}</span>}
                </label>
              ))}
              {galat && <p className="text-isi text-rose-700">{galat.pesan}</p>}

              {hasilUnggah?.isi && (
                <div>
                  <p className={KELAS_LABEL}>Perbedaan dengan versi {aktif?.versi}</p>
                  {perubahanUnggah.length === 0 ? (
                    <p className="mt-1 text-isi text-tinta-redup">
                      Isinya sama persis dengan versi yang berlaku. Tidak ada yang perlu disimpan.
                    </p>
                  ) : (
                    <div className="mt-1 max-h-[420px] overflow-auto">
                      <table className={KELAS_TABEL.tabel}>
                        <thead>
                          <tr>
                            {['Letak', 'Semula', 'Menjadi'].map((k) => (
                              <th key={k} className={KELAS_TABEL.kepala}>
                                {k}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {perubahanUnggah.slice(0, 300).map((p, i) => (
                            <tr key={i}>
                              <td className={KELAS_TABEL.sel}>{p.letak}</td>
                              <td className={`${KELAS_TABEL.sel} text-tinta-redup`}>{p.semula}</td>
                              <td className={`${KELAS_TABEL.sel} bg-amber-50 font-semibold`}>{p.menjadi}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {perubahanUnggah.length > 300 && (
                        <p className="mt-1 text-meta text-tinta-redup">dan {perubahanUnggah.length - 300} perubahan lagi.</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Kartu>

        <PenerapanPanel
          kode={kode}
          jenis="NORMA"
          versiAktif={aktif?.versi ?? null}
          endpoint="/api/hrd/psikotes/norma"
          draf={draf}
          adaPerubahan={adaPerubahan}
          bolehUbah={bolehUbah}
          tes={tes}
          onTersimpan={() => {
            setBerkasTeks({});
            setBerkasNama({});
          }}
          catatanHitungUlang={
            kode === 'CFIT' ? 'Jawaban lama bagian 2 yang hanya satu huruf tetap dihitung salah (aturan 2 September 2026).' : undefined
          }
          pemeriksaan={
            !calon && masalahBerkas.length === 0
              ? null
              : {
                  masalah,
                  peringatan: periksa?.peringatan ?? [],
                  ok:
                    kode === 'DISC'
                      ? 'Kunci urut satu-satu dan setiap kolom monoton.'
                      : 'Setiap angka punya tepat satu baris. Tidak berlubang dan tidak bertumpang tindih.',
                  ringkas:
                    mode === 'SEL'
                      ? selBerubah === 0
                        ? 'Belum ada sel yang diubah.'
                        : `${selBerubah} sel diubah.`
                      : calon
                        ? `${perubahanUnggah.length} perubahan dari versi ${aktif?.versi}.`
                        : '',
                }
          }
        />
      </div>
    </div>
  );
}
