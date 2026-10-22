'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ALASAN_MIN,
  ARAH_CFIT,
  SPEK_NORMA,
  bacaBerkasNorma,
  bandingkanNorma,
  namaBerkas,
  periksaAlasan,
  periksaNorma,
  type BarisRentang,
  type IsiNorma,
  bacaRentangHitungUlang,
  type KodeNorma,
} from '@/lib/norma';
import { Kartu } from '../../../_ui/Kartu';
import { Tombol } from '../../../_ui/Tombol';
import { SaklarSegmen } from '../../../_ui/SaklarSegmen';
import { ChipSaring } from '../../../_ui/Chip';
import { KELAS_ISIAN, KELAS_LABEL } from '../../../_ui/Isian';
import { KELAS_TABEL } from '../../../_ui/Tabel';
import { useTahanKeluar } from '../../../_ui/useTahanKeluar';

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
  hitung,
  jalan,
}: {
  kode: KodeNorma;
  aktif: { id: string; versi: number } | null;
  isi: IsiNorma | null;
  bolehUbah: boolean;
  hitung: { sisa: number; rumusLain: number; semuaRumusIni: number };
  /** Jalan hitung ulang yang belum selesai — dasar "Lanjutkan" (21 Oktober 2026). */
  jalan: {
    id: string;
    dari: string;
    sampai: string;
    perbaruiTerkirim: boolean;
    sisa: number;
    oleh: string;
  } | null;
}) {
  const router = useRouter();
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

  // ---------- simpan ----------
  const [alasan, setAlasan] = useState('');
  const [hitungUlang, setHitungUlang] = useState(false);
  /**
   * Hitung ulang hanya untuk hasil yang SELESAI DIKERJAKAN di rentang ini
   * (keputusan HRD 21 Oktober 2026), dan salinan yang sudah dikirim ke user
   * bawaannya TIDAK diubah — user tetap melihat versi saat dikirim.
   */
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState(() =>
    new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [perbaruiTerkirim, setPerbaruiTerkirim] = useState(false);
  const rentangHitung = bacaRentangHitungUlang(tglDari, tglSampai);
  const [pratinjau, setPratinjau] = useState<{
    jumlah: number;
    asal: { versi: number | null; jumlah: number }[];
    rumusLain: number;
    terkirim: number;
    user: { nama: string; email: string; jumlah: number }[];
  } | null>(null);
  useEffect(() => {
    if (!hitungUlang || !rentangHitung.ok || !bolehUbah) {
      setPratinjau(null);
      return;
    }
    let batal = false;
    void fetch('/api/hrd/psikotes/norma', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aksi: 'PRATINJAU_HITUNG_ULANG', kode, dari: tglDari, sampai: tglSampai, sebelumSimpan: true }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => !batal && setPratinjau(data))
      .catch(() => !batal && setPratinjau(null));
    return () => {
      batal = true;
    };
  }, [hitungUlang, tglDari, tglSampai, rentangHitung.ok, kode, bolehUbah]);
  const [sedang, setSedang] = useState(false);
  const [galat, setGalat] = useState<{ pesan: string; daftar: string[] } | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  const salahAlasan = periksaAlasan(alasan);
  const bisaSimpan =
    bolehUbah &&
    !!isi &&
    !sedang &&
    calon !== null &&
    masalah.length === 0 &&
    adaPerubahan &&
    !salahAlasan &&
    (!hitungUlang || rentangHitung.ok);

  async function simpan() {
    if (!bisaSimpan || !calon) return;
    setSedang(true);
    setGalat(null);
    setKabar(null);
    try {
      const res = await fetch('/api/hrd/psikotes/norma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aksi: 'SIMPAN',
          kode,
          asal: mode === 'SEL' ? 'UBAH_SEL' : 'UNGGAH',
          dariVersiId: aktif?.id ?? null,
          ...(mode === 'SEL' ? { isi: calon } : { berkas: berkasTeks }),
          alasan,
          hitungUlang,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        masalah?: string[];
        versi?: number;
      };
      if (!res.ok) {
        setGalat({ pesan: data.message ?? 'Gagal menyimpan.', daftar: data.masalah ?? [] });
        return;
      }
      setKabar(
        `Versi ${data.versi} tersimpan dan berlaku untuk perhitungan berikutnya. Versi ${aktif?.versi ?? '—'} ` +
          'tetap tersimpan — hasil lama tetap merujuknya.',
      );
      setAlasan('');
      setBerkasTeks({});
      setBerkasNama({});
      if (!hitungUlang) {
        router.refresh();
        return;
      }
      // Jalannya dicatat DULU (siapa, kapan, versi asal → baru, rentang,
      // pilihan hasil terkirim), baru dijalankan bertahap.
      const mulai = await fetch('/api/hrd/psikotes/norma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aksi: 'MULAI_HITUNG_ULANG',
          kode,
          dari: tglDari,
          sampai: tglSampai,
          perbaruiTerkirim,
        }),
      });
      const m = (await mulai.json().catch(() => ({}))) as { message?: string; jalanId?: string };
      if (!mulai.ok || !m.jalanId) {
        setGalat({ pesan: m.message ?? 'Versi baru tersimpan, tetapi hitung ulangnya gagal dimulai.', daftar: [] });
        router.refresh();
        return;
      }
      await jalankanHitungUlang(m.jalanId);
    } finally {
      setSedang(false);
    }
  }

  // ---------- hitung ulang bertahap ----------
  const [berjalan, setBerjalan] = useState(false);
  const [kemajuan, setKemajuan] = useState<{ diproses: number; gagal: string[]; selesai: boolean } | null>(null);
  const hentikan = useRef(false);
  useTahanKeluar(berjalan, 'Hitung ulang masih berjalan. Tinggalkan halaman ini? Sisanya bisa dilanjutkan nanti.');

  async function jalankanHitungUlang(jalanId: string) {
    setBerjalan(true);
    hentikan.current = false;
    let setelahId: string | null = null;
    let diproses = 0;
    const gagal: string[] = [];
    let selesai = false;
    setKemajuan({ diproses, gagal, selesai });
    try {
      // Batas putaran: `selesai` datang dari server; kalau suatu hari ia tidak
      // pernah datang, perulangan tanpa batas menghantam server terus-menerus.
      for (let putaran = 0; putaran < 2000 && !hentikan.current; putaran++) {
        const res = await fetch('/api/hrd/psikotes/norma', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ aksi: 'HITUNG_ULANG', kode, jalanId, setelahId }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          diproses?: number;
          gagal?: string[];
          setelahId?: string | null;
          selesai?: boolean;
        };
        if (!res.ok) {
          setGalat({ pesan: data.message ?? 'Hitung ulang terhenti.', daftar: [] });
          break;
        }
        diproses += data.diproses ?? 0;
        gagal.push(...(data.gagal ?? []));
        setelahId = data.setelahId ?? setelahId;
        selesai = data.selesai === true;
        setKemajuan({ diproses, gagal: [...gagal], selesai });
        if (selesai) break;
      }
    } finally {
      setBerjalan(false);
      router.refresh();
    }
  }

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

      {jalan && !berjalan && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-isi text-amber-900">
          <span>
            Hitung ulang ke versi {aktif?.versi} oleh {jalan.oleh} (selesai dikerjakan {jalan.dari} s.d.{' '}
            {jalan.sampai}) belum selesai — {jalan.sisa} hasil belum memakai norma ini. Hasil yang sudah dikirim
            ke user {jalan.perbaruiTerkirim ? 'ikut diperbarui' : 'tidak diubah'}.
          </span>
          {bolehUbah && (
            <Tombol varian="utama" onClick={() => jalankanHitungUlang(jalan.id)}>
              Lanjutkan hitung ulang
            </Tombol>
          )}
        </div>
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
                                  <select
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
                                  </select>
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
                    'Baris batas (di bawah / di atas) tidak menghasilkan angka IQ — yang tersimpan keterangannya. '}
                  Menambah atau membuang baris rentang dilakukan lewat unggah berkas. Sel yang diubah ditandai kuning
                  beserta nilai semulanya.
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
                  Baris pertama dan terakhir tiap tabel berlaku terbuka (nilai di luar tabel memakai baris terdekat).
                  Sel yang dikosongkan tetap kosong — skor standarnya tampil kosong beserta peringatan, tidak diisi
                  angka hasil interpolasi. Nilai semula terbaca saat kursor diarahkan ke sel kuning.
                </p>
              </>
            )
          ) : (
            <div className="space-y-3">
              <p className="text-isi text-tinta">
                Format berkas SAMA dengan berkas di repo:{' '}
                {spek.berkas.map((b) => (
                  <code key={b.id} className="mr-1">
                    {b.path}
                  </code>
                ))}
                {kode === 'DISC' && '— boleh salah satu saja; yang tidak diunggah disalin dari versi berlaku.'}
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

              {hasilUnggah?.isi && (
                <div>
                  <p className={KELAS_LABEL}>Perbedaan dengan versi {aktif?.versi}</p>
                  {perubahanUnggah.length === 0 ? (
                    <p className="mt-1 text-isi text-tinta-redup">
                      Isinya sama persis dengan versi yang berlaku — tidak ada yang perlu disimpan.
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

        {bolehUbah ? (
          <Kartu className="space-y-4 p-4 lg:sticky lg:top-[72px] lg:self-start">
            <div>
              <p className={KELAS_LABEL}>Pemeriksaan</p>
              {!calon && masalahBerkas.length === 0 ? (
                <p className="mt-1 text-isi text-tinta-redup">Pilih berkas untuk diperiksa.</p>
              ) : (
                <ul className="mt-1 space-y-1 text-isi">
                  {masalah.map((m, i) => (
                    <li key={i} className="text-rose-700">
                      ✗ {m}
                    </li>
                  ))}
                  {periksa?.peringatan.map((m, i) => (
                    <li key={`p${i}`} className="text-amber-800">
                      ⚠ {m}
                    </li>
                  ))}
                  {masalah.length === 0 && (
                    <li className="text-brand-700">
                      ✓{' '}
                      {kode === 'DISC'
                        ? 'Kunci urut satu-satu dan setiap kolom monoton.'
                        : 'Setiap angka punya tepat satu baris — tidak berlubang, tidak bertumpang tindih.'}
                    </li>
                  )}
                  <li className="text-tinta-redup">
                    {mode === 'SEL'
                      ? selBerubah === 0
                        ? 'Belum ada sel yang diubah.'
                        : `${selBerubah} sel diubah.`
                      : calon
                        ? `${perubahanUnggah.length} perubahan dari versi ${aktif?.versi}.`
                        : ''}
                  </li>
                </ul>
              )}
            </div>

            <label className="block">
              <span className={KELAS_LABEL}>Alasan perubahan *</span>
              <textarea
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                rows={3}
                placeholder="Misalnya: batas baru dari lembar psikolog 26 Oktober 2026"
                className={`${KELAS_ISIAN} mt-1 w-full`}
              />
              <span className="text-meta text-tinta-redup">Wajib, minimal {ALASAN_MIN} huruf. Tersimpan bersama versinya.</span>
            </label>

            <fieldset>
              <legend className={KELAS_LABEL}>Hasil yang sudah dihitung</legend>
              <div className="mt-1 space-y-1.5">
                {[
                  {
                    nilai: false,
                    judul: 'Tetap memakai versi lama',
                    ket:
                      'Hanya perhitungan berikutnya yang memakai norma baru. Tombol "Hitung ulang" di halaman hasil satu ' +
                      'kandidat tetap memakai norma yang berlaku.',
                  },
                  {
                    nilai: true,
                    judul: 'Hitung ulang hasil dalam rentang waktu',
                    ket:
                      'Hanya hasil yang selesai dikerjakan di rentang tanggal yang dipilih, bertahap dan bisa ' +
                      'dilanjutkan; skornya bisa berubah, versi lama tetap tersimpan dan angka sebelumnya dicatat.' +
                      (kode === 'CFIT'
                        ? ' Jawaban lama bagian 2 yang hanya satu huruf tetap dihitung salah (aturan 2 September 2026).'
                        : ''),
                  },
                ].map((o) => (
                  <label
                    key={String(o.nilai)}
                    className={`flex cursor-pointer gap-2.5 rounded-[10px] border px-3 py-2 text-isi ${
                      hitungUlang === o.nilai ? 'border-brand-600 bg-brand-50' : 'border-zinc-200'
                    }`}
                  >
                    <input
                      type="radio"
                      name="hitung-ulang"
                      checked={hitungUlang === o.nilai}
                      onChange={() => setHitungUlang(o.nilai)}
                      className="mt-1"
                    />
                    <span>
                      <span className="font-semibold">{o.judul}</span>
                      <span className="block text-meta text-tinta-redup">{o.ket}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {hitungUlang && (
              <div className="space-y-2 rounded-[10px] border border-zinc-200 p-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className={KELAS_LABEL}>Selesai dikerjakan dari</span>
                    <input
                      type="date"
                      value={tglDari}
                      onChange={(e) => setTglDari(e.target.value)}
                      className={`${KELAS_ISIAN} mt-1 w-full`}
                    />
                  </label>
                  <label className="block">
                    <span className={KELAS_LABEL}>sampai</span>
                    <input
                      type="date"
                      value={tglSampai}
                      onChange={(e) => setTglSampai(e.target.value)}
                      className={`${KELAS_ISIAN} mt-1 w-full`}
                    />
                  </label>
                </div>
                {!rentangHitung.ok && <p className="text-meta text-rose-700">{rentangHitung.alasan}</p>}

                <fieldset className="space-y-1">
                  <legend className={KELAS_LABEL}>Hasil yang sudah dikirim ke user</legend>
                  {[
                    {
                      nilai: false,
                      judul: 'Jangan ubah hasil yang sudah dikirim ke user',
                      ket: 'Halaman user tetap menampilkan versi saat dikirim; HRD melihat keduanya berdampingan.',
                    },
                    {
                      nilai: true,
                      judul: 'Perbarui juga hasil yang sudah dikirim ke user',
                      ket: 'Halaman user ikut menampilkan angka baru — tanpa surat pemberitahuan.',
                    },
                  ].map((o) => (
                    <label key={String(o.nilai)} className="flex cursor-pointer gap-2 text-isi">
                      <input
                        type="radio"
                        name="perbarui-terkirim"
                        checked={perbaruiTerkirim === o.nilai}
                        onChange={() => setPerbaruiTerkirim(o.nilai)}
                        className="mt-1"
                      />
                      <span>
                        <span className="font-semibold">{o.judul}</span>
                        <span className="block text-meta text-tinta-redup">{o.ket}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>

                {rentangHitung.ok && (
                  <div className="rounded-lg bg-zinc-50 p-2.5 text-meta text-tinta">
                    {pratinjau ? (
                      <>
                        <p>
                          <strong className="tabular-nums">{pratinjau.jumlah}</strong> hasil akan dihitung ulang
                          {pratinjau.asal.length > 0 &&
                            ` (dari ${pratinjau.asal
                              .map((a) => `${a.versi === null ? 'tanpa norma' : `v${a.versi}`}: ${a.jumlah}`)
                              .join(', ')})`}
                          .
                          {pratinjau.rumusLain > 0 && ` ${pratinjau.rumusLain} hasil berumus lain DILEWATI.`}
                        </p>
                        <p className="mt-1">
                          <strong className="tabular-nums">{pratinjau.terkirim}</strong> di antaranya sudah dikirim
                          ke user
                          {pratinjau.user.length > 0
                            ? `: ${pratinjau.user.map((u) => `${u.nama} (${u.jumlah})`).join(', ')}`
                            : ''}
                          {pratinjau.terkirim > 0 &&
                            (perbaruiTerkirim ? ' — halaman mereka IKUT berubah.' : ' — halaman mereka tidak berubah.')}
                        </p>
                      </>
                    ) : (
                      'Menghitung…'
                    )}
                  </div>
                )}
              </div>
            )}

            <div>
              <Tombol varian="utama" ukuran="sedang" className="w-full" disabled={!bisaSimpan} onClick={simpan}>
                {sedang ? 'Menyimpan…' : 'Simpan sebagai versi baru'}
              </Tombol>
              <p className="mt-1.5 text-meta text-tinta-redup">
                Versi lama tidak pernah dihapus — hasil lama tetap merujuknya.
                {salahAlasan && adaPerubahan && masalah.length === 0 && ` ${salahAlasan}`}
              </p>
            </div>

            {galat && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
                {galat.pesan}
                {galat.daftar.length > 0 && (
                  <ul className="mt-1 list-disc pl-5">
                    {galat.daftar.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {kabar && <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-isi text-brand-800">{kabar}</div>}
            {kemajuan && (
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-isi">
                {berjalan
                  ? `Menghitung ulang… ${kemajuan.diproses} hasil selesai.`
                  : kemajuan.selesai
                    ? `Hitung ulang selesai: ${kemajuan.diproses} hasil.`
                    : `Hitung ulang dihentikan setelah ${kemajuan.diproses} hasil — sisanya bisa dilanjutkan.`}
                {kemajuan.gagal.length > 0 && (
                  <p className="mt-1 text-rose-700">Gagal dihitung: {kemajuan.gagal.join(', ')}.</p>
                )}
                {berjalan && (
                  <Tombol className="mt-2" onClick={() => (hentikan.current = true)}>
                    Hentikan
                  </Tombol>
                )}
              </div>
            )}
          </Kartu>
        ) : (
          <Kartu className="p-4 text-isi text-tinta-redup lg:self-start">
            Hanya admin yang bisa mengubah norma dan mengunduh CSV-nya. Semua HRD boleh melihat setiap versinya.
          </Kartu>
        )}
      </div>
    </div>
  );
}
