'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { IsiNorma } from '@/lib/norma';
import {
  DIMENSI_DISC,
  SKALA_KRAEPELIN,
  SPEK_TAFSIR,
  bacaBerkasTafsir,
  bandingkanTafsir,
  namaBerkasTafsir,
  periksaTafsir,
  type AturanDisc,
  type IsiTafsir,
  type IsiUntuk,
  type KodeTafsir,
} from '@/lib/tafsir';
import { NAMA_LINE, periksaAturanDisc, type HasilPeriksaAturan, type VektorDisc } from '@/lib/disc-aturan';
import { kategoriCfit } from '@/lib/cfit-kategori';
import { Kartu } from '../../../_ui/Kartu';
import { SaklarSegmen } from '../../../_ui/SaklarSegmen';
import { ChipSaring } from '../../../_ui/Chip';
import { KELAS_ISIAN, KELAS_LABEL, KELAS_TAUTAN } from '../../../_ui/Isian';
import { KELAS_TABEL } from '../../../_ui/Tabel';
import PenerapanPanel from './PenerapanPanel';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';

/**
 * Psikotes → Norma & tafsir: KALIMAT TAFSIR (`bagian="KALIMAT"`) dan ATURAN
 * PROFIL DISC (`bagian="ATURAN"`), 1 November 2026.
 *
 * Tiga hal yang jangan diubah tanpa membaca CLAUDE.md "Norma & tafsir berversi":
 *   - Pemeriksanya `periksaTafsir()` — SAMA dengan importer dan route; untuk
 *     aturan DISC juga `periksaAturanDisc()` atas kelas kombinasi skor dari
 *     server. Di sini ia menunjukkan masalahnya selagi diketik; route yang
 *     benar-benar menjaga.
 *   - Aturan DISC hanya bisa DIUBAH: tidak ada tombol tambah/hapus (K-P5).
 *   - Kalimat yang dikosongkan tidak diisi apa pun — pemeriksa menolaknya.
 *     Angka dan teks psikometri hanya dari dokumen HRD/psikolog.
 */

type Mode = 'SUNTING' | 'UNGGAH';
const salin = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Rapikan isian sebelum diperiksa & dikirim: spasi tepi, butir kosong, baris ganda. */
function rapikan(isi: IsiTafsir): IsiTafsir {
  const t = (s: string) => s.trim();
  const daftar = (a: string[]) => a.map(t).filter((x) => x !== '');
  switch (isi.kode) {
    case 'PAPI':
      return {
        ...isi,
        kelompok: isi.kelompok.map((k) => ({ nama: t(k.nama), deskripsi: t(k.deskripsi.replace(/\s*\n\s*/g, ' ')) })),
        faktor: isi.faktor.map((f) => ({
          ...f,
          nama: t(f.nama),
          kelompok: t(f.kelompok),
          // Keterangan PAPI disimpan SATU paragraf di berkasnya.
          keterangan: t(f.keterangan.replace(/\s*\n\s*/g, ' ')),
          artiRendah: daftar(f.artiRendah),
          artiTinggi: daftar(f.artiTinggi),
        })),
      };
    case 'BELBIN':
      return { ...isi, peran: isi.peran.map((p) => ({ ...p, nama: t(p.nama), kelebihan: daftar(p.kelebihan), kekurangan: daftar(p.kekurangan) })) };
    case 'DISC':
      return {
        ...isi,
        profil: isi.profil.map((p) => ({
          ...p,
          kodeDisc: t(p.kodeDisc),
          personality: t(p.personality),
          details: daftar(p.details),
          profesi: p.profesi && t(p.profesi) ? t(p.profesi).replace(/\n{3,}/g, '\n\n') : null,
          deskripsi: p.deskripsi && t(p.deskripsi) ? t(p.deskripsi).replace(/\n{3,}/g, '\n\n') : null,
        })),
      };
    case 'KRAEPELIN':
      return {
        ...isi,
        catatan: t(isi.catatan),
        kombinasi: isi.kombinasi.map((k) => ({
          ...k,
          judul: t(k.judul),
          profilUmum: t(k.profilUmum),
          polaKerja: t(k.polaKerja),
          implikasi: t(k.implikasi),
          rekomendasi: t(k.rekomendasi),
        })),
      };
    case 'CFIT':
      return {
        ...isi,
        catatan: daftar(isi.catatan),
        kategori: isi.kategori.map((k) => ({ ...k, rentang: t(k.rentang), label: t(k.label), interpretasi: t(k.interpretasi) })),
      };
  }
}

// ---------- isian kecil ----------

function Isian({
  label,
  nilai,
  asli,
  onUbah,
  baris = 1,
  disabled,
}: {
  label: string;
  nilai: string;
  asli: string;
  onUbah: (v: string) => void;
  baris?: number;
  disabled: boolean;
}) {
  const berubah = nilai.trim() !== asli.trim();
  const kelas = `${KELAS_ISIAN} mt-1 w-full ${berubah ? '!border-amber-500 !bg-amber-50' : ''}`;
  return (
    <label className="block">
      <span className={KELAS_LABEL}>{label}</span>
      {baris > 1 ? (
        <textarea value={nilai} rows={baris} disabled={disabled} onChange={(e) => onUbah(e.target.value)} className={kelas} />
      ) : (
        <input value={nilai} disabled={disabled} onChange={(e) => onUbah(e.target.value)} className={kelas} />
      )}
      {berubah && (
        <details className="mt-0.5 text-meta text-amber-800">
          <summary className="cursor-pointer">diubah — lihat semula</summary>
          <p className="whitespace-pre-wrap">{asli || '(kosong)'}</p>
        </details>
      )}
    </label>
  );
}

/** Daftar butir: satu baris = satu butir. */
function IsianDaftar(p: { label: string; nilai: string[]; asli: string[]; onUbah: (v: string[]) => void; disabled: boolean }) {
  return (
    <Isian
      label={`${p.label} · satu baris = satu butir`}
      nilai={p.nilai.join('\n')}
      asli={p.asli.join('\n')}
      onUbah={(v) => p.onUbah(v.split('\n'))}
      baris={Math.max(3, p.nilai.length + 1)}
      disabled={p.disabled}
    />
  );
}

const tanda = (s: string | undefined) => (s === '>0' ? '> 0' : '≤ 0');
const sebutAturan = (a: AturanDisc) =>
  DIMENSI_DISC.map((d) => `${d} ${tanda(a.signs[d])}`).join(' · ') +
  (a.order.length ? ` · ${a.order.map(([k, n]) => `${k} ≥ ${n}`).join(', ')}` : '');

/** "C≥D, I>=S" → pasangan urutan; null kalau ada yang tidak terbaca. */
function bacaUrutan(teks: string): [string, string][] | null {
  const bagian = teks.split(',').map((x) => x.trim()).filter(Boolean);
  const hasil: [string, string][] = [];
  for (const b of bagian) {
    const m = b.toUpperCase().match(/^([DISC])\s*(?:≥|>=)\s*([DISC])$/);
    if (!m) return null;
    hasil.push([m[1], m[2]]);
  }
  return hasil;
}
const tulisUrutan = (o: [string, string][]) => o.map(([k, n]) => `${k}≥${n}`).join(', ');

// ============================================================

export default function TafsirPanel({
  kode,
  bagian,
  aktif,
  isi,
  norma,
  bolehUbah,
  tes,
  tautanNorma,
}: {
  kode: KodeTafsir;
  bagian: 'KALIMAT' | 'ATURAN';
  aktif: { id: string; versi: number } | null;
  isi: IsiTafsir | null;
  norma: IsiNorma | null;
  bolehUbah: boolean;
  tes: { jenis: string; metodeScoring: string } | null;
  tautanNorma: string | null;
}) {
  const [mode, setMode] = useState<Mode>('SUNTING');
  const [draf, setDraf] = useState<IsiTafsir | null>(() => (isi ? salin(isi) : null));

  // ---------- unggah ----------
  const [berkasTeks, setBerkasTeks] = useState<Record<string, string>>({});
  const [berkasNama, setBerkasNama] = useState<Record<string, string>>({});
  const [galatBerkas, setGalatBerkas] = useState<string | null>(null);
  const hasilUnggah = useMemo(
    () => (Object.keys(berkasTeks).length === 0 ? null : bacaBerkasTafsir(kode, berkasTeks, isi)),
    [berkasTeks, kode, isi],
  );

  // ---------- aturan DISC: kelas kombinasi skor dari server ----------
  const [vektor, setVektor] = useState<VektorDisc[] | null>(null);
  const [galatVektor, setGalatVektor] = useState<string | null>(null);
  useEffect(() => {
    if (kode !== 'DISC' || !bolehUbah) return;
    let batal = false;
    void fetch('/api/hrd/psikotes/tafsir', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aksi: 'KOMBINASI_DISC' }),
    })
      .then(async (res) => {
        const d = (await res.json().catch(() => ({}))) as { vektor?: VektorDisc[]; message?: string };
        if (batal) return;
        if (res.ok && d.vektor) setVektor(d.vektor);
        else setGalatVektor(d.message ?? 'Kombinasi skor DISC tidak terbaca.');
      })
      .catch(() => !batal && setGalatVektor('Kombinasi skor DISC tidak terbaca.'));
    return () => {
      batal = true;
    };
  }, [kode, bolehUbah]);

  // ---------- calon & pemeriksaan ----------
  const calon: IsiTafsir | null = useMemo(
    () => (mode === 'SUNTING' ? (draf ? rapikan(draf) : null) : (hasilUnggah?.isi ?? null)),
    [mode, draf, hasilUnggah],
  );
  const periksa = useMemo(() => (calon ? periksaTafsir(calon) : null), [calon]);
  const perubahan = useMemo(() => (calon && isi ? bandingkanTafsir(isi, calon) : []), [calon, isi]);
  const aturanCek: HasilPeriksaAturan | null = useMemo(() => {
    if (kode !== 'DISC' || !vektor || isi?.kode !== 'DISC' || calon?.kode !== 'DISC') return null;
    if (JSON.stringify(isi.aturan) === JSON.stringify(calon.aturan)) return null;
    return periksaAturanDisc(isi.aturan, calon.aturan, vektor);
  }, [kode, vektor, isi, calon]);
  const [urutanTeks, setUrutanTeks] = useState<Record<number, string>>({});
  const urutanSalah = Object.entries(urutanTeks)
    .filter(([, t]) => bacaUrutan(t) === null)
    .map(([n]) => `Aturan ${n}: urutan tidak terbaca — tulis seperti "C≥D, I≥S".`);
  const masalah = [
    ...(mode === 'UNGGAH' ? (hasilUnggah?.masalah ?? []) : []),
    ...urutanSalah,
    ...(periksa?.masalah ?? []),
    ...(aturanCek?.masalah ?? []),
    ...(kode === 'DISC' && galatVektor && calon?.kode === 'DISC' && isi?.kode === 'DISC' && JSON.stringify(isi.aturan) !== JSON.stringify(calon.aturan)
      ? [`Perubahan aturan belum bisa diperiksa: ${galatVektor}`]
      : []),
  ];

  const draf_ =
    calon === null
      ? null
      : {
          kode,
          asal: mode === 'UNGGAH' ? 'UNGGAH' : 'LAYAR',
          dariVersiId: aktif?.id ?? null,
          ...(mode === 'UNGGAH' ? { berkas: berkasTeks } : { isi: calon }),
        };

  if (!isi || !draf) {
    return (
      <Kartu className="p-6 text-isi text-tinta-redup">
        Belum ada versi tafsir untuk tes ini. Versi pertama dibuat lewat <code>npm run tafsir:awal</code> (isi yang sudah
        dipakai hasil) atau <code>npm run import:tafsir</code> dari berkas di <code>prisma/data/</code>.
      </Kartu>
    );
  }

  const ubah = (f: (d: IsiTafsir) => void) =>
    setDraf((d) => {
      if (!d) return d;
      const x = salin(d);
      f(x);
      return x;
    });
  const mati = !bolehUbah;

  return (
    <div className="space-y-4">
      {bolehUbah && (
        <SaklarSegmen<Mode>
          label="Cara mengubah"
          nilai={mode}
          onPilih={setMode}
          pilihan={[
            { kunci: 'SUNTING', teks: bagian === 'ATURAN' ? 'Ubah aturan di layar' : 'Ubah kalimat di layar' },
            { kunci: 'UNGGAH', teks: 'Unggah berkas · format repo' },
          ]}
        />
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Kartu className="min-w-0 p-4">
          {mode === 'UNGGAH' && bolehUbah ? (
            <div className="space-y-3">
              <p className="text-isi text-tinta">
                Format berkas SAMA dengan berkas di repo:{' '}
                {SPEK_TAFSIR[kode].berkas.map((b) => (
                  <code key={b.id} className="mr-1">
                    {b.path}
                  </code>
                ))}
                {kode === 'DISC' && '— boleh salah satu saja; yang tidak diunggah disalin dari versi berlaku.'}
              </p>
              {SPEK_TAFSIR[kode].berkas.map((b) => (
                <label key={b.id} className="block">
                  <span className={KELAS_LABEL}>
                    {b.nama} · {namaBerkasTafsir(b)}
                  </span>
                  <input
                    type="file"
                    accept={b.path.endsWith('.json') ? '.json,application/json' : '.txt,text/plain'}
                    className="mt-1 block text-isi"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 500_000) {
                        setGalatBerkas(`${f.name} terlalu besar (maksimal 500 KB).`);
                        return;
                      }
                      const t = await f.text();
                      setGalatBerkas(null);
                      setBerkasTeks((s) => ({ ...s, [b.id]: t }));
                      setBerkasNama((s) => ({ ...s, [b.id]: f.name }));
                    }}
                  />
                  {berkasNama[b.id] && <span className="text-meta text-tinta-redup">terbaca: {berkasNama[b.id]}</span>}
                </label>
              ))}
              {galatBerkas && <p className="text-isi text-rose-700">{galatBerkas}</p>}
              <DaftarPerubahan perubahan={perubahan} versi={aktif?.versi ?? null} />
            </div>
          ) : (
            <>
              {kode === 'PAPI' && draf.kode === 'PAPI' && isi.kode === 'PAPI' && (
                <EditorPapi draf={draf} asli={isi} ubah={ubah} mati={mati} norma={norma} tautanNorma={tautanNorma} />
              )}
              {kode === 'BELBIN' && draf.kode === 'BELBIN' && isi.kode === 'BELBIN' && (
                <EditorBelbin draf={draf} asli={isi} ubah={ubah} mati={mati} />
              )}
              {kode === 'DISC' && draf.kode === 'DISC' && isi.kode === 'DISC' && bagian === 'KALIMAT' && (
                <EditorDiscProfil draf={draf} asli={isi} ubah={ubah} mati={mati} />
              )}
              {kode === 'DISC' && draf.kode === 'DISC' && isi.kode === 'DISC' && bagian === 'ATURAN' && (
                <EditorDiscAturan
                  draf={draf}
                  asli={isi}
                  ubah={ubah}
                  mati={mati}
                  urutanTeks={urutanTeks}
                  setUrutanTeks={setUrutanTeks}
                  cek={aturanCek}
                  memuat={bolehUbah && !vektor && !galatVektor}
                />
              )}
              {kode === 'KRAEPELIN' && draf.kode === 'KRAEPELIN' && isi.kode === 'KRAEPELIN' && (
                <EditorKraepelin draf={draf} asli={isi} ubah={ubah} mati={mati} norma={norma} tautanNorma={tautanNorma} />
              )}
              {kode === 'CFIT' && draf.kode === 'CFIT' && isi.kode === 'CFIT' && (
                <EditorCfit draf={draf} asli={isi} ubah={ubah} mati={mati} norma={norma} tautanNorma={tautanNorma} />
              )}
              {bolehUbah && perubahan.length > 0 && <DaftarPerubahan perubahan={perubahan} versi={aktif?.versi ?? null} />}
            </>
          )}
        </Kartu>

        <PenerapanPanel
          kode={kode}
          jenis="TAFSIR"
          versiAktif={aktif?.versi ?? null}
          endpoint="/api/hrd/psikotes/tafsir"
          draf={draf_}
          adaPerubahan={perubahan.length > 0}
          bolehUbah={bolehUbah}
          tes={tes}
          onTersimpan={() => {
            setBerkasTeks({});
            setBerkasNama({});
          }}
          pemeriksaan={
            !calon && (hasilUnggah?.masalah.length ?? 0) === 0
              ? null
              : {
                  masalah,
                  peringatan: [...(periksa?.peringatan ?? []), ...(aturanCek?.peringatan ?? [])],
                  ok:
                    kode === 'DISC' && aturanCek
                      ? 'Tidak ada kombinasi yang kehilangan profil, dan tidak ada tumpang tindih baru.'
                      : 'Tidak ada kalimat kosong untuk keadaan yang bisa terjadi; isi bisa ditulis kembali ke berkas repo.',
                  ringkas:
                    perubahan.length === 0
                      ? 'Belum ada yang diubah.'
                      : `${perubahan.length} isian berubah dari versi ${aktif?.versi ?? '—'}.` +
                        (aturanCek ? ` ${aturanCek.berubah.reduce((n, b) => n + b.jumlah, 0)} kombinasi jawaban berganti profil.` : ''),
                }
          }
        />
      </div>
    </div>
  );
}

function DaftarPerubahan({ perubahan, versi }: { perubahan: { letak: string; semula: string; menjadi: string }[]; versi: number | null }) {
  if (perubahan.length === 0) return null;
  return (
    <details className="mt-4" open={perubahan.length <= 5}>
      <summary className={`${KELAS_LABEL} cursor-pointer`}>
        {perubahan.length} perubahan dari versi {versi ?? '—'}
      </summary>
      <div className="mt-1 max-h-[360px] overflow-auto">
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
            {perubahan.slice(0, 200).map((p, i) => (
              <tr key={i}>
                <td className={`${KELAS_TABEL.sel} whitespace-nowrap`}>{p.letak}</td>
                <td className={`${KELAS_TABEL.sel} max-w-[360px] text-tinta-redup`}>{p.semula || '(kosong)'}</td>
                <td className={`${KELAS_TABEL.sel} max-w-[360px] bg-amber-50 font-semibold`}>{p.menjadi || '(kosong)'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

type PropEditor<K extends KodeTafsir> = {
  draf: IsiUntuk<K>;
  asli: IsiUntuk<K>;
  ubah: (f: (d: IsiTafsir) => void) => void;
  mati: boolean;
};

const TautanNorma = ({ href }: { href: string | null }) =>
  href ? (
    <Link href={href} className={KELAS_TAUTAN}>
      ubah di tab Norma
    </Link>
  ) : null;

// ---------- PAPI ----------

function EditorPapi({ draf, asli, ubah, mati, norma, tautanNorma }: PropEditor<'PAPI'> & { norma: IsiNorma | null; tautanNorma: string | null }) {
  const [kode, setKode] = useState(draf.faktor[0]?.kode ?? '');
  const i = draf.faktor.findIndex((f) => f.kode === kode);
  const f = draf.faktor[i];
  const a = asli.faktor.find((x) => x.kode === kode);
  const rentang = norma?.bentuk === 'RENTANG' ? norma.baris.filter((b) => b.dimensi === kode) : [];
  const ubahF = (g: (x: (typeof draf.faktor)[number]) => void) => ubah((d) => d.kode === 'PAPI' && g(d.faktor[i]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {draf.faktor.map((x) => {
          const beda = JSON.stringify(x) !== JSON.stringify(asli.faktor.find((y) => y.kode === x.kode));
          return (
            <ChipSaring key={x.kode} aktif={x.kode === kode} onClick={() => setKode(x.kode)}>
              {x.kode}
              {beda ? ' •' : ''}
            </ChipSaring>
          );
        })}
      </div>
      {f && a && (
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="min-w-0">
            <p className={KELAS_LABEL}>
              Rentang & butir tafsir (norma) · <TautanNorma href={tautanNorma} />
            </p>
            {rentang.length === 0 ? (
              <p className="mt-1 text-isi text-tinta-redup">Belum ada norma berlaku.</p>
            ) : (
              <table className={`${KELAS_TABEL.tabel} mt-1`}>
                <tbody>
                  {rentang.map((r, j) => (
                    <tr key={j}>
                      <td className={`${KELAS_TABEL.sel} whitespace-nowrap font-mono tabular-nums`}>
                        {r.min}–{r.max}
                      </td>
                      <td className={KELAS_TABEL.sel}>
                        <ul className="list-disc pl-4">
                          {(r.deskripsi ?? '')
                            .split('|')
                            .map((x) => x.trim())
                            .filter(Boolean)
                            .map((x, k) => (
                              <li key={k}>{x}</li>
                            ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="min-w-0 space-y-3">
            <p className={KELAS_LABEL}>Kalimat faktor {f.kode}</p>
            <Isian label="Nama faktor" nilai={f.nama} asli={a.nama} onUbah={(v) => ubahF((x) => (x.nama = v))} disabled={mati} />
            <label className="block">
              <span className={KELAS_LABEL}>Kelompok</span>
              <Pilihan
                value={f.kelompok}
                disabled={mati}
                onChange={(e) => ubahF((x) => (x.kelompok = e.target.value))}
                className={`${KELAS_ISIAN} mt-1 w-full`}
              >
                {draf.kelompok.map((k) => (
                  <option key={k.nama} value={k.nama}>
                    {k.nama}
                  </option>
                ))}
              </Pilihan>
            </label>
            <Isian label="Keterangan (satu paragraf)" nilai={f.keterangan} asli={a.keterangan} baris={4} onUbah={(v) => ubahF((x) => (x.keterangan = v))} disabled={mati} />
            <IsianDaftar label="Arti skor rendah" nilai={f.artiRendah} asli={a.artiRendah} onUbah={(v) => ubahF((x) => (x.artiRendah = v))} disabled={mati} />
            <IsianDaftar label="Arti skor tinggi" nilai={f.artiTinggi} asli={a.artiTinggi} onUbah={(v) => ubahF((x) => (x.artiTinggi = v))} disabled={mati} />
          </div>
        </div>
      )}
      <details>
        <summary className={`${KELAS_LABEL} cursor-pointer`}>Penjelasan {draf.kelompok.length} kelompok</summary>
        <div className="mt-2 space-y-3">
          {draf.kelompok.map((k, j) => (
            <Isian
              key={k.nama}
              label={k.nama}
              nilai={k.deskripsi}
              asli={asli.kelompok[j]?.deskripsi ?? ''}
              baris={3}
              onUbah={(v) => ubah((d) => d.kode === 'PAPI' && (d.kelompok[j].deskripsi = v))}
              disabled={mati}
            />
          ))}
        </div>
      </details>
    </div>
  );
}

// ---------- BELBIN ----------

function EditorBelbin({ draf, asli, ubah, mati }: PropEditor<'BELBIN'>) {
  const [kode, setKode] = useState(draf.peran[0]?.kode ?? '');
  const i = draf.peran.findIndex((p) => p.kode === kode);
  const p = draf.peran[i];
  const a = asli.peran.find((x) => x.kode === kode);
  const ubahP = (g: (x: (typeof draf.peran)[number]) => void) => ubah((d) => d.kode === 'BELBIN' && g(d.peran[i]));
  return (
    <div className="space-y-4">
      <p className="text-meta text-tinta-redup">Belbin dibaca di dalam diri satu orang (ipsatif) — tidak ada tabel norma.</p>
      <div className="flex flex-wrap gap-1.5">
        {draf.peran.map((x) => (
          <ChipSaring key={x.kode} aktif={x.kode === kode} onClick={() => setKode(x.kode)}>
            {x.kode} · {x.nama}
            {JSON.stringify(x) !== JSON.stringify(asli.peran.find((y) => y.kode === x.kode)) ? ' •' : ''}
          </ChipSaring>
        ))}
      </div>
      {p && a && (
        <div className="space-y-3">
          <Isian label="Nama peran" nilai={p.nama} asli={a.nama} onUbah={(v) => ubahP((x) => (x.nama = v))} disabled={mati} />
          <div className="grid gap-4 xl:grid-cols-2">
            <IsianDaftar label="Kelebihan" nilai={p.kelebihan} asli={a.kelebihan} onUbah={(v) => ubahP((x) => (x.kelebihan = v))} disabled={mati} />
            <IsianDaftar label="Kekurangan" nilai={p.kekurangan} asli={a.kekurangan} onUbah={(v) => ubahP((x) => (x.kekurangan = v))} disabled={mati} />
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- DISC: profil ----------

function EditorDiscProfil({ draf, asli, ubah, mati }: PropEditor<'DISC'>) {
  const [nomor, setNomor] = useState(1);
  const i = draf.profil.findIndex((p) => p.nomor === nomor);
  const p = draf.profil[i];
  const a = asli.profil.find((x) => x.nomor === nomor);
  const aturan = draf.aturan.find((x) => x.nomor === nomor);
  const ubahP = (g: (x: (typeof draf.profil)[number]) => void) => ubah((d) => d.kode === 'DISC' && g(d.profil[i]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1">
        {draf.profil.map((x) => (
          <ChipSaring key={x.nomor} aktif={x.nomor === nomor} onClick={() => setNomor(x.nomor)}>
            {x.nomor}
            {JSON.stringify(x) !== JSON.stringify(asli.profil.find((y) => y.nomor === x.nomor)) ? ' •' : ''}
          </ChipSaring>
        ))}
      </div>
      {p && a && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
          <div className="min-w-0">
            <p className={KELAS_LABEL}>Aturan No {nomor}</p>
            <p className="mt-1 font-mono text-isi">{aturan ? sebutAturan(aturan) : '—'}</p>
            <p className="mt-1 text-meta text-tinta-redup">Diubah di tab Aturan profil. Dibaca terhadap skor standar satu Line.</p>
          </div>
          <div className="min-w-0 space-y-3">
            <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-2">
              <Isian label="Kode DISC" nilai={p.kodeDisc} asli={a.kodeDisc} onUbah={(v) => ubahP((x) => (x.kodeDisc = v))} disabled={mati} />
              <Isian label="Nama profil (personality)" nilai={p.personality} asli={a.personality} onUbah={(v) => ubahP((x) => (x.personality = v))} disabled={mati} />
            </div>
            <IsianDaftar label="Details" nilai={p.details} asli={a.details} onUbah={(v) => ubahP((x) => (x.details = v))} disabled={mati} />
            <Isian label="Profesi yang sesuai" nilai={p.profesi ?? ''} asli={a.profesi ?? ''} baris={2} onUbah={(v) => ubahP((x) => (x.profesi = v))} disabled={mati} />
            <Isian label="Deskripsi kepribadian" nilai={p.deskripsi ?? ''} asli={a.deskripsi ?? ''} baris={6} onUbah={(v) => ubahP((x) => (x.deskripsi = v))} disabled={mati} />
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- DISC: aturan ----------

function EditorDiscAturan({
  draf,
  asli,
  ubah,
  mati,
  urutanTeks,
  setUrutanTeks,
  cek,
  memuat,
}: PropEditor<'DISC'> & {
  urutanTeks: Record<number, string>;
  setUrutanTeks: (f: (s: Record<number, string>) => Record<number, string>) => void;
  cek: HasilPeriksaAturan | null;
  memuat: boolean;
}) {
  return (
    <div className="space-y-4">
      <p className="max-w-baca text-isi text-tinta">
        {draf.aturan.length} aturan, dievaluasi berurutan terhadap skor standar satu Line; nomor pertama yang cocok jadi No Profil.
        Aturan hanya bisa <strong>diubah</strong> — tidak ditambah atau dibuang. Sebelum disimpan, setiap kombinasi jawaban yang
        bisa terjadi diperiksa: perubahan yang membuat kombinasi kehilangan profil, atau membuat dua aturan bentrok, ditolak.
      </p>
      {memuat && <p className="text-meta text-tinta-redup">Menyusun kombinasi skor dari bank soal & norma berlaku…</p>}
      <div className="max-h-[560px] overflow-auto">
        <table className={KELAS_TABEL.tabel}>
          <thead className="sticky top-0 z-10">
            <tr>
              {['No', ...DIMENSI_DISC, 'Urutan (kiri ≥ kanan)', 'Profil'].map((k) => (
                <th key={k} className={KELAS_TABEL.kepala}>
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {draf.aturan.map((a, i) => {
              const lama = asli.aturan[i];
              const teks = urutanTeks[a.nomor] ?? tulisUrutan(a.order);
              const urutanBeda = tulisUrutan(lama?.order ?? []) !== tulisUrutan(a.order) || bacaUrutan(teks) === null;
              return (
                <tr key={a.nomor}>
                  <td className={`${KELAS_TABEL.sel} tabular-nums`}>{a.nomor}</td>
                  {DIMENSI_DISC.map((d) => (
                    <td key={d} className={KELAS_TABEL.sel}>
                      <Pilihan
                        value={a.signs[d]}
                        disabled={mati}
                        aria-label={`Aturan ${a.nomor} tanda ${d}`}
                        onChange={(e) => ubah((x) => x.kode === 'DISC' && (x.aturan[i].signs[d] = e.target.value as '>0' | '<=0'))}
                        className={`${KELAS_ISIAN} ${lama?.signs[d] !== a.signs[d] ? '!border-amber-500 !bg-amber-50 font-semibold' : ''}`}
                      >
                        <option value=">0">&gt; 0</option>
                        <option value="<=0">≤ 0</option>
                      </Pilihan>
                    </td>
                  ))}
                  <td className={KELAS_TABEL.sel}>
                    <input
                      value={teks}
                      disabled={mati}
                      aria-label={`Aturan ${a.nomor} urutan`}
                      placeholder="—"
                      onChange={(e) => {
                        const v = e.target.value;
                        setUrutanTeks((s) => ({ ...s, [a.nomor]: v }));
                        const o = bacaUrutan(v);
                        if (o) ubah((x) => x.kode === 'DISC' && (x.aturan[i].order = o));
                      }}
                      className={`${KELAS_ISIAN} w-40 font-mono ${urutanBeda ? '!border-amber-500 !bg-amber-50' : ''}`}
                    />
                  </td>
                  <td className={`${KELAS_TABEL.sel} text-meta text-tinta-redup`}>
                    {draf.profil.find((p) => p.nomor === a.nomor)?.personality ?? '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {cek && (
        <div>
          <p className={KELAS_LABEL}>
            Kombinasi yang profilnya berubah ({cek.berubah.reduce((n, b) => n + b.jumlah, 0)} kombinasi jawaban dari{' '}
            {cek.diperiksa.P + cek.diperiksa.K + cek.diperiksa['-']} yang diperiksa)
          </p>
          {cek.berubah.length === 0 ? (
            <p className="mt-1 text-isi text-tinta-redup">Tidak ada No Profil yang berubah.</p>
          ) : (
            <table className={`${KELAS_TABEL.tabel} mt-1`}>
              <thead>
                <tr>
                  {['Line', 'Pola tanda', 'No Profil', 'Kombinasi', 'Contoh skor standar'].map((k) => (
                    <th key={k} className={KELAS_TABEL.kepala}>
                      {k}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cek.berubah.slice(0, 60).map((b, j) => (
                  <tr key={j}>
                    <td className={KELAS_TABEL.sel}>{NAMA_LINE[b.line]}</td>
                    <td className={`${KELAS_TABEL.sel} font-mono`}>{b.pola}</td>
                    <td className={`${KELAS_TABEL.sel} tabular-nums`}>
                      {b.dari} → <strong>{b.ke}</strong>
                    </td>
                    <td className={`${KELAS_TABEL.sel} tabular-nums`}>{b.jumlah}</td>
                    <td className={`${KELAS_TABEL.sel} font-mono tabular-nums`}>{b.contoh.skor.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- KRAEPELIN ----------

function EditorKraepelin({ draf, asli, ubah, mati, norma, tautanNorma }: PropEditor<'KRAEPELIN'> & { norma: IsiNorma | null; tautanNorma: string | null }) {
  const [pilih, setPilih] = useState<[number, number]>([7, 7]);
  const i = draf.kombinasi.findIndex((k) => k.ketelitian === pilih[0] && k.kecepatan === pilih[1]);
  const k = draf.kombinasi[i];
  const a = asli.kombinasi.find((x) => x.ketelitian === pilih[0] && x.kecepatan === pilih[1]);
  const ubahK = (g: (x: (typeof draf.kombinasi)[number]) => void) => ubah((d) => d.kode === 'KRAEPELIN' && g(d.kombinasi[i]));
  const rentangOf = (dim: string, skor: number) => {
    const r = norma?.bentuk === 'RENTANG' ? norma.baris.find((b) => b.dimensi === dim && b.skor === skor) : undefined;
    return r ? `${r.min}–${r.max === 999 ? '…' : r.max}` : '—';
  };
  const skala = Array.from({ length: SKALA_KRAEPELIN }, (_, j) => j + 1);
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="border-collapse text-meta">
          <thead>
            <tr>
              <th className="p-1 text-left text-tinta-redup">Ketelitian ↓ · Kecepatan →</th>
              {skala.map((c) => (
                <th key={c} className="p-1 text-center">
                  {c}
                  <div className="font-normal text-tinta-redup">{rentangOf('KECEPATAN', c)} benar</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...skala].reverse().map((t) => (
              <tr key={t}>
                <th className="p-1 text-left">
                  {t}
                  <span className="ml-1 font-normal text-tinta-redup">{rentangOf('KETELITIAN', t)} salah</span>
                </th>
                {skala.map((c) => {
                  const x = draf.kombinasi.find((y) => y.ketelitian === t && y.kecepatan === c);
                  const beda = JSON.stringify(x) !== JSON.stringify(asli.kombinasi.find((y) => y.ketelitian === t && y.kecepatan === c));
                  const aktif = pilih[0] === t && pilih[1] === c;
                  return (
                    <td key={c} className="p-0.5">
                      <button
                        type="button"
                        onClick={() => setPilih([t, c])}
                        title={x?.judul}
                        className={`h-12 w-24 overflow-hidden rounded-md border px-1 text-left text-[11px] leading-tight ${
                          aktif ? 'border-brand-600 bg-brand-50' : beda ? 'border-amber-500 bg-amber-50' : 'border-zinc-200 bg-white hover:bg-zinc-50'
                        }`}
                      >
                        {x?.judul ?? '—'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-meta text-tinta-redup">
        Rentang di kepala baris & kolom dari norma berlaku · <TautanNorma href={tautanNorma} />
      </p>
      {k && a && (
        <div className="space-y-3">
          <p className={KELAS_LABEL}>
            Ketelitian {k.ketelitian} × Kecepatan {k.kecepatan}
          </p>
          <Isian label="Judul" nilai={k.judul} asli={a.judul} onUbah={(v) => ubahK((x) => (x.judul = v))} disabled={mati} />
          <Isian label="Profil umum" nilai={k.profilUmum} asli={a.profilUmum} baris={4} onUbah={(v) => ubahK((x) => (x.profilUmum = v))} disabled={mati} />
          <Isian label="Pola kerja" nilai={k.polaKerja} asli={a.polaKerja} baris={3} onUbah={(v) => ubahK((x) => (x.polaKerja = v))} disabled={mati} />
          <Isian label="Implikasi terhadap pekerjaan" nilai={k.implikasi} asli={a.implikasi} baris={3} onUbah={(v) => ubahK((x) => (x.implikasi = v))} disabled={mati} />
          <Isian label="Rekomendasi untuk tim rekrutmen" nilai={k.rekomendasi} asli={a.rekomendasi} baris={3} onUbah={(v) => ubahK((x) => (x.rekomendasi = v))} disabled={mati} />
        </div>
      )}
      <Isian
        label="Catatan penting (tampil di bawah setiap interpretasi)"
        nilai={draf.catatan}
        asli={asli.catatan}
        baris={3}
        onUbah={(v) => ubah((d) => d.kode === 'KRAEPELIN' && (d.catatan = v))}
        disabled={mati}
      />

      {/* 9 pola & 4 hal (M3b, 24 Oktober 2026). Kalimatnya bisa disunting
          per kalimat, versi baru + alasan wajib seperti teks tafsir lain.
          RENTANG tiap pola TIDAK disunting di sini — ia data pencocok;
          pemeriksa versi menolak kalau ada kombinasi yang tidak tepat satu pola. */}
      {Array.isArray(draf.ringkasanPola) && draf.ringkasanPola.length > 0 && (
        <div className="space-y-3 border-t border-zinc-100 pt-3">
          <p className={KELAS_LABEL}>Ringkasan pola (tampil terlipat di layar HRD, tidak di /u)</p>
          <Isian
            label="Pengantar pola"
            nilai={draf.pengantarPola}
            asli={asli.pengantarPola}
            baris={2}
            onUbah={(v) => ubah((d) => d.kode === 'KRAEPELIN' && (d.pengantarPola = v))}
            disabled={mati}
          />
          {draf.ringkasanPola.map((p, j) => (
            <div key={j} className="space-y-2 rounded-lg border border-zinc-200 p-3">
              <p className="text-meta font-semibold text-tinta">{p.kombinasi}</p>
              <Isian
                label="Sebutan"
                nilai={p.sebutan}
                asli={asli.ringkasanPola[j]?.sebutan ?? ''}
                onUbah={(v) => ubah((d) => d.kode === 'KRAEPELIN' && (d.ringkasanPola[j].sebutan = v))}
                disabled={mati}
              />
              <Isian
                label="Interpretasi"
                nilai={p.interpretasi}
                asli={asli.ringkasanPola[j]?.interpretasi ?? ''}
                baris={3}
                onUbah={(v) => ubah((d) => d.kode === 'KRAEPELIN' && (d.ringkasanPola[j].interpretasi = v))}
                disabled={mati}
              />
            </div>
          ))}
        </div>
      )}
      {Array.isArray(draf.halDihindari) && draf.halDihindari.length > 0 && (
        <div className="space-y-3 border-t border-zinc-100 pt-3">
          <p className={KELAS_LABEL}>Hal yang perlu dihindari saat membaca hasil (tampil di layar HRD dan /u)</p>
          {draf.halDihindari.map((h, j) => (
            <Isian
              key={j}
              label={`Hal ${j + 1}`}
              nilai={h}
              asli={asli.halDihindari[j] ?? ''}
              baris={2}
              onUbah={(v) => ubah((d) => d.kode === 'KRAEPELIN' && (d.halDihindari[j] = v))}
              disabled={mati}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- CFIT ----------

/** "benar 20–27 → IQ 100–116, termasuk «di bawah IQ 55»" — baris norma yang jatuh ke satu kategori. */
function sebutJatuh(ikut: { min: number; max: number; skor: number | null; arah: string }[]): string {
  const tepat = ikut.filter((b) => b.arah === 'TEPAT' && b.skor !== null).map((b) => b.skor as number);
  const benar = `benar ${Math.min(...ikut.map((b) => b.min))}–${Math.max(...ikut.map((b) => b.max))}`;
  const iq = tepat.length ? ` → IQ ${Math.min(...tepat)}–${Math.max(...tepat)}` : '';
  const batas = ikut
    .filter((b) => b.arah !== 'TEPAT')
    .map((b) => `«${b.arah === 'DI_BAWAH' ? 'di bawah' : 'di atas'} IQ ${b.skor}»`);
  return benar + iq + (batas.length ? `, termasuk ${batas.join(', ')}` : '');
}

function EditorCfit({ draf, asli, ubah, mati, norma, tautanNorma }: PropEditor<'CFIT'> & { norma: IsiNorma | null; tautanNorma: string | null }) {
  // Baris norma (jumlah benar → IQ) yang jatuh ke tiap kategori draf — supaya
  // batas yang digeser langsung terlihat akibatnya.
  const baris = norma?.bentuk === 'RENTANG' ? norma.baris : [];
  const isiKini = rapikan(draf);
  const jatuh = (j: number) =>
    baris.filter((b) => {
      const kat =
        b.arah === 'DI_BAWAH'
          ? kategoriCfit(Number.NEGATIVE_INFINITY, isiKini as IsiUntuk<'CFIT'>)
          : b.arah === 'DI_ATAS'
            ? kategoriCfit(Number.POSITIVE_INFINITY, isiKini as IsiUntuk<'CFIT'>)
            : b.skor !== null
              ? kategoriCfit(b.skor, isiKini as IsiUntuk<'CFIT'>)
              : null;
      return kat === (isiKini as IsiUntuk<'CFIT'>).kategori[j];
    });
  return (
    <div className="space-y-4">
      <label className="block w-40">
        <span className={KELAS_LABEL}>Ambang IQ (ditulis "80/ambang")</span>
        <input
          type="number"
          value={draf.ambang}
          disabled={mati}
          onChange={(e) => ubah((d) => d.kode === 'CFIT' && (d.ambang = Number(e.target.value)))}
          className={`${KELAS_ISIAN} mt-1 w-full ${draf.ambang !== asli.ambang ? '!border-amber-500 !bg-amber-50' : ''}`}
        />
      </label>
      {draf.kategori.map((k, j) => {
        const a = asli.kategori[j];
        const ikut = jatuh(j);
        const ujung = j === draf.kategori.length - 1;
        return (
          <div key={j} className="grid gap-3 rounded-xl border border-zinc-200 p-3 xl:grid-cols-[220px_minmax(0,1fr)]">
            <div className="space-y-2">
              <label className="block">
                <span className={KELAS_LABEL}>Batas bawah IQ</span>
                <input
                  type="number"
                  value={k.batasBawah ?? ''}
                  disabled={mati || ujung}
                  placeholder={ujung ? 'sisanya' : ''}
                  onChange={(e) => ubah((d) => d.kode === 'CFIT' && (d.kategori[j].batasBawah = e.target.value === '' ? null : Number(e.target.value)))}
                  className={`${KELAS_ISIAN} mt-1 w-full ${k.batasBawah !== a?.batasBawah ? '!border-amber-500 !bg-amber-50' : ''}`}
                />
              </label>
              <p className="text-meta text-tinta-redup">
                Dari norma berlaku:{' '}
                {ikut.length === 0 ? 'tidak ada hasil yang jatuh ke sini' : sebutJatuh(ikut)}{' '}
                · <TautanNorma href={tautanNorma} />
              </p>
            </div>
            <div className="min-w-0 space-y-2">
              <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-2">
                <Isian label="Rentang" nilai={k.rentang} asli={a?.rentang ?? ''} onUbah={(v) => ubah((d) => d.kode === 'CFIT' && (d.kategori[j].rentang = v))} disabled={mati} />
                <Isian label="Sebutan" nilai={k.label} asli={a?.label ?? ''} onUbah={(v) => ubah((d) => d.kode === 'CFIT' && (d.kategori[j].label = v))} disabled={mati} />
              </div>
              <Isian label="Interpretasi" nilai={k.interpretasi} asli={a?.interpretasi ?? ''} baris={4} onUbah={(v) => ubah((d) => d.kode === 'CFIT' && (d.kategori[j].interpretasi = v))} disabled={mati} />
            </div>
          </div>
        );
      })}
      <IsianDaftar
        label="Catatan penting untuk pembaca hasil"
        nilai={draf.catatan}
        asli={asli.catatan}
        onUbah={(v) => ubah((d) => d.kode === 'CFIT' && (d.catatan = v))}
        disabled={mati}
      />
    </div>
  );
}
