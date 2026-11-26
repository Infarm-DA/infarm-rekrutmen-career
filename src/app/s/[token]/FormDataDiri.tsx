'use client';

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LogoKandidat } from '@/app/_ui/LogoKandidat';
import { useSiap } from '@/app/_ui/useSiap';
import {
  adalahJudul,
  bacaRentangRupiah,
  bacaRupiah,
  kelompokBerulang,
  langkahForm,
  NAMA_BULAN,
  NILAI_SETUJU,
  nomorPertanyaan,
  periksaIsianKandidat,
  TAHUN_BULAN_TAHUN,
  titikRibuan,
  tulisNilaiJawaban,
  tulisRupiahFormulir,
  type IsianKandidat,
  type MasalahIsian,
  type NilaiJawaban,
  type PilihanLowongan,
} from '@/lib/screening';
import { tampilBaris, tampilDatar } from '@/lib/syarat-tampil';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { KELAS_ISIAN_KANDIDAT } from '@/app/hrd/_ui/Isian';
import type { FormBagian, Pertanyaan } from './FormScreeningKandidat';

/**
 * Formulir data diri lengkap sebagaimana dilihat kandidat (26 November 2026),
 * mengikuti mockup F-01…F-09 (`formulir-data-diri-2026-11-26/mockup`).
 *
 * Dipakai DUA tempat, dan memang harus satu komponen: halaman kandidat `/s/`
 * (link jenis FORM) dan "Coba isi seperti kandidat" di penyunting HRD
 * (`alamat` kosong = simulasi, tanpa satu permintaan pun ke server). Prescreening
 * & tes teknis tetap memakai `FormScreeningKandidat`.
 *
 * Aturan tidak ditulis ulang di sini: tampil/sembunyi = `syarat-tampil.ts`,
 * pemeriksaan = `periksaIsianKandidat()` (sama dengan server), langkah =
 * `langkahForm()` (sub-bagian tidak memulai langkah baru).
 */

export type Paksa = 'hp' | 'laptop';

type Props = {
  /** Alamat kirim/simpan. Kosong = simulasi "Coba isi" (tidak ada yang terkirim). */
  alamat: string | null;
  forms: FormBagian[];
  isianBaku: { kunci: string; label: string }[];
  pilihan: PilihanLowongan;
  awal: { nama: string; email: string; jabatan: string; posisi: string; telepon?: string };
  /** Nama, email, WA sudah diisi kandidat di formulir tes — tidak ditanya ulang (T043). */
  sudahDiisiPertama?: boolean;
  sementara?: { isian: IsianKandidat; langkah: number } | null;
  /** Nilai awal dari formulir tes (`isiDariFormulirTes`), bertanda "dari formulir tes". */
  dariTes?: Record<string, NilaiJawaban>;
  berlakuSampai?: string | null;
  /** Jadwal interview untuk halaman Terima kasih, sudah ditulis WIB. */
  jadwal?: string | null;
  /** Coba isi: paksa tampilan HP/laptop (bingkai perangkat, bukan lebar jendela). */
  paksa?: Paksa;
  /** Coba isi: dipanggil saat "Kirim formulir" (isian sudah lolos pemeriksaan). */
  saatSimulasiKirim?: (isian: IsianKandidat) => void;
};

const kotak = `${KELAS_ISIAN_KANDIDAT} w-full`;
const kotakSalah = '!border-rose-500 !ring-2 !ring-rose-200';
const JEDA_SIMPAN_MS = 20_000;

/** Bentuk yang cukup selebar setengah kartu di laptop. */
function pendek(p: Pertanyaan): boolean {
  if (p.bentuk === 'PILIHAN_SATU') return !pakaiSegmen(p) || p.pilihan.join('').length <= 24;
  return ['TEKS_SINGKAT', 'ANGKA', 'TANGGAL', 'BULAN_TAHUN', 'EMAIL', 'TELEPON', 'RUPIAH', 'TAUTAN'].includes(p.bentuk);
}
/** Pilihan pendek (≤ 4) jadi tombol berjajar; selebihnya kotak pilihan. */
function pakaiSegmen(p: Pertanyaan): boolean {
  return p.bentuk === 'PILIHAN_SATU' && p.pilihan.length <= 4;
}
/** "Saudara kandung" → "Saudara": nama tiap baris kelompok berulang. */
function namaBaris(judul: string): string {
  const kata = judul.trim().split(/\s+/)[0] ?? 'Baris';
  return kata || 'Baris';
}
const kosong = (n: NilaiJawaban | undefined) =>
  n === null || n === undefined || (Array.isArray(n) ? n.length === 0 : n.trim() === '');

/** Nilai untuk ringkasan & ringkasan baris — tulisan yang dibaca orang. */
function tulisNilai(p: Pertanyaan, n: NilaiJawaban | undefined): string {
  return tulisNilaiJawaban(p.bentuk, n);
}

function jamSekarang(): string {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
}

export default function FormDataDiri({
  alamat,
  forms,
  isianBaku,
  pilihan,
  awal,
  sudahDiisiPertama = false,
  sementara = null,
  dariTes = {},
  berlakuSampai = null,
  jadwal = null,
  paksa,
  saatSimulasiKirim,
}: Props) {
  const siap = useSiap();
  const R = (otomatis: string, hp: string, laptop: string) => (paksa === 'hp' ? hp : paksa === 'laptop' ? laptop : otomatis);
  const grid2 = R('grid gap-x-3 sm:grid-cols-2', 'grid', 'grid grid-cols-2 gap-x-3');

  const s0 = sementara?.isian;
  const [nama, setNama] = useState(s0?.nama ?? awal.nama);
  const [email, setEmail] = useState(s0?.email ?? awal.email);
  const [telepon, setTelepon] = useState(s0?.telepon ?? awal.telepon ?? '');
  const jabatan = awal.jabatan;
  const posisi = awal.posisi;
  const [jawaban, setJawaban] = useState<Record<string, NilaiJawaban>>(() =>
    s0
      ? Object.fromEntries(s0.jawaban.filter((j) => j.baris === undefined).map((j) => [j.questionId, j.nilai]))
      : { ...dariTes },
  );
  const [baris, setBaris] = useState<Record<string, Record<string, NilaiJawaban>[]>>(() =>
    Object.fromEntries(
      (s0?.jawaban ?? [])
        .filter((j) => j.baris !== undefined)
        .map((j) => [j.questionId, (j.baris ?? []).map((b) => Object.fromEntries(b.map((x) => [x.questionId, x.nilai])))]),
    ),
  );
  /** Baris kelompok yang sedang terbuka (yang lain diringkas kalau lengkap). */
  const [terbuka, setTerbuka] = useState<Record<string, number>>({});
  const [masalah, setMasalah] = useState<MasalahIsian[]>([]);
  const [kabar, setKabar] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [selesai, setSelesai] = useState<string | null>(null);
  const [simpan, setSimpan] = useState<{ jam: string; gagal: boolean } | null>(null);

  const semua = useMemo(() => forms.flatMap((f) => f.pertanyaan), [forms]);
  const perId = useMemo(() => new Map(semua.map((p) => [p.id, p])), [semua]);
  const nomorPer = useMemo(() => {
    const n = nomorPertanyaan(semua);
    return new Map(semua.map((p, i) => [p.id, n[i]]));
  }, [semua]);
  const kelompok = useMemo(() => kelompokBerulang(semua), [semua]);
  const anggotaKelompok = useMemo(() => new Set([...kelompok.values()].flatMap((k) => k.anggota)), [kelompok]);

  /**
   * Langkah: `langkahForm()` per form. Langkah pertama yang kosong (form dibuka
   * judul) DIGABUNG ke langkah berikutnya, supaya isian baku tampil di langkah
   * "Data pribadi" — bukan langkah "Identitas" tersendiri (mockup F-01).
   */
  const langkah = useMemo(() => {
    const hasil: { judul: string; isi: Pertanyaan[] }[] = [];
    forms.forEach((f, fi) => {
      for (const l of langkahForm(f.pertanyaan)) {
        const isi = f.pertanyaan.slice(l.dari, l.sampai);
        const pertama = fi === 0 && l.dari === 0;
        if (isi.length === 0 && !pertama) continue;
        hasil.push({ judul: l.judul ?? f.judul, isi });
      }
    });
    if (hasil.length > 1 && hasil[0].isi.length === 0) hasil.shift();
    return hasil.length ? hasil : [{ judul: 'Data diri', isi: [] }];
  }, [forms]);
  const nLangkah = langkah.length;
  const PERIKSA = nLangkah; // indeks halaman Periksa ulang

  const [ke, setKe] = useState(() => Math.min(Math.max(sementara?.langkah ?? 0, 0), PERIKSA));
  const [dikunjungi, setDikunjungi] = useState(() => Math.min(Math.max(sementara?.langkah ?? 0, 0), PERIKSA));

  const isian: IsianKandidat = useMemo(() => {
    const datar = semua
      .filter((p) => !anggotaKelompok.has(p.id) && !kelompok.has(p.id))
      .map((p) => ({ questionId: p.id, nilai: jawaban[p.id] ?? null }));
    const berbaris = [...kelompok].map(([judulId, k]) => ({
      questionId: judulId,
      nilai: null,
      baris: (baris[judulId] ?? []).map((b) => k.anggota.map((id) => ({ questionId: id, nilai: b[id] ?? null }))),
    }));
    return { nama, email, jabatan, posisi, telepon, jawaban: [...datar, ...berbaris] };
  }, [nama, email, telepon, jabatan, posisi, jawaban, baris, semua, kelompok, anggotaKelompok]);

  const tampil = useMemo(() => tampilDatar(semua, new Map(Object.entries(jawaban))), [semua, jawaban]);

  const terbit = () =>
    semua.map((p) => ({
      id: p.id,
      label: p.label,
      bentuk: p.bentuk,
      pilihan: p.pilihan,
      wajib: p.wajib,
      berulang: p.berulang ?? false,
      maksBaris: p.maksBaris ?? null,
      syarat: p.syarat ?? null,
      subBagian: p.subBagian ?? false,
      hint: p.hint ?? null,
    }));

  const semuaMasalah = () => periksaIsianKandidat(terbit(), isian, { jabatan: [], posisi: [] }, { telepon: true });
  /** Nomor pertanyaan per langkah — saringan masalah satu langkah. */
  const nomorLangkah = (i: number) =>
    new Set(langkah[i].isi.map((p) => nomorPer.get(p.id) ?? null).filter((n): n is number => n !== null));
  const masalahLangkah = (i: number, daftar: MasalahIsian[]) => {
    const n = nomorLangkah(i);
    return daftar.filter((m) => (m.kunci !== null ? i === 0 : m.nomor !== null && n.has(m.nomor)));
  };

  // ---- simpan sementara: pindah langkah + otomatis 20 detik setelah ketikan terakhir ----
  async function simpanSementara(langkahKe: number) {
    if (!alamat) {
      setSimpan({ jam: jamSekarang(), gagal: false });
      return;
    }
    try {
      const res = await fetch(alamat, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'SIMPAN_SEMENTARA', langkah: Math.min(langkahKe, nLangkah - 1), isian }),
      });
      setSimpan({ jam: jamSekarang(), gagal: !res.ok });
    } catch {
      setSimpan({ jam: jamSekarang(), gagal: true });
    }
  }
  const awalRef = useRef(true);
  useEffect(() => {
    if (awalRef.current) {
      awalRef.current = false;
      return;
    }
    if (selesai) return;
    const t = setTimeout(() => void simpanSementara(ke), JEDA_SIMPAN_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isian]);

  function pindah(tujuan: number) {
    if (tujuan > ke && ke < PERIKSA) {
      const temuan = masalahLangkah(ke, semuaMasalah());
      setMasalah(temuan);
      if (temuan.length > 0 && tujuan === ke + 1) {
        setKabar('LANGKAH');
        return;
      }
    } else {
      setMasalah([]);
    }
    setKabar(null);
    setKe(tujuan);
    setDikunjungi((d) => Math.max(d, tujuan));
    void simpanSementara(tujuan);
    if (typeof window !== 'undefined' && !paksa) window.scrollTo({ top: 0 });
  }

  async function kirim() {
    const temuan = semuaMasalah();
    if (temuan.length > 0) {
      setMasalah(temuan);
      return;
    }
    if (!alamat) {
      saatSimulasiKirim?.(isian);
      return;
    }
    setSibuk(true);
    setKabar(null);
    try {
      const res = await fetch(alamat, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'SETUJU', ...isian }),
      });
      const out = await res.json().catch(() => null);
      if (!res.ok) {
        setMasalah(out?.masalah ?? []);
        setKabar(out?.message ?? 'Formulir belum terkirim. Tekan tombolnya sekali lagi.');
        return;
      }
      setSelesai(
        new Date().toLocaleString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Jakarta',
        }),
      );
    } catch {
      setKabar('Sambungan terputus, formulir belum terkirim. Periksa internet Bapak/Ibu, lalu coba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  // ---- pesan galat ----
  const pesanDatar = (p: Pertanyaan) => {
    const n = nomorPer.get(p.id) ?? null;
    return masalah.find((m) => m.kunci === null && m.nomor === n && !/^Baris \d+: /.test(m.pesan))?.pesan ?? null;
  };
  const pesanBaris = (p: Pertanyaan, b: number) => {
    const n = nomorPer.get(p.id) ?? null;
    const awalan = `Baris ${b + 1}: `;
    const m = masalah.find((x) => x.kunci === null && x.nomor === n && x.pesan.startsWith(awalan));
    return m ? m.pesan.slice(awalan.length) : null;
  };
  const pesanBaku = (kunci: string) => masalah.find((m) => m.kunci === kunci)?.pesan ?? null;
  const labelBaku = (kunci: string, bawaan: string) => isianBaku.find((i) => i.kunci === kunci)?.label ?? bawaan;

  /** Nama isian yang bermasalah — kotak ringkasan galat di bawah langkah. */
  const namaBermasalah = useMemo(() => {
    const daftar: string[] = [];
    for (const m of masalah) {
      let nm: string | null = null;
      if (m.kunci === 'nama') nm = labelBaku('nama', 'Nama lengkap');
      else if (m.kunci === 'email') nm = labelBaku('email', 'Alamat email');
      else if (m.kunci === 'telepon') nm = labelBaku('telepon', 'Nomor WhatsApp');
      else if (m.nomor !== null) {
        const p = semua.find((q) => nomorPer.get(q.id) === m.nomor);
        nm = p ? p.label : null;
      }
      if (nm && !daftar.includes(nm)) daftar.push(nm);
    }
    return daftar;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [masalah, semua, nomorPer]);

  const ubah = (id: string, nilai: NilaiJawaban) => setJawaban((x) => ({ ...x, [id]: nilai }));

  // ================= tampilan =================

  if (selesai) {
    const jk = semua.find((p) => p.label.trim().toLowerCase() === 'jenis kelamin');
    const nilaiJk = jk ? jawaban[jk.id] : null;
    const sapaan = nilaiJk === 'Perempuan' ? 'Ibu' : nilaiJk === 'Laki-laki' ? 'Bapak' : 'Bapak/Ibu';
    const panggil = semua.find((p) => p.label.trim().toLowerCase() === 'nama panggilan');
    const namaSapa = (panggil && typeof jawaban[panggil.id] === 'string' && (jawaban[panggil.id] as string).trim()) || nama;
    return (
      <main className="mx-auto flex min-h-screen max-w-[560px] items-center p-4 sm:p-6">
        <div className="w-full rounded-xl border border-zinc-100 bg-white p-6 text-center shadow-kartu sm:p-9">
          <div className="mx-auto mb-3.5 grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-[28px] font-bold text-brand-600">✓</div>
          <h1 className="text-[20px] font-bold text-tinta">
            Terima kasih, {sapaan} {namaSapa}
          </h1>
          <p className="mt-2 text-dasar text-tinta-redup">
            Formulir data diri sudah kami terima pada <strong className="text-tinta">{selesai} WIB</strong>.
          </p>
          {jadwal && (
            <div className="mt-[18px] rounded-[10px] border border-zinc-200 p-3.5 text-left">
              <p className="text-label font-semibold uppercase tracking-label text-soil">Jadwal interview</p>
              <p className="mt-2 text-dasar text-tinta">{jadwal}</p>
              <p className="mt-1 text-meta text-tinta-redup">Rincian lokasi ada di email/WhatsApp undangan.</p>
            </div>
          )}
          <p className="mt-3.5 text-meta text-tinta-redup">
            Jawaban tidak bisa diubah lagi lewat link ini. Bila ada data yang keliru, mohon sampaikan saat interview atau
            balas pesan undangan.
          </p>
        </div>
      </main>
    );
  }

  const isiLangkah = ke < PERIKSA ? langkah[ke] : null;
  const pct = (Math.min(ke + 1, nLangkah) / nLangkah) * 100;

  /** Satu isian (bukan judul) di luar kelompok. */
  const isianDatar = (p: Pertanyaan) => (
    <Isian
      key={p.id}
      p={p}
      nilai={jawaban[p.id] ?? null}
      ubah={(n) => ubah(p.id, n)}
      salah={pesanDatar(p)}
      tag={p.id in dariTes && !kosong(dariTes[p.id]) && jawaban[p.id] === dariTes[p.id] ? 'dari formulir tes' : null}
      R={R}
    />
  );

  /** Susun isian datar jadi blok: "Jika …" (garis hijau) + pasangan pendek di laptop. */
  const susun = (daftar: Pertanyaan[], gambar: (p: Pertanyaan) => React.ReactNode) => {
    const blok: { pemicu: string | null; isi: Pertanyaan[] }[] = [];
    for (const p of daftar) {
      const pm = p.syarat?.pemicuId ?? null;
      const akhir = blok[blok.length - 1];
      if (akhir && akhir.pemicu === pm) akhir.isi.push(p);
      else blok.push({ pemicu: pm, isi: [p] });
    }
    return blok.map((b, i) => {
      const baris: Pertanyaan[][] = [];
      for (const p of b.isi) {
        const akhir = baris[baris.length - 1];
        if (pendek(p) && akhir && akhir.length === 1 && pendek(akhir[0])) akhir.push(p);
        else baris.push([p]);
      }
      const isi = baris.map((r, j) =>
        r.length === 2 ? (
          <div key={j} className={grid2}>
            {r.map(gambar)}
          </div>
        ) : (
          <Fragment key={j}>{gambar(r[0])}</Fragment>
        ),
      );
      return b.pemicu ? (
        <div key={i} className="mb-3.5 border-l-[3px] border-brand-300 pl-3">
          {isi}
        </div>
      ) : (
        <Fragment key={i}>{isi}</Fragment>
      );
    });
  };

  /** Isi satu langkah: judul langkah (keterangannya saja), sub-bagian, kelompok, isian. */
  const gambarLangkah = (isi: Pertanyaan[]) => {
    const keluar: React.ReactNode[] = [];
    let tunda: Pertanyaan[] = [];
    const lepas = () => {
      if (tunda.length) keluar.push(<Fragment key={`d${keluar.length}`}>{susun(tunda, isianDatar)}</Fragment>);
      tunda = [];
    };
    for (let i = 0; i < isi.length; i++) {
      const p = isi[i];
      if (anggotaKelompok.has(p.id)) continue;
      if (!tampil.has(p.id)) continue;
      if (adalahJudul(p.bentuk)) {
        lepas();
        if (!p.subBagian) {
          if (p.hint) keluar.push(<p key={p.id} className="mb-3 mt-[18px] text-meta text-tinta-redup">{p.hint}</p>);
          continue;
        }
        const k = kelompok.get(p.id);
        const tagSyarat = p.syarat ? `muncul karena ${(perId.get(p.syarat.pemicuId)?.label ?? '').toLowerCase()}: ${tulisNilai(perId.get(p.syarat.pemicuId)!, jawaban[p.syarat.pemicuId])}` : null;
        keluar.push(
          <section key={p.id} className="mt-[22px]">
            <h2 className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-tinta">
              {p.label}
              {tagSyarat && <Tag>{tagSyarat}</Tag>}
            </h2>
            {p.hint && <p className="mb-3 mt-0.5 text-meta text-tinta-redup">{p.hint}</p>}
            {!p.hint && <div className="mb-3" />}
            {k && (
              <Kelompok
                judul={p}
                k={k}
                perId={perId}
                isi={baris[p.id] ?? []}
                setIsi={(rows) => setBaris((x) => ({ ...x, [p.id]: rows }))}
                terbuka={terbuka[p.id]}
                setTerbuka={(n) => setTerbuka((x) => ({ ...x, [p.id]: n }))}
                tampil={tampil}
                pesanBaris={pesanBaris}
                pesanKelompok={() => {
                  const nomor = nomorPer.get(k.anggota[0]) ?? null;
                  return masalah.find((m) => m.kunci === null && m.nomor === nomor && !/^Baris \d+: /.test(m.pesan))?.pesan ?? null;
                }}
                susun={susun}
                R={R}
              />
            )}
          </section>,
        );
        continue;
      }
      tunda.push(p);
    }
    lepas();
    return keluar;
  };

  const masalahPeriksa = ke === PERIKSA ? semuaMasalah() : [];

  return (
    <main className={R('mx-auto w-full max-w-[960px] p-3 sm:p-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-6', 'w-full p-3', 'mx-auto grid w-full max-w-[960px] grid-cols-[220px_minmax(0,1fr)] items-start gap-6 p-6')}>
      {/* Daftar langkah — laptop saja. Langkah yang sudah dikunjungi bisa diklik. */}
      <aside className={R('hidden lg:sticky lg:top-6 lg:block', 'hidden', 'sticky top-6 block') + ' rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu'}>
        <LogoKandidat />
        <ol className="mt-3.5 space-y-0.5">
          {[...langkah.map((l) => l.judul), 'Periksa ulang'].map((j, i) => {
            const lewat = i < ke;
            const kini = i === ke;
            const bisa = i <= dikunjungi && !kini && siap;
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={!bisa}
                  onClick={() => pindah(i)}
                  className={`flex w-full items-center gap-2 rounded-lg p-1.5 text-left text-isi ${
                    kini ? 'bg-brand-100 font-semibold text-brand-800' : lewat || i <= dikunjungi ? 'text-tinta hover:bg-zinc-50' : 'text-tinta-redup'
                  }`}
                >
                  <span
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] ${
                      kini ? 'border-brand-600 bg-brand-600 text-white' : lewat || (i < dikunjungi) ? 'border-brand-200 bg-brand-100 text-brand-800' : 'border-zinc-300'
                    }`}
                  >
                    {i === nLangkah ? '✓' : lewat || i < dikunjungi ? '✓' : i + 1}
                  </span>
                  {j}
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-3 border-t border-zinc-100 pt-2.5 text-meta text-tinta-redup">
          {posisi && (
            <>
              Posisi: <b className="text-zinc-700">{[jabatan, posisi].filter(Boolean).join(' ')}</b>
              <br />
            </>
          )}
          {berlakuSampai && <>Link berlaku sampai {berlakuSampai}</>}
        </div>
      </aside>

      <div className={`rounded-xl border border-zinc-100 bg-white shadow-kartu ${R('p-4 sm:p-6', 'p-4', 'p-6')}`}>
        <h1 className="text-judul-modal font-bold text-tinta">Formulir data diri lengkap</h1>
        <p className="mt-1 text-dasar text-tinta-redup">
          Mohon diisi sebelum interview berlangsung. Bapak/Ibu boleh berhenti dan melanjutkan kapan saja lewat link yang
          sama.
        </p>
        <div className="mt-3.5 flex flex-wrap justify-between gap-2 text-label font-semibold uppercase tracking-label text-soil">
          <span>{ke < PERIKSA ? `Langkah ${ke + 1} dari ${nLangkah} · ${langkah[ke].judul}` : 'Periksa ulang sebelum dikirim'}</span>
          {simpan && (
            <span className={`font-medium normal-case tracking-normal ${simpan.gagal ? 'text-rose-700' : 'text-brand-800'}`}>
              {simpan.gagal ? `Belum tersimpan · ${simpan.jam} — periksa internet` : `✓ Tersimpan otomatis · ${simpan.jam}`}
            </span>
          )}
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
          <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
        </div>

        <fieldset disabled={!siap || sibuk} className="min-w-0">
          {isiLangkah && (
            <>
              {ke === 0 && (
                <section className="mt-[22px]">
                  <h2 className="text-[15px] font-bold text-tinta">Posisi & identitas</h2>
                  <p className="mb-3 mt-0.5 text-meta text-tinta-redup">
                    Sebagian sudah terisi dari lamaran Bapak/Ibu. Mohon periksa dan perbaiki bila keliru.
                  </p>
                  {posisi && (
                    <Kolom label="Posisi yang dilamar" wajib tag="terkunci" keteranganBawah="Ditetapkan tim rekrutmen. Bila keliru, mohon hubungi kami sebelum mengisi.">
                      <input value={[jabatan, posisi].filter(Boolean).join(' ')} readOnly className={`${kotak} bg-zinc-50 text-zinc-700`} />
                    </Kolom>
                  )}
                  {sudahDiisiPertama ? (
                    <p className="mb-3.5 text-dasar text-zinc-700">Nama, email, dan nomor WhatsApp sudah Bapak/Ibu isi sebelumnya.</p>
                  ) : (
                    <>
                      <div className={grid2}>
                        <Kolom label={labelBaku('nama', 'Nama lengkap (sesuai KTP)')} wajib tag="dari lamaran" salah={pesanBaku('nama')}>
                          <input value={nama} onChange={(e) => setNama(e.target.value)} autoComplete="name" className={`${kotak} ${pesanBaku('nama') ? kotakSalah : ''}`} />
                        </Kolom>
                        <Kolom label={labelBaku('email', 'Alamat email')} wajib tag="dari lamaran" salah={pesanBaku('email')}>
                          <input value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" autoComplete="email" className={`${kotak} ${pesanBaku('email') ? kotakSalah : ''}`} />
                        </Kolom>
                      </div>
                      <Kolom label={labelBaku('telepon', 'No. HP / WhatsApp')} wajib tag="dari lamaran" salah={pesanBaku('telepon')}>
                        <input value={telepon} onChange={(e) => setTelepon(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="08…" className={`${kotak} ${pesanBaku('telepon') ? kotakSalah : ''}`} />
                      </Kolom>
                    </>
                  )}
                </section>
              )}
              {gambarLangkah(isiLangkah.isi)}
              {isiLangkah.isi.length === 0 && ke > 0 && <p className="mt-4 text-meta text-tinta-redup">(belum ada isi)</p>}
            </>
          )}

          {ke === PERIKSA && (
            <PeriksaUlang
              langkah={langkah}
              masalah={masalahPeriksa}
              masalahLangkah={masalahLangkah}
              jawaban={jawaban}
              baris={baris}
              tampil={tampil}
              kelompok={kelompok}
              anggotaKelompok={anggotaKelompok}
              baku={{ nama, email, telepon, sudahDiisiPertama }}
              ubahKe={pindah}
              R={R}
            />
          )}

          {kabar === 'LANGKAH' && namaBermasalah.length > 0 && (
            <div className="mt-3.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-isi text-rose-800">
              Ada {namaBermasalah.length} isian yang perlu diperbaiki sebelum lanjut: <b>{namaBermasalah.slice(0, 5).join(', ')}</b>
              {namaBermasalah.length > 5 ? `, dan ${namaBermasalah.length - 5} lainnya` : ''}. Isian lain sudah tersimpan.
            </div>
          )}
          {kabar && kabar !== 'LANGKAH' && (
            <div className="mt-3.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-isi text-rose-800">{kabar}</div>
          )}

          <div className={`mt-[22px] border-t border-zinc-100 pt-4 ${R('flex flex-col-reverse gap-2 sm:flex-row sm:justify-between', 'flex flex-col-reverse gap-2', 'flex flex-row justify-between gap-2')}`}>
            <button
              type="button"
              onClick={() => pindah(ke - 1)}
              disabled={ke === 0}
              className={kelasTombol('sekunder', 'besar', `text-dasar ${R('w-full sm:w-auto', 'w-full', '')}`)}
            >
              Kembali
            </button>
            {ke < PERIKSA ? (
              <button type="button" onClick={() => pindah(ke + 1)} className={kelasTombol('utama', 'besar', `text-dasar ${R('w-full sm:w-auto', 'w-full', '')}`)}>
                {!siap ? 'Memuat…' : ke === nLangkah - 1 ? 'Lanjut ke periksa ulang' : 'Lanjut'}
              </button>
            ) : (
              <button
                type="button"
                onClick={kirim}
                disabled={masalahPeriksa.length > 0 || sibuk}
                className={kelasTombol('utama', 'besar', `text-dasar disabled:opacity-45 ${R('w-full sm:w-auto', 'w-full', '')}`)}
              >
                {sibuk ? 'Mengirim…' : 'Kirim formulir'}
              </button>
            )}
          </div>
        </fieldset>
      </div>
    </main>
  );
}

// ============================================================
// Potongan
// ============================================================

type FnR = (otomatis: string, hp: string, laptop: string) => string;

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block rounded-full bg-brand-100 px-2 py-px text-[11px] font-semibold normal-case tracking-normal text-brand-800">
      {children}
    </span>
  );
}

function Kolom({
  label,
  wajib,
  tag,
  salah,
  keteranganBawah,
  children,
}: {
  label: string;
  wajib: boolean;
  tag?: string | null;
  salah?: string | null;
  keteranganBawah?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-3.5 min-w-0">
      <span className="mb-1 block text-meta font-medium text-zinc-600">
        {label}
        {wajib ? <span className="ml-0.5 text-rose-600"> *</span> : <span className="font-normal text-zinc-400"> (opsional)</span>}
        {tag && <span className="ml-1 rounded-md bg-soil-100 px-1.5 py-px text-[11px] font-medium text-soil-700">{tag}</span>}
      </span>
      {children}
      {salah && <span className="mt-1 block text-meta text-rose-700">⚠ {salah}</span>}
      {keteranganBawah && !salah && <span className="mt-1 block text-meta text-tinta-redup">{keteranganBawah}</span>}
    </div>
  );
}

/** Tombol pilihan berjajar (Ya/Tidak, pilihan pendek). */
function Segmen({ pilihan, nilai, pilih, banyak = false }: { pilihan: { v: string; t: string }[]; nilai: NilaiJawaban; pilih: (v: string) => void; banyak?: boolean }) {
  const aktif = (v: string) => (Array.isArray(nilai) ? nilai.includes(v) : nilai === v);
  return (
    <div className="flex flex-wrap gap-1.5" role={banyak ? 'group' : 'radiogroup'}>
      {pilihan.map((x) => (
        <button
          key={x.v}
          type="button"
          role={banyak ? 'checkbox' : 'radio'}
          aria-checked={aktif(x.v)}
          onClick={() => pilih(x.v)}
          className={`rounded-lg border px-3 py-[7px] text-isi ${
            aktif(x.v) ? 'border-brand-600 bg-brand-100 font-semibold text-brand-800' : 'border-zinc-300 bg-white text-tinta'
          }`}
        >
          {x.t}
        </button>
      ))}
    </div>
  );
}

function Isian({
  p,
  nilai,
  ubah,
  salah,
  tag,
  R,
  dalamBaris = false,
}: {
  p: Pertanyaan;
  nilai: NilaiJawaban;
  ubah: (n: NilaiJawaban) => void;
  salah: string | null;
  tag?: string | null;
  R: FnR;
  dalamBaris?: boolean;
}) {
  const teks = typeof nilai === 'string' ? nilai : '';
  const merah = salah ? kotakSalah : '';

  // Ya/Tidak di luar kartu berulang: satu baris, pertanyaan di kiri (mockup F-06/F-08).
  if (p.bentuk === 'YA_TIDAK' && !dalamBaris) {
    return (
      <div className="border-t border-zinc-100 py-3">
        <div className={R('flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between', 'flex flex-col gap-2', 'flex flex-row items-center justify-between gap-3.5')}>
          <p className="text-dasar text-tinta">
            {p.label}
            {p.wajib && <span className="text-rose-600"> *</span>}
          </p>
          <Segmen pilihan={[{ v: 'YA', t: 'Ya' }, { v: 'TIDAK', t: 'Tidak' }]} nilai={nilai} pilih={(v) => ubah(v)} />
        </div>
        {p.hint && <span className="mt-1 block text-meta text-tinta-redup">{p.hint}</span>}
        {salah && <span className="mt-1 block text-meta text-rose-700">⚠ {salah}</span>}
      </div>
    );
  }

  if (p.bentuk === 'PERSETUJUAN') {
    const ok = teks === NILAI_SETUJU;
    return (
      <div className="mb-3.5">
        <label className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2.5 ${ok ? 'border-brand-200 bg-brand-25' : 'border-zinc-200 bg-white'}`}>
          <input type="checkbox" checked={ok} onChange={(e) => ubah(e.target.checked ? NILAI_SETUJU : '')} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-brand-600" />
          <span className="text-isi text-tinta">
            {p.label} <span className="text-rose-600">*</span>
          </span>
        </label>
        {salah && <span className="mt-1 block text-meta text-rose-700">⚠ {salah}</span>}
      </div>
    );
  }

  let kontrol: React.ReactNode;
  let bawah: React.ReactNode = null;
  switch (p.bentuk) {
    case 'TEKS_PANJANG':
      kontrol = <TeksPanjang nilai={teks} ubah={ubah} kelas={`${kotak} ${merah}`} />;
      break;
    case 'PILIHAN_SATU':
      kontrol = pakaiSegmen(p) ? (
        <Segmen pilihan={p.pilihan.map((x) => ({ v: x, t: x }))} nilai={nilai} pilih={(v) => ubah(v)} />
      ) : (
        <select value={teks} onChange={(e) => ubah(e.target.value)} className={`${kotak} ${merah}`}>
          <option value="">— pilih —</option>
          {p.pilihan.map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
      );
      break;
    case 'PILIHAN_BANYAK': {
      const terpilih = Array.isArray(nilai) ? nilai : [];
      kontrol = (
        <Segmen
          banyak
          pilihan={p.pilihan.map((x) => ({ v: x, t: x }))}
          nilai={terpilih}
          pilih={(v) => ubah(terpilih.includes(v) ? terpilih.filter((y) => y !== v) : [...terpilih, v])}
        />
      );
      break;
    }
    case 'YA_TIDAK':
      kontrol = <Segmen pilihan={[{ v: 'YA', t: 'Ya' }, { v: 'TIDAK', t: 'Tidak' }]} nilai={nilai} pilih={(v) => ubah(v)} />;
      break;
    case 'TANGGAL':
      kontrol = <IsianTanggalTiga nilai={teks} ubah={ubah} kelas={`${kotak} ${merah}`} />;
      break;
    case 'BULAN_TAHUN':
      kontrol = <IsianBulanTahun nilai={teks} ubah={ubah} kelas={`${kotak} ${merah}`} />;
      break;
    case 'RUPIAH': {
      const a = bacaRupiah(teks);
      kontrol = (
        <div className="flex items-center gap-1.5">
          <span className="text-dasar text-tinta-redup">Rp</span>
          <IsianRibuan nilai={teks} ubah={ubah} kelas={`${kotak} ${merah}`} />
        </div>
      );
      if (teks.trim() !== '' && a !== null) bawah = <span className="mt-1 block text-meta font-semibold text-brand-800">Terbaca: {tulisRupiahFormulir(a)}</span>;
      break;
    }
    case 'RENTANG_RUPIAH': {
      const [kiri = '', kanan = ''] = teks.includes('-') ? teks.split('-') : [teks, ''];
      const r = bacaRentangRupiah(teks);
      const tulis = (a: string, b: string) => ubah(a === '' && b === '' ? '' : `${a}-${b}`);
      kontrol = (
        <div className={R('grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]', 'grid gap-2', 'grid grid-cols-[1fr_auto_1fr] items-center gap-2')}>
          <div className="flex items-center gap-1.5">
            <span className="text-dasar text-tinta-redup">Rp</span>
            <IsianRibuan nilai={kiri} ubah={(v) => tulis(String(v ?? ''), kanan)} kelas={`${kotak} ${merah}`} label="Dari" />
          </div>
          <span className="text-dasar">sampai</span>
          <div className="flex items-center gap-1.5">
            <span className="text-dasar text-tinta-redup">Rp</span>
            <IsianRibuan nilai={kanan} ubah={(v) => tulis(kiri, String(v ?? ''))} kelas={`${kotak} ${merah}`} label="Sampai" />
          </div>
        </div>
      );
      if (r) bawah = <span className="mt-1 block text-meta font-semibold text-brand-800">Terbaca: {tulisRupiahFormulir(r.dari)} – {tulisRupiahFormulir(r.sampai)}</span>;
      break;
    }
    case 'EMAIL':
      kontrol = <input value={teks} onChange={(e) => ubah(e.target.value)} inputMode="email" className={`${kotak} ${merah}`} />;
      break;
    case 'TELEPON':
      kontrol = <input value={teks} onChange={(e) => ubah(e.target.value)} inputMode="tel" placeholder="08…" className={`${kotak} ${merah}`} />;
      break;
    case 'ANGKA':
      kontrol = <input value={teks} onChange={(e) => ubah(e.target.value)} inputMode="numeric" className={`${kotak} ${merah}`} />;
      break;
    default:
      kontrol = <input value={teks} onChange={(e) => ubah(e.target.value)} className={`${kotak} ${merah}`} />;
  }
  return (
    <Kolom label={p.label} wajib={p.wajib} tag={tag} salah={salah} keteranganBawah={null}>
      {kontrol}
      {bawah}
      {p.hint && <span className="mt-1 block text-meta text-tinta-redup">{p.hint}</span>}
    </Kolom>
  );
}

/** Kotak teks panjang yang tumbuh mengikuti isinya. */
function TeksPanjang({ nilai, ubah, kelas }: { nilai: string; ubah: (n: NilaiJawaban) => void; kelas: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(70, el.scrollHeight + 2)}px`;
  }, [nilai]);
  return <textarea ref={ref} value={nilai} onChange={(e) => ubah(e.target.value)} rows={3} className={`${kelas} block resize-none`} />;
}

/**
 * Angka rupiah dengan titik ribuan SELAGI diketik. Yang disimpan angka bulat
 * tanpa titik; letak kursor dipulihkan menurut jumlah angka di kirinya, jadi
 * membetulkan satu angka di tengah tidak melempar kursor ke ujung.
 */
function IsianRibuan({ nilai, ubah, kelas, label }: { nilai: string; ubah: (n: NilaiJawaban) => void; kelas: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const kursor = useRef<number | null>(null);
  const digit = nilai.replace(/\D/g, '');
  const tampil = titikRibuan(digit);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || kursor.current === null || document.activeElement !== el) return;
    let n = kursor.current;
    let pos = 0;
    while (pos < tampil.length && n > 0) {
      if (/\d/.test(tampil[pos])) n--;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    kursor.current = null;
  }, [tampil]);
  return (
    <input
      ref={ref}
      value={tampil}
      aria-label={label}
      onChange={(e) => {
        const kiri = e.target.value.slice(0, e.target.selectionStart ?? e.target.value.length);
        kursor.current = kiri.replace(/\D/g, '').length;
        ubah(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''));
      }}
      inputMode="numeric"
      className={kelas}
    />
  );
}

/** Tanggal sebagai tiga kotak pilihan — tanggal, bulan, tahun (mockup F-01). */
function IsianTanggalTiga({ nilai, ubah, kelas }: { nilai: string; ubah: (n: NilaiJawaban) => void; kelas: string }) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nilai);
  const [y, setY] = useState(m?.[1] ?? '');
  const [b, setB] = useState(m?.[2] ?? '');
  const [d, setD] = useState(m?.[3] ?? '');
  const tulis = (ny: string, nb: string, nd: string) => {
    setY(ny);
    setB(nb);
    setD(nd);
    ubah(ny && nb && nd ? `${ny}-${nb}-${nd}` : '');
  };
  const tahunKini = new Date().getFullYear();
  const tahun: number[] = [];
  for (let t = tahunKini; t >= 1940; t--) tahun.push(t);
  return (
    <div className="grid grid-cols-[70px_1fr_90px] gap-1.5">
      <select aria-label="Tanggal" value={d} onChange={(e) => tulis(y, b, e.target.value)} className={kelas}>
        <option value="">Tgl</option>
        {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((x) => (
          <option key={x} value={x}>
            {Number(x)}
          </option>
        ))}
      </select>
      <select aria-label="Bulan" value={b} onChange={(e) => tulis(y, e.target.value, d)} className={kelas}>
        <option value="">Bulan</option>
        {NAMA_BULAN.map((n, i) => (
          <option key={n} value={String(i + 1).padStart(2, '0')}>
            {n}
          </option>
        ))}
      </select>
      <select aria-label="Tahun" value={y} onChange={(e) => tulis(e.target.value, b, d)} className={kelas}>
        <option value="">Tahun</option>
        {tahun.map((t) => (
          <option key={t} value={String(t)}>
            {t}
          </option>
        ))}
      </select>
    </div>
  );
}

function IsianBulanTahun({ nilai, ubah, kelas }: { nilai: string; ubah: (n: NilaiJawaban) => void; kelas: string }) {
  const [tahun = '', bulan = ''] = nilai.split('-');
  const sekarang = new Date().getFullYear();
  const daftar: number[] = [];
  for (let t = Math.min(sekarang + 5, TAHUN_BULAN_TAHUN.sampai); t >= TAHUN_BULAN_TAHUN.dari; t--) daftar.push(t);
  const tulis = (t: string, b: string) => ubah(t === '' && b === '' ? '' : `${t}-${b}`);
  return (
    <div className="grid grid-cols-[1fr_90px] gap-1.5">
      <select aria-label="Bulan" value={bulan} onChange={(e) => tulis(tahun, e.target.value)} className={kelas}>
        <option value="">Bulan</option>
        {NAMA_BULAN.map((n, i) => (
          <option key={n} value={String(i + 1).padStart(2, '0')}>
            {n}
          </option>
        ))}
      </select>
      <select aria-label="Tahun" value={tahun} onChange={(e) => tulis(e.target.value, bulan)} className={kelas}>
        <option value="">Tahun</option>
        {daftar.map((t) => (
          <option key={t} value={String(t)}>
            {t}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Kelompok berulang: satu kartu per baris, yang lengkap diringkas, "+ Tambah …". */
function Kelompok({
  judul,
  k,
  perId,
  isi,
  setIsi,
  terbuka,
  setTerbuka,
  tampil,
  pesanBaris,
  pesanKelompok,
  susun,
  R,
}: {
  judul: Pertanyaan;
  k: { maks: number; anggota: string[] };
  perId: Map<string, Pertanyaan>;
  isi: Record<string, NilaiJawaban>[];
  setIsi: (rows: Record<string, NilaiJawaban>[]) => void;
  terbuka: number | undefined;
  setTerbuka: (n: number) => void;
  tampil: Set<string>;
  pesanBaris: (p: Pertanyaan, b: number) => string | null;
  pesanKelompok: () => string | null;
  susun: (daftar: Pertanyaan[], gambar: (p: Pertanyaan) => React.ReactNode) => React.ReactNode;
  R: FnR;
}) {
  const anggota = k.anggota.map((id) => perId.get(id)).filter((p): p is Pertanyaan => Boolean(p));
  const adaWajib = anggota.some((p) => p.wajib);
  // Kelompok yang punya isian wajib mulai dengan satu kartu terbuka; yang opsional mulai kosong (mis. anak).
  const rows = isi.length ? isi : adaWajib ? [{}] : [];
  const kata = namaBaris(judul.label);
  const buka = terbuka ?? rows.length - 1;
  const lengkap = (r: Record<string, NilaiJawaban>) => {
    const vis = tampilBaris(anggota, new Map(Object.entries(r)), tampil);
    const terisi = anggota.some((p) => !kosong(r[p.id]));
    return terisi && anggota.every((p) => !vis.has(p.id) || !p.wajib || !kosong(r[p.id]));
  };
  const tulis = (b: number, id: string, n: NilaiJawaban) => setIsi(rows.map((r, i) => (i === b ? { ...r, [id]: n } : r)));
  const pk = pesanKelompok();

  return (
    <div>
      <p className="mb-1 text-meta font-medium text-zinc-600">
        <span className="font-normal text-zinc-400">
          {rows.length} dari maks. {k.maks}
        </span>
      </p>
      {rows.map((r, b) => {
        const adaGalat = anggota.some((p) => pesanBaris(p, b));
        const ringkas = b !== buka && lengkap(r) && !adaGalat;
        const vis = tampilBaris(anggota, new Map(Object.entries(r)), tampil);
        const judulBaris = `${kata} ${b + 1}`;
        if (ringkas) {
          const isiRingkas = anggota
            .filter((p) => vis.has(p.id) && !kosong(r[p.id]) && p.bentuk !== 'TEKS_PANJANG' && p.bentuk !== 'YA_TIDAK')
            .slice(0, 3)
            .map((p) => tulisNilai(p, r[p.id]));
          return (
            <div key={b} className="mb-3 rounded-[10px] border border-zinc-200 bg-white p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2 text-label font-semibold uppercase tracking-label text-soil">
                {judulBaris} <Tag>lengkap</Tag>
              </div>
              <div className="flex flex-wrap justify-between gap-2 text-isi">
                <span>
                  <b>{isiRingkas[0] ?? ''}</b>
                  {isiRingkas.slice(1).map((x) => ` · ${x}`)}
                </span>
                <button type="button" onClick={() => setTerbuka(b)} className="font-semibold text-brand-600 hover:text-brand-750">
                  Buka
                </button>
              </div>
            </div>
          );
        }
        return (
          <div key={b} className="mb-3 rounded-[10px] border border-zinc-200 bg-white p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2 text-label font-semibold uppercase tracking-label text-soil">
              {judulBaris}
              {(rows.length > 1 || !adaWajib) && (
                <button
                  type="button"
                  onClick={() => {
                    setIsi(rows.filter((_, i) => i !== b));
                    setTerbuka(Math.max(0, Math.min(buka, rows.length - 2)));
                  }}
                  className="text-meta font-medium normal-case tracking-normal text-rose-700 hover:underline"
                >
                  Hapus
                </button>
              )}
            </div>
            {susun(
              anggota.filter((p) => vis.has(p.id)),
              (p) => (
                <Isian key={p.id} p={p} nilai={r[p.id] ?? null} ubah={(n) => tulis(b, p.id, n)} salah={pesanBaris(p, b)} R={R} dalamBaris />
              ),
            )}
          </div>
        );
      })}
      {pk && <p className="mb-2 text-meta text-rose-700">⚠ {pk}</p>}
      <button
        type="button"
        disabled={rows.length >= k.maks}
        onClick={() => {
          setIsi([...rows, {}]);
          setTerbuka(rows.length);
        }}
        className="rounded-lg border border-dashed border-brand-300 bg-white px-3 py-2 text-isi font-semibold text-brand-800 disabled:opacity-40"
      >
        + Tambah {kata.toLowerCase()}
      </button>{' '}
      <span className="text-meta text-tinta-redup">
        {rows.length >= k.maks ? `sudah maksimal ${k.maks}` : `bisa ${k.maks - rows.length} lagi`}
      </span>
    </div>
  );
}

/** Halaman Periksa ulang: ringkasan pendek per langkah + Ubah. */
function PeriksaUlang({
  langkah,
  masalah,
  masalahLangkah,
  jawaban,
  baris,
  tampil,
  kelompok,
  anggotaKelompok,
  baku,
  ubahKe,
  R,
}: {
  langkah: { judul: string; isi: Pertanyaan[] }[];
  masalah: MasalahIsian[];
  masalahLangkah: (i: number, daftar: MasalahIsian[]) => MasalahIsian[];
  jawaban: Record<string, NilaiJawaban>;
  baris: Record<string, Record<string, NilaiJawaban>[]>;
  tampil: Set<string>;
  kelompok: Map<string, { maks: number; anggota: string[] }>;
  anggotaKelompok: Set<string>;
  baku: { nama: string; email: string; telepon: string; sudahDiisiPertama: boolean };
  ubahKe: (i: number) => void;
  R: FnR;
}) {
  const belum = langkah.map((_, i) => masalahLangkah(i, masalah).length);
  const adaBelum = belum.some((n) => n > 0);
  return (
    <section className="mt-[22px]">
      <h2 className="text-[15px] font-bold text-tinta">Periksa ulang sebelum dikirim</h2>
      <p className="mb-3 mt-0.5 text-meta text-tinta-redup">
        Mohon baca sekali lagi. Setelah dikirim, jawaban tidak bisa diubah. Tekan <b>Ubah</b> untuk kembali ke langkahnya.
      </p>
      {langkah.map((l, i) => {
        const datar = l.isi.filter((p) => tampil.has(p.id) && !adalahJudul(p.bentuk) && !anggotaKelompok.has(p.id));
        const terjawab = datar.filter((p) => !kosong(jawaban[p.id]));
        const baris1: [string, string][] = [];
        if (i === 0 && !baku.sudahDiisiPertama) {
          baris1.push(['Nama', baku.nama || '—'], ['HP / email', [baku.telepon, baku.email].filter(Boolean).join(' · ') || '—']);
        }
        for (const p of terjawab.filter((p) => p.bentuk !== 'TEKS_PANJANG').slice(0, i === 0 ? 3 : 4)) {
          baris1.push([p.label, tulisNilai(p, jawaban[p.id])]);
        }
        for (const p of l.isi) {
          const k = kelompok.get(p.id);
          if (k && tampil.has(p.id)) baris1.push([p.label, `${(baris[p.id] ?? []).length} diisi`]);
        }
        if (datar.length > 0) baris1.push(['Terjawab', `${terjawab.length} dari ${datar.length} isian`]);
        return (
          <div key={i} className="mb-2.5 rounded-[10px] border border-zinc-200">
            <div className="flex items-center justify-between gap-2 rounded-t-[10px] border-b border-zinc-100 bg-zinc-50 px-3.5 py-2.5">
              <b className="text-isi">
                {i + 1}. {l.judul}{' '}
                {belum[i] > 0 && (
                  <span className="ml-1 rounded-full bg-amber-100 px-2 py-px text-[11px] font-semibold text-amber-800">
                    {belum[i]} isian belum lengkap
                  </span>
                )}
              </b>
              <button type="button" onClick={() => ubahKe(i)} className="text-isi font-semibold text-brand-600 hover:text-brand-750">
                Ubah
              </button>
            </div>
            <dl className={`m-0 px-3.5 py-2.5 text-isi ${R('grid gap-1 sm:grid-cols-[170px_1fr] sm:gap-x-3', 'grid gap-1', 'grid grid-cols-[170px_1fr] gap-x-3 gap-y-1')}`}>
              {baris1.map(([a, b], j) => (
                <Fragment key={j}>
                  <dt className="text-tinta-redup">{a}</dt>
                  <dd className="m-0 min-w-0 break-words">{b}</dd>
                </Fragment>
              ))}
            </dl>
          </div>
        );
      })}
      {adaBelum && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-isi text-amber-900">
          Masih ada isian wajib yang kosong atau belum benar di{' '}
          {belum
            .map((n, i) => (n > 0 ? `langkah ${i + 1} (${langkah[i].judul})` : null))
            .filter(Boolean)
            .join(', ')}
          . Tekan <b>Ubah</b> pada bagian itu untuk melengkapinya.
        </div>
      )}
    </section>
  );
}

