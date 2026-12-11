'use client';

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSiap } from '@/app/_ui/useSiap';
import {
  adalahJudul,
  bacaRentangRupiah,
  bacaRupiah,
  peringatanRupiahKecil,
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
import {
  isiBarisRingkas,
  labelTampil,
  rentangKolom,
  teksMunculKarena,
  type KunciBaku,
  type Lebar,
} from '@/lib/tata-isian';
import { pembacaBaris, pembacaRingkas } from '@/lib/ringkas-jawaban';
import { JUDUL_FORMULIR_LENGKAP } from '@/lib/profil-kandidat';
import { bacaNomor } from '@/lib/whatsapp';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { KELAS_ISIAN_KANDIDAT } from '@/app/hrd/_ui/Isian';
import type { FormBagian, Pertanyaan } from './FormScreeningKandidat';

/**
 * Formulir data diri lengkap sebagaimana dilihat kandidat (26 November 2026),
 * PERSIS mockup F-01…F-09 (`formulir-data-diri-2026-11-26/mockup`).
 *
 * Tata letaknya dari DATA (`tata` tiap pertanyaan — `src/lib/tata-isian.ts`):
 * lebar ½/⅓, kotak pengelompok, label pendek, tombol/kotak pilihan/centang,
 * ringkasan Periksa ulang. HRD bisa menyuntingnya; formulir lama (tata kosong)
 * tampil dengan bawaan.
 *
 * Dipakai halaman `/s/` (link FORM) DAN "Coba isi seperti kandidat" (`alamat`
 * kosong = simulasi). Aturan tidak ditulis ulang di sini: tampil/sembunyi =
 * `syarat-tampil.ts`, pemeriksaan = `periksaIsianKandidat()`, langkah = `langkahForm()`.
 */

export type Paksa = 'hp' | 'laptop';
type Mode = 'otomatis' | 'hp' | 'laptop';

type Props = {
  alamat: string | null;
  forms: FormBagian[];
  isianBaku: { kunci: string; label: string }[];
  pilihan: PilihanLowongan;
  awal: { nama: string; email: string; jabatan: string; posisi: string; telepon?: string };
  /** Tetap diterima untuk pemanggil lama; isian baku SELALU tampil terisi (keputusan 26 Nov 2026). */
  sudahDiisiPertama?: boolean;
  sementara?: { isian: IsianKandidat; langkah: number } | null;
  dariTes?: Record<string, NilaiJawaban>;
  berlakuSampai?: string | null;
  jadwal?: string | null;
  paksa?: Paksa;
  saatSimulasiKirim?: (isian: IsianKandidat) => void;
};

const kotak = `${KELAS_ISIAN_KANDIDAT} w-full`;
const kotakSalah = '!border-rose-500 !ring-2 !ring-rose-200';
// 3 detik (dulu 20): isian yang belum tersimpan saat halaman dimuat ulang membuat
// kandidat kembali ke Langkah 1 (review HRD 9 Desember 2026). Halaman yang
// ditinggal juga menyimpan sekali lagi (`pagehide` di bawah).
const JEDA_SIMPAN_MS = 3_000;

const kosong = (n: NilaiJawaban | undefined) =>
  n === null || n === undefined || (Array.isArray(n) ? n.length === 0 : n.trim() === '');
const tulisNilai = (p: Pertanyaan, n: NilaiJawaban | undefined) => tulisNilaiJawaban(p.bentuk, n);

function jamSekarang(): string {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });
}

/** Lebar bawaan bila tata kosong (formulir lama). */
function lebarBawaan(p: Pertanyaan): Lebar {
  return ['TEKS_SINGKAT', 'ANGKA', 'TANGGAL', 'BULAN_TAHUN', 'EMAIL', 'TELEPON', 'RUPIAH', 'TAUTAN'].includes(p.bentuk) ||
    (p.bentuk === 'PILIHAN_SATU' && p.pilihan.length > 4)
    ? 'setengah'
    : 'penuh';
}

/** Tombol atau kotak pilihan: tata dulu; tanpa tata, ≤ 4 pilihan = tombol (perilaku lama). */
function pakaiTombol(p: Pertanyaan): boolean {
  if (p.tata?.tampil === 'tombol') return true;
  if (p.tata?.tampil === 'pilihan') return false;
  return p.pilihan.length <= 4;
}

// Kelas grid enam kolom — ditulis lengkap supaya Tailwind membuatnya.
const SPAN: Record<Mode, Record<number, string>> = {
  otomatis: { 6: 'col-span-6', 3: 'col-span-6 sm:col-span-3', 2: 'col-span-6 sm:col-span-2' },
  hp: { 6: 'col-span-6', 3: 'col-span-6', 2: 'col-span-6' },
  laptop: { 6: 'col-span-6', 3: 'col-span-3', 2: 'col-span-2' },
};

type Unit = { jenis: 'isian'; p: Pertanyaan; ikut?: Pertanyaan; centang?: Pertanyaan } | { jenis: 'baku'; kunci: KunciBaku };

/** Centang Ya/Tidak (mis. "Masih bekerja di sini") yang menyembunyikan isian TEPAT sesudahnya. */
const adalahCentang = (p: Pertanyaan) => p.bentuk === 'YA_TIDAK' && p.tata?.tampil === 'centang';

export default function FormDataDiri({
  alamat,
  forms,
  pilihan: _pilihan,
  awal,
  sementara = null,
  dariTes = {},
  berlakuSampai = null,
  jadwal = null,
  paksa,
  saatSimulasiKirim,
}: Props) {
  void _pilihan;
  const siap = useSiap();
  const mode: Mode = paksa ?? 'otomatis';
  const R = (otomatis: string, hp: string, laptop: string) => (paksa === 'hp' ? hp : paksa === 'laptop' ? laptop : otomatis);

  const semua = useMemo(() => forms.flatMap((f) => f.pertanyaan), [forms]);
  const perId = useMemo(() => new Map(semua.map((p) => [p.id, p])), [semua]);
  const nomorPer = useMemo(() => {
    const n = nomorPertanyaan(semua);
    return new Map(semua.map((p, i) => [p.id, n[i]]));
  }, [semua]);
  const kelompok = useMemo(() => kelompokBerulang(semua), [semua]);
  const anggotaKelompok = useMemo(() => new Set([...kelompok.values()].flatMap((k) => k.anggota)), [kelompok]);

  /** Nilai bawaan (`tata.bawaan`) isian datar — mis. "Sama seperti alamat KTP" tercentang. */
  const bawaan = useMemo(
    () =>
      Object.fromEntries(
        semua.filter((p) => p.tata?.bawaan !== undefined && !anggotaKelompok.has(p.id)).map((p) => [p.id, p.tata!.bawaan as string]),
      ),
    [semua, anggotaKelompok],
  );

  const s0 = sementara?.isian;
  const [nama, setNama] = useState(s0?.nama ?? awal.nama);
  const [email, setEmail] = useState(s0?.email ?? awal.email);
  const [telepon, setTelepon] = useState(s0?.telepon ?? awal.telepon ?? '');
  const jabatan = awal.jabatan;
  const posisi = awal.posisi;
  const [jawaban, setJawaban] = useState<Record<string, NilaiJawaban>>(() =>
    s0
      ? { ...bawaan, ...Object.fromEntries(s0.jawaban.filter((j) => j.baris === undefined).map((j) => [j.questionId, j.nilai])) }
      : { ...bawaan, ...dariTes },
  );
  const [baris, setBaris] = useState<Record<string, Record<string, NilaiJawaban>[]>>(() =>
    Object.fromEntries(
      (s0?.jawaban ?? [])
        .filter((j) => j.baris !== undefined)
        .map((j) => [j.questionId, (j.baris ?? []).map((b) => Object.fromEntries(b.map((x) => [x.questionId, x.nilai])))]),
    ),
  );
  const [terbuka, setTerbuka] = useState<Record<string, number>>({});
  const [masalah, setMasalah] = useState<MasalahIsian[]>([]);
  const [kabar, setKabar] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [selesai, setSelesai] = useState<string | null>(null);
  const [simpan, setSimpan] = useState<{ jam: string; gagal: boolean } | null>(null);
  /** Ada isian yang belum tersimpan sejak simpanan terakhir. */
  const [kotor, setKotor] = useState(false);

  /** Langkah: `langkahForm()`; langkah pertama yang kosong digabung ke berikutnya (mockup F-01). */
  const langkah = useMemo(() => {
    const hasil: { judul: string; judulP: Pertanyaan | null; isi: Pertanyaan[] }[] = [];
    forms.forEach((f, fi) => {
      for (const l of langkahForm(f.pertanyaan)) {
        const isi = f.pertanyaan.slice(l.dari, l.sampai);
        const pertama = fi === 0 && l.dari === 0;
        if (isi.length === 0 && !pertama) continue;
        const judulP = isi[0] && adalahJudul(isi[0].bentuk) && !isi[0].subBagian ? isi[0] : null;
        hasil.push({ judul: l.judul ?? f.judul, judulP, isi });
      }
    });
    if (hasil.length > 1 && hasil[0].isi.length === 0) hasil.shift();
    return hasil.length ? hasil : [{ judul: 'Data diri', judulP: null, isi: [] }];
  }, [forms]);
  const nLangkah = langkah.length;
  const PERIKSA = nLangkah;
  const [ke, setKe] = useState(() => Math.min(Math.max(sementara?.langkah ?? 0, 0), PERIKSA));
  const [dikunjungi, setDikunjungi] = useState(() => Math.min(Math.max(sementara?.langkah ?? 0, 0), PERIKSA));

  const isian: IsianKandidat = useMemo(() => {
    const datar = semua.filter((p) => !anggotaKelompok.has(p.id) && !kelompok.has(p.id)).map((p) => ({ questionId: p.id, nilai: jawaban[p.id] ?? null }));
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
      tata: p.tata ?? null,
    }));
  const semuaMasalah = () => periksaIsianKandidat(terbit(), isian, { jabatan: [], posisi: [] }, { telepon: true });
  const nomorLangkah = (i: number) => new Set(langkah[i].isi.map((p) => nomorPer.get(p.id) ?? null).filter((n): n is number => n !== null));
  const masalahLangkah = (i: number, daftar: MasalahIsian[]) => {
    const n = nomorLangkah(i);
    return daftar.filter((m) => (m.kunci !== null ? i === 0 : m.nomor !== null && n.has(m.nomor)));
  };

  // ---- simpan sementara: tiap pindah langkah + otomatis 20 detik setelah ketikan terakhir ----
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
      if (res.ok) setKotor(false);
    } catch {
      setSimpan({ jam: jamSekarang(), gagal: true });
    }
  }
  // Dibandingkan ISINYA dengan isian saat halaman dibuka, bukan "lewati render
  // pertama": efek dijalankan dua kali di StrictMode, dan isian yang terisi dari
  // lamaran membuat status langsung "Menyimpan…" sebelum kandidat mengetik apa pun
  // (uji staging 10 Desember 2026). Sekali berubah, setiap perubahan berikutnya disimpan.
  const isianAwal = useRef<string | null>(null);
  const sudahBerubah = useRef(false);
  useEffect(() => {
    const j = JSON.stringify(isian);
    if (isianAwal.current === null) isianAwal.current = j;
    if (!sudahBerubah.current && j === isianAwal.current) return;
    sudahBerubah.current = true;
    if (selesai) return;
    setKotor(true);
    const t = setTimeout(() => void simpanSementara(ke), JEDA_SIMPAN_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isian]);

  // Halaman ditinggal (tutup tab, muat ulang, pindah aplikasi di ponsel) selagi
  // ada isian yang belum tersimpan: kirim sekali lagi dengan `keepalive`, yang
  // tetap berjalan walau halamannya sudah ditutup.
  const tinggalRef = useRef<() => void>(() => undefined);
  tinggalRef.current = () => {
    if (!kotor || selesai || !alamat) return;
    void fetch(alamat, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aksi: 'SIMPAN_SEMENTARA', langkah: Math.min(ke, nLangkah - 1), isian }),
    }).catch(() => undefined);
  };
  useEffect(() => {
    const tinggal = () => tinggalRef.current();
    const sembunyi = () => {
      if (document.visibilityState === 'hidden') tinggal();
    };
    window.addEventListener('pagehide', tinggal);
    document.addEventListener('visibilitychange', sembunyi);
    return () => {
      window.removeEventListener('pagehide', tinggal);
      document.removeEventListener('visibilitychange', sembunyi);
    };
  }, []);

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
      const res = await fetch(alamat, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'SETUJU', ...isian }) });
      const out = await res.json().catch(() => null);
      if (!res.ok) {
        setMasalah(out?.masalah ?? []);
        setKabar(out?.message ?? 'Formulir belum terkirim. Tekan tombolnya sekali lagi.');
        return;
      }
      setSelesai(new Date().toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }));
    } catch {
      setKabar('Sambungan terputus, formulir belum terkirim. Periksa internet Bapak/Ibu, lalu coba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  // ---- pesan galat ----
  const pesanDatar = (p: Pertanyaan) => {
    const n = nomorPer.get(p.id) ?? null;
    const pesan = masalah.find((m) => m.kunci === null && m.nomor === n && !/^Baris \d+: /.test(m.pesan))?.pesan ?? null;
    // Mockup F-06: isian "jika Ya" yang kosong → `<label>, atau ubah jawaban menjadi "Tidak".`
    const pm = p.syarat ? semua.find((q) => q.id === p.syarat!.pemicuId) : undefined;
    if (pesan === 'Belum dijawab.' && pm?.bentuk === 'YA_TIDAK' && pm.tata?.tampil !== 'centang' && p.syarat?.cara === 'SAMA' && p.syarat.nilai.join() === 'YA') {
      return `${labelTampil(p)}, atau ubah jawaban menjadi "Tidak".`;
    }
    return pesan;
  };
  const hapusPesanBaris = (id: string, b: number) => {
    const n = nomorPer.get(id);
    if (n === undefined || n === null) return;
    const awalan = `Baris ${b + 1}: `;
    setMasalah((m) => (m.some((x) => x.kunci === null && x.nomor === n && x.pesan.startsWith(awalan)) ? m.filter((x) => !(x.kunci === null && x.nomor === n && x.pesan.startsWith(awalan))) : m));
  };
  const pesanBaris = (p: Pertanyaan, b: number) => {
    const n = nomorPer.get(p.id) ?? null;
    const awalan = `Baris ${b + 1}: `;
    const m = masalah.find((x) => x.kunci === null && x.nomor === n && x.pesan.startsWith(awalan));
    return m ? m.pesan.slice(awalan.length) : null;
  };
  const pesanBaku = (k: string) => masalah.find((m) => m.kunci === k)?.pesan ?? null;
  const namaBermasalah = useMemo(() => {
    const d: string[] = [];
    for (const m of masalah) {
      let nm: string | null = null;
      if (m.kunci === 'nama' || m.kunci === 'email' || m.kunci === 'telepon') nm = LABEL_BAKU[m.kunci];
      else if (m.nomor !== null) {
        const p = semua.find((q) => nomorPer.get(q.id) === m.nomor);
        nm = p ? labelTampil(p) : null;
      }
      if (nm && !d.includes(nm)) d.push(nm);
    }
    return d;
  }, [masalah, semua, nomorPer]);

  const ubah = (id: string, nilai: NilaiJawaban) => {
    setJawaban((x) => ({ ...x, [id]: nilai }));
    // Galat isian ini hilang begitu diubah; diperiksa lagi saat Lanjut.
    const n = nomorPer.get(id);
    if (n !== undefined && n !== null) setMasalah((m) => (m.some((x) => x.kunci === null && x.nomor === n) ? m.filter((x) => !(x.kunci === null && x.nomor === n)) : m));
  };
  const tagTes = (p: Pertanyaan, n: NilaiJawaban | undefined) =>
    p.tata?.dariTes && p.id in dariTes && !kosong(dariTes[p.id]) && n === dariTes[p.id] ? 'dari formulir tes' : null;

  /** Nilai bertoken dari jawaban datar (ringkasan centang & Periksa ulang). */
  // Rujukan lewat KODE TETAP (tata.kode), bukan bunyi label — lihat ringkas-jawaban.ts.
  const nomorTampil = (() => {
    const n = bacaNomor(telepon);
    return n.ok ? n.tampil : telepon;
  })();
  const ambilDatar = pembacaRingkas({
    pertanyaan: semua,
    nilai: (id) => (tampil.has(id) ? jawaban[id] : undefined),
    baris: (id) => (tampil.has(id) ? (baris[id] ?? []).map((r) => new Map(Object.entries(r))) : []),
    baku: { nama, email, telepon: nomorTampil, posisi },
  });

  // ================= tampilan =================

  if (selesai) {
    const jk = semua.find((p) => p.tata?.dariTes === 'gender');
    const nilaiJk = jk ? jawaban[jk.id] : null;
    const sapaan = nilaiJk === 'Perempuan' ? 'Ibu' : nilaiJk === 'Laki-laki' ? 'Bapak' : 'Bapak/Ibu';
    const panggil = semua.find((p) => p.tata?.bakuSebelum?.includes('nama'));
    const namaSapa = (panggil && typeof jawaban[panggil.id] === 'string' && (jawaban[panggil.id] as string).trim()) || nama;
    return (
      <main className="mx-auto flex min-h-screen max-w-[560px] items-center p-4 sm:p-6">
        <div className="w-full rounded-xl border border-zinc-100 bg-white px-6 py-9 text-center shadow-kartu">
          <div className="mx-auto mb-3.5 grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-[28px] font-bold text-brand-600">✓</div>
          <h1 className="text-[20px] font-bold text-tinta">
            Terima kasih, {sapaan} {namaSapa}
          </h1>
          <p className="mt-2 text-dasar text-tinta-redup">
            Formulir data diri sudah kami terima pada <strong className="text-tinta">{selesai} WIB</strong>.
          </p>
          {jadwal && (
            <div className="mt-[18px] rounded-[10px] border border-zinc-200 p-3.5 text-left">
              <p className="mb-2.5 text-label font-semibold uppercase tracking-label text-soil">Jadwal interview</p>
              <p className="text-dasar text-tinta">{jadwal}</p>
              <p className="mt-1 text-meta text-tinta-redup">Rincian lokasi ada di email/WhatsApp undangan.</p>
            </div>
          )}
          <p className="mt-3.5 text-meta text-tinta-redup">
            Jawaban tidak bisa diubah lagi lewat link ini. Bila ada data yang keliru, mohon sampaikan saat interview atau balas pesan undangan.
          </p>
        </div>
      </main>
    );
  }

  const pct = (Math.min(ke + 1, nLangkah) / nLangkah) * 100;

  const gambarUnit = (u: Unit) => {
    if (u.jenis === 'baku') {
      const k = u.kunci;
      const nilai = k === 'nama' ? nama : k === 'email' ? email : telepon;
      const set = k === 'nama' ? setNama : k === 'email' ? setEmail : setTelepon;
      const salah = pesanBaku(k);
      const n = k === 'telepon' ? bacaNomor(telepon) : null;
      return (
        <Kolom label={LABEL_BAKU[k]} wajib tag="dari lamaran" salah={salah} bawah={n?.ok ? `Terbaca: ${n.tampil}` : null}>
          <input
            value={nilai}
            onChange={(e) => set(e.target.value)}
            inputMode={k === 'email' ? 'email' : k === 'telepon' ? 'tel' : undefined}
            autoComplete={k === 'nama' ? 'name' : k === 'email' ? 'email' : 'tel'}
            className={`${kotak} ${salah ? kotakSalah : ''}`}
          />
        </Kolom>
      );
    }
    const p = u.p;
    return (
      <Isian
        p={p}
        ikut={u.ikut}
        nilai={jawaban[p.id] ?? null}
        nilaiIkut={u.ikut ? (jawaban[u.ikut.id] ?? null) : null}
        ubah={(n) => ubah(p.id, n)}
        ubahIkut={u.ikut ? (n) => ubah(u.ikut!.id, n) : undefined}
        salah={pesanDatar(p) ?? (u.ikut ? pesanDatar(u.ikut) : null)}
        tag={tagTes(p, jawaban[p.id])}
        R={R}
        ringkasCentang={(rc) => isiBarisRingkas({ label: '', pisah: rc.pisah ?? ', ', bagian: rc.bagian }, ambilDatar)}
      />
    );
  };

  /** Daftar pertanyaan (tampil) → unit; isian `sebaris` menempel ke unit sebelumnya. */
  const keUnit = (daftar: Pertanyaan[], denganBaku: boolean): Unit[] => {
    const u: Unit[] = [];
    for (const p of daftar) {
      if (denganBaku) for (const k of p.tata?.bakuSebelum ?? []) u.push({ jenis: 'baku', kunci: k });
      const akhir = u[u.length - 1];
      if (p.tata?.sebaris && akhir && akhir.jenis === 'isian' && !akhir.ikut) akhir.ikut = p;
      else u.push({ jenis: 'isian', p });
      if (denganBaku) for (const k of p.tata?.bakuSesudah ?? []) u.push({ jenis: 'baku', kunci: k });
    }
    return u;
  };

  /** Isi satu langkah. */
  const gambarLangkah = (isi: Pertanyaan[], pertama: boolean) => {
    const keluar: React.ReactNode[] = [];
    const bakuDiatur = pertama && semua.some((p) => p.tata?.bakuSebelum?.length || p.tata?.bakuSesudah?.length);
    let tunda: Pertanyaan[] = [];
    let n = 0;
    const lepas = () => {
      if (tunda.length) {
        const kunci = `d${n++}`;
        keluar.push(
          <Fragment key={kunci}>
            <Bungkus units={keUnit(tunda, bakuDiatur)} mode={mode} gambar={gambarUnit} />
          </Fragment>,
        );
      }
      tunda = [];
    };
    if (pertama) {
      keluar.push(
        <Fragment key="baku">
          <h2 className="mt-[22px] text-[15px] font-bold text-tinta">Posisi & identitas</h2>
          <p className="mb-3 mt-0.5 text-meta text-tinta-redup">Sebagian sudah terisi dari lamaran Bapak/Ibu. Mohon periksa dan perbaiki bila keliru.</p>
          {posisi && (
            <Kolom label="Posisi yang dilamar" wajib tag="terkunci" bawah="Ditetapkan tim rekrutmen. Bila keliru, mohon hubungi kami sebelum mengisi.">
              <input value={[jabatan, posisi].filter(Boolean).join(' ')} readOnly className={`${kotak} bg-zinc-50 text-zinc-700`} />
            </Kolom>
          )}
          {!bakuDiatur && (
            <Bungkus
              units={(['nama', 'email', 'telepon'] as KunciBaku[]).map((k) => ({ jenis: 'baku' as const, kunci: k }))}
              mode={mode}
              gambar={gambarUnit}
            />
          )}
        </Fragment>,
      );
    }
    for (const p of isi) {
      if (anggotaKelompok.has(p.id) || !tampil.has(p.id)) continue;
      if (adalahJudul(p.bentuk)) {
        lepas();
        if (!p.subBagian) {
          if (p.hint) keluar.push(<p key={p.id} className="mb-3 mt-[18px] text-meta text-tinta-redup">{p.hint}</p>);
          continue;
        }
        const k = kelompok.get(p.id);
        const gaya = p.tata?.gayaJudul ?? 'judul';
        const pemicu = p.syarat ? perId.get(p.syarat.pemicuId) : undefined;
        const tag = p.syarat && pemicu && gaya === 'judul' ? teksMunculKarena(p, pemicu, tulisNilai(pemicu, jawaban[pemicu.id])) : null;
        const isiBaris = k ? (baris[p.id] ?? []) : [];
        keluar.push(
          <section key={p.id} className={gaya === 'judul' ? 'mt-[22px]' : ''}>
            {gaya === 'judul' && (
              <>
                <h2 className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-tinta">
                  {labelTampil(p)}
                  {tag && <Tag>{tag}</Tag>}
                </h2>
                {p.hint ? <p className="mb-3 mt-0.5 text-meta text-tinta-redup">{p.hint}</p> : <div className="mb-3" />}
              </>
            )}
            {gaya === 'label' && (
              <>
                <span className="mb-1 block text-meta font-medium text-zinc-600">
                  {labelTampil(p)}
                  {k && (
                    <span className="font-normal text-zinc-400">
                      {' '}
                      — {isiBaris.length} dari maks. {k.maks}
                    </span>
                  )}
                </span>
                {p.hint && <p className="mb-2 mt-0 text-meta text-tinta-redup">{p.hint}</p>}
              </>
            )}
            {k && (
              <Kelompok
                judul={p}
                k={k}
                perId={perId}
                isi={isiBaris}
                setIsi={(rows) => setBaris((x) => ({ ...x, [p.id]: rows }))}
                terbuka={terbuka[p.id]}
                setTerbuka={(nb) => setTerbuka((x) => ({ ...x, [p.id]: nb }))}
                tampil={tampil}
                pesanBaris={pesanBaris}
                hapusPesanBaris={hapusPesanBaris}
                pesanKelompok={() => {
                  const nomor = nomorPer.get(k.anggota[0]) ?? null;
                  return masalah.find((m) => m.kunci === null && m.nomor === nomor && !/^Baris \d+: /.test(m.pesan))?.pesan ?? null;
                }}
                mode={mode}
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
    <main
      className={R(
        'mx-auto w-full max-w-[960px] p-3 sm:p-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-6',
        'w-full p-3',
        'mx-auto grid w-full max-w-[960px] grid-cols-[220px_minmax(0,1fr)] items-start gap-6 p-6',
      )}
    >
      {/* Daftar langkah — laptop saja, menempel di atas (sticky). Yang sudah dikunjungi bisa diklik. */}
      <aside className={`${R('hidden lg:sticky lg:top-6 lg:block lg:self-start', 'hidden', 'sticky top-6 block self-start')} rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu`}>
        <div className="font-[Montserrat,sans-serif] text-[18px] font-extrabold leading-tight text-brand-600">
          infarm
          <small className="block text-[10px] font-semibold tracking-label text-soil">REKRUTMEN</small>
        </div>
        <ol className="mt-3.5">
          {[...langkah.map((l) => l.judul), 'Periksa ulang'].map((j, i) => {
            const kini = i === ke;
            const sudah = i < ke || i < dikunjungi;
            const bisa = i <= dikunjungi && !kini && siap;
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={!bisa}
                  onClick={() => pindah(i)}
                  className={`flex w-full items-center gap-2 rounded-lg p-1.5 text-left text-isi ${kini ? 'bg-brand-100 font-semibold text-brand-800' : sudah ? 'text-tinta hover:bg-zinc-50' : 'text-tinta-redup'}`}
                >
                  <span
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[11px] ${
                      kini ? 'border-brand-600 bg-brand-600 text-white' : sudah ? 'border-brand-200 bg-brand-100 text-brand-800' : 'border-zinc-300'
                    }`}
                  >
                    {i === nLangkah || (sudah && !kini) ? '✓' : i + 1}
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
        <h1 className="text-judul-modal font-bold text-tinta">{JUDUL_FORMULIR_LENGKAP}</h1>
        <p className="mt-1 text-dasar text-tinta-redup">Mohon diisi sebelum interview berlangsung. Bapak/Ibu boleh berhenti dan melanjutkan kapan saja lewat link yang sama.</p>
        <div className="mt-3.5 flex flex-wrap justify-between gap-2 text-label font-semibold uppercase tracking-label text-soil">
          <span>{ke < PERIKSA ? `Langkah ${ke + 1} dari ${nLangkah} · ${langkah[ke].judul}` : 'Periksa ulang sebelum dikirim'}</span>
          <span className={`font-medium normal-case tracking-normal ${simpan?.gagal ? 'text-rose-700' : 'text-brand-800'}`}>
            {/* Status yang jujur (review HRD 9 Desember 2026): dulu "Tersimpan otomatis" sudah tampil sebelum ada isian apa pun. */}
            {simpan?.gagal
              ? `Belum tersimpan · ${simpan.jam} — periksa internet`
              : kotor
                ? 'Menyimpan…'
                : simpan
                  ? `✓ Tersimpan · ${simpan.jam}`
                  : sementara
                    ? '✓ Melanjutkan isian yang tersimpan'
                    : 'Disimpan otomatis setelah Anda mengisi'}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
          <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
        </div>

        <fieldset disabled={!siap || sibuk} className="min-w-0">
          {ke < PERIKSA && gambarLangkah(langkah[ke].isi, ke === 0)}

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
              perId={perId}
              ambilDatar={ambilDatar}
              namaMasalah={(daftar) =>
                daftar
                  .map((m) => semua.find((q) => nomorPer.get(q.id) === m.nomor))
                  .filter((p): p is Pertanyaan => Boolean(p))
                  .map((p) => labelTampil(p).toLowerCase())
              }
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
          {kabar && kabar !== 'LANGKAH' && <div className="mt-3.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-isi text-rose-800">{kabar}</div>}

          <div className={`mt-[22px] border-t border-zinc-100 pt-4 ${R('flex flex-col-reverse gap-2 sm:flex-row sm:justify-between', 'flex flex-col-reverse gap-2', 'flex flex-row justify-between gap-2')}`}>
            <button type="button" onClick={() => pindah(ke - 1)} disabled={ke === 0} className={kelasTombol('sekunder', 'besar', `text-dasar ${R('w-full sm:w-auto', 'w-full', '')}`)}>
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

const LABEL_BAKU: Record<KunciBaku, string> = {
  nama: 'Nama lengkap (sesuai KTP)',
  email: 'Alamat email',
  telepon: 'No. HP / WhatsApp',
};

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="inline-block rounded-full bg-brand-100 px-2 py-px text-[11px] font-semibold normal-case tracking-normal text-brand-800">{children}</span>;
}
function TagAbu({ children }: { children: React.ReactNode }) {
  return <span className="inline-block rounded-full bg-zinc-100 px-2 py-px text-[11px] font-semibold normal-case tracking-normal text-zinc-600">{children}</span>;
}

/** Baris enam kolom; isian dari unit. */
function Grid({ units, mode, gambar }: { units: Unit[]; mode: Mode; gambar: (u: Unit) => React.ReactNode }) {
  return (
    <div className="grid grid-cols-6 gap-x-3">
      {units.map((u, i) => {
        const lebar = u.jenis === 'baku' ? 3 : rentangKolom(u.p.tata, lebarBawaan(u.p));
        return (
          <div key={i} className={`min-w-0 ${SPAN[mode][lebar]}`}>
            {gambar(u)}
          </div>
        );
      })}
    </div>
  );
}

/** Kotak pengelompok (`tata.kotak`) dan blok "jika" (syarat sama) — sisanya grid biasa. */
function Bungkus({ units, mode, gambar, dalamBaris = false }: { units: Unit[]; mode: Mode; gambar: (u: Unit) => React.ReactNode; dalamBaris?: boolean }) {
  const keluar: React.ReactNode[] = [];
  const kotakDari = (u: Unit) => (u.jenis === 'isian' ? u.p.tata?.kotak : undefined);
  const pemicuDari = (u: Unit) => (u.jenis === 'isian' && !dalamBaris ? (u.p.syarat?.pemicuId ?? null) : null);
  // Isian yang pemicunya centang tempelan tidak diberi garis "jika" (mockup F-05).
  const tempelan = new Set(units.map((x) => (x.jenis === 'isian' ? x.centang?.id : undefined)).filter(Boolean));
  const pemicuBaris = (u: Unit) => (u.jenis === 'isian' && dalamBaris && u.p.syarat && !tempelan.has(u.p.syarat.pemicuId) ? u.p.syarat.pemicuId : null);
  let i = 0;
  while (i < units.length) {
    const u = units[i];
    const kt = kotakDari(u);
    const pm = pemicuDari(u) ?? pemicuBaris(u);
    let j = i + 1;
    if (kt) {
      while (j < units.length && kotakDari(units[j]) === kt) j++;
      const t = (u as { p: Pertanyaan }).p.tata;
      keluar.push(
        <div key={i} className={`mb-3 rounded-[10px] border p-3.5 ${t?.kotakMuncul ? 'border-brand-200 bg-brand-25' : 'border-zinc-200 bg-white'}`}>
          <h3 className="mb-2.5 flex items-center justify-between gap-2 text-label font-semibold uppercase tracking-label text-soil">
            {kt}
            {t?.kotakCatatan && <TagAbu>{t.kotakCatatan}</TagAbu>}
          </h3>
          <Grid units={units.slice(i, j)} mode={mode} gambar={gambar} />
        </div>,
      );
    } else if (pm) {
      while (j < units.length && !kotakDari(units[j]) && (pemicuDari(units[j]) ?? pemicuBaris(units[j])) === pm) j++;
      keluar.push(
        <div key={i} className="border-l-[3px] border-brand-300 pl-3">
          <Grid units={units.slice(i, j)} mode={mode} gambar={gambar} />
        </div>,
      );
    } else {
      while (j < units.length && !kotakDari(units[j]) && !(pemicuDari(units[j]) ?? pemicuBaris(units[j]))) j++;
      keluar.push(<Grid key={i} units={units.slice(i, j)} mode={mode} gambar={gambar} />);
    }
    i = j;
  }
  return <>{keluar}</>;
}

function Kolom({ label, wajib, tag, salah, bawah, children }: { label: string; wajib: boolean; tag?: string | null; salah?: string | null; bawah?: string | null; children: React.ReactNode }) {
  return (
    <div className="mb-3.5 min-w-0">
      <span className="mb-1 block text-meta font-medium text-zinc-600">
        {label}
        {wajib ? <span className="text-rose-600"> *</span> : <span className="font-normal text-zinc-400"> (opsional)</span>}
        {tag && <span className="ml-1 rounded-md bg-soil-100 px-1.5 py-px text-[11px] font-medium text-soil-700">{tag}</span>}
      </span>
      {children}
      {salah && <span className="mt-1 block text-meta text-rose-700">⚠ {salah}</span>}
      {bawah && <span className="mt-1 block text-meta text-tinta-redup">{bawah}</span>}
    </div>
  );
}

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
          className={`rounded-lg border px-3 py-[7px] text-isi ${aktif(x.v) ? 'border-brand-600 bg-brand-100 font-semibold text-brand-800' : 'border-zinc-300 bg-white text-tinta'}`}
        >
          {x.t}
        </button>
      ))}
    </div>
  );
}

type PropsIsian = {
  p: Pertanyaan;
  ikut?: Pertanyaan;
  nilai: NilaiJawaban;
  nilaiIkut?: NilaiJawaban;
  ubah: (n: NilaiJawaban) => void;
  ubahIkut?: (n: NilaiJawaban) => void;
  salah: string | null;
  tag?: string | null;
  R: FnR;
  dalamBaris?: boolean;
  ringkasCentang?: (rc: { bagian: string[]; pisah?: string }) => string | null;
  /** Centang pemicu yang ditempel di bawah isian ini. */
  centang?: { p: Pertanyaan; nilai: NilaiJawaban; ubah: (n: NilaiJawaban) => void };
};

function Isian({ p, ikut, nilai, nilaiIkut, ubah, ubahIkut, salah, tag, R, dalamBaris = false, ringkasCentang, centang }: PropsIsian) {
  const teks = typeof nilai === 'string' ? nilai : '';
  const merah = salah ? kotakSalah : '';
  const t = p.tata;
  const label = labelTampil(p);

  // Centang untuk Ya/Tidak (mis. "Sama seperti alamat KTP", "Saya belum pernah bekerja").
  if (p.bentuk === 'YA_TIDAK' && t?.tampil === 'centang') {
    const ya = t.nilaiCentang ?? 'YA';
    const lepas = t.nilaiLepas ?? (ya === 'YA' ? 'TIDAK' : 'YA');
    const dicentang = teks === ya;
    const ganti = (c: boolean) => ubah(c ? ya : lepas);
    if (dalamBaris) {
      return (
        <label className="-mt-2 mb-3.5 flex items-center gap-1.5 text-meta text-tinta-redup">
          <input type="checkbox" checked={dicentang} onChange={(e) => ganti(e.target.checked)} className="h-[13px] w-[13px] accent-brand-600" />
          {t.teksCentang ?? label}
        </label>
      );
    }
    const rc = t.ringkasCentang;
    const ringkas = dicentang && rc ? (ringkasCentang?.(rc) ?? null) : null;
    return (
      <div className="mb-3">
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
          <input type="checkbox" checked={dicentang} onChange={(e) => ganti(e.target.checked)} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-brand-600" />
          <span className="text-dasar text-tinta">
            {rc ? <b>{t.teksCentang ?? label}</b> : (t.teksCentang ?? label)}
            {p.hint && <span className="mt-0.5 block text-meta text-tinta-redup">{p.hint}</span>}
          </span>
        </label>
        {dicentang && rc && (
          <div className="mt-2.5 rounded-[10px] border border-brand-200 bg-brand-25 p-3.5">
            <h3 className="mb-2.5 flex items-center justify-between gap-2 text-label font-semibold uppercase tracking-label text-soil">
              {rc.judul}
              {rc.tag && <Tag>{rc.tag}</Tag>}
            </h3>
            <p className="text-isi text-tinta">{ringkas ?? '—'}</p>
          </div>
        )}
        {dicentang && rc?.keterangan && <p className="mt-1 text-meta text-tinta-redup">{rc.keterangan}</p>}
        {salah && <span className="mt-1 block text-meta text-rose-700">⚠ {salah}</span>}
      </div>
    );
  }

  // Ya/Tidak di luar kartu berulang: satu baris, pertanyaan di kiri (mockup F-06/F-08).
  if (p.bentuk === 'YA_TIDAK' && !dalamBaris && t?.tampil !== 'tombol') {
    return (
      <div className="border-t border-zinc-100 py-3">
        <div className={R('flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between', 'flex flex-col gap-2', 'flex flex-row items-center justify-between gap-3.5')}>
          <p className="text-dasar text-tinta">
            {label}
            {p.wajib && <span className="text-rose-600"> *</span>}
          </p>
          <Segmen pilihan={[{ v: 'YA', t: 'Ya' }, { v: 'TIDAK', t: 'Tidak' }]} nilai={nilai} pilih={(v) => ubah(v)} />
        </div>
        {salah && <span className="mt-1 block text-meta text-rose-700">⚠ {salah}</span>}
      </div>
    );
  }

  if (p.bentuk === 'PERSETUJUAN') {
    const ok = teks === NILAI_SETUJU;
    return (
      <div className="mb-3.5">
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-brand-200 bg-brand-25 px-3 py-2.5">
          <input type="checkbox" checked={ok} onChange={(e) => ubah(e.target.checked ? NILAI_SETUJU : '')} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-brand-600" />
          <span className="text-isi text-tinta">
            {p.label} <span className="text-rose-600">*</span>
          </span>
        </label>
        {salah && <span className="mt-1 block text-meta text-rose-700">⚠ {salah}</span>}
      </div>
    );
  }

  const isiKotak = (q: Pertanyaan, v: string, set: (n: NilaiJawaban) => void) => (
    <input value={v} onChange={(e) => set(e.target.value)} placeholder={q.tata?.contoh} inputMode={q.bentuk === 'ANGKA' ? 'numeric' : undefined} className={`${kotak} ${merah}`} />
  );

  let kontrol: React.ReactNode;
  let bawahRp: string | null = null;
  // Nominal yang terbaca terlalu kecil ("5jt" → Rp 5) — peringatan amber, bukan tolak.
  let rpKecil: string | null = null;
  switch (p.bentuk) {
    case 'TEKS_PANJANG':
      kontrol = <TeksPanjang nilai={teks} ubah={ubah} kelas={`${kotak} ${merah}`} contoh={t?.contoh} />;
      break;
    case 'PILIHAN_SATU':
      kontrol = pakaiTombol(p) ? (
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
      kontrol = <Segmen banyak pilihan={p.pilihan.map((x) => ({ v: x, t: x }))} nilai={terpilih} pilih={(v) => ubah(terpilih.includes(v) ? terpilih.filter((y) => y !== v) : [...terpilih, v])} />;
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
      if (teks.trim() !== '' && a !== null) bawahRp = `Terbaca: ${tulisRupiahFormulir(a)}`;
      rpKecil = peringatanRupiahKecil(a);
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
      if (r) bawahRp = `Terbaca: ${tulisRupiahFormulir(r.dari)} – ${tulisRupiahFormulir(r.sampai)}`;
      rpKecil = r ? peringatanRupiahKecil(r.dari) ?? peringatanRupiahKecil(r.sampai) : null;
      break;
    }
    case 'ANGKA':
      kontrol = t?.tampil === 'tahun' ? <IsianTahun nilai={teks} ubah={ubah} kelas={`${kotak} ${merah}`} /> : isiKotak(p, teks, ubah);
      break;
    case 'EMAIL':
      kontrol = <input value={teks} onChange={(e) => ubah(e.target.value)} inputMode="email" placeholder={t?.contoh} className={`${kotak} ${merah}`} />;
      break;
    case 'TELEPON':
      kontrol = <input value={teks} onChange={(e) => ubah(e.target.value)} inputMode="tel" placeholder={t?.contoh ?? '08…'} className={`${kotak} ${merah}`} />;
      break;
    default:
      kontrol = isiKotak(p, teks, ubah);
  }

  // "Anak ke- [ ] dari [ ] bersaudara" — isian berikutnya menempel di baris yang sama.
  if (ikut && ubahIkut) {
    const ti = typeof nilaiIkut === 'string' ? nilaiIkut : '';
    kontrol = (
      <div className="flex items-center gap-2">
        {ikut.tata?.sebaris?.sebelum && <span className="shrink-0 text-dasar">{ikut.tata.sebaris.sebelum}</span>}
        {kontrol}
        {ikut.tata?.sebaris?.antara && <span className="shrink-0 text-dasar">{ikut.tata.sebaris.antara}</span>}
        {isiKotak(ikut, ti, ubahIkut)}
        {ikut.tata?.sebaris?.sesudah && <span className="shrink-0 text-dasar">{ikut.tata.sebaris.sesudah}</span>}
      </div>
    );
  }

  return (
    <Kolom label={label} wajib={p.wajib} tag={tag} salah={salah}>
      {kontrol}
      {centang && (
        <label className="mt-1.5 flex items-center gap-1.5 text-meta text-tinta-redup">
          <input
            type="checkbox"
            checked={centang.nilai === (centang.p.tata?.nilaiCentang ?? 'YA')}
            onChange={(e) => centang.ubah(e.target.checked ? (centang.p.tata?.nilaiCentang ?? 'YA') : (centang.p.tata?.nilaiLepas ?? 'TIDAK'))}
            className="h-[13px] w-[13px] accent-brand-600"
          />
          {centang.p.tata?.teksCentang ?? labelTampil(centang.p)}
        </label>
      )}
      {bawahRp && <span className="mt-1 block text-meta font-semibold text-brand-800">{bawahRp}</span>}
      {rpKecil && <span className="mt-1 block rounded-md bg-amber-50 px-2 py-1 text-meta text-amber-800">{rpKecil}</span>}
      {p.hint && <span className="mt-1 block text-meta text-tinta-redup">{p.hint}</span>}
    </Kolom>
  );
}

function TeksPanjang({ nilai, ubah, kelas, contoh }: { nilai: string; ubah: (n: NilaiJawaban) => void; kelas: string; contoh?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(70, el.scrollHeight + 2)}px`;
  }, [nilai]);
  return <textarea ref={ref} value={nilai} placeholder={contoh} onChange={(e) => ubah(e.target.value)} rows={3} className={`${kelas} block resize-none`} />;
}

/** Rupiah dengan titik ribuan SELAGI diketik; yang disimpan angka bulat. Kursor dipulihkan. */
function IsianRibuan({ nilai, ubah, kelas, label }: { nilai: string; ubah: (n: NilaiJawaban) => void; kelas: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const kursor = useRef<number | null>(null);
  const tampilan = titikRibuan(nilai.replace(/\D/g, ''));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || kursor.current === null || document.activeElement !== el) return;
    let n = kursor.current;
    let pos = 0;
    while (pos < tampilan.length && n > 0) {
      if (/\d/.test(tampilan[pos])) n--;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    kursor.current = null;
  }, [tampilan]);
  return (
    <input
      ref={ref}
      value={tampilan}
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
  const tahun: number[] = [];
  for (let t = new Date().getFullYear(); t >= 1940; t--) tahun.push(t);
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
  const daftar: number[] = [];
  for (let t = Math.min(new Date().getFullYear() + 5, TAHUN_BULAN_TAHUN.sampai); t >= TAHUN_BULAN_TAHUN.dari; t--) daftar.push(t);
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

/** Angka tahun sebagai kotak pilihan (mockup F-04: Tahun masuk / lulus). */
function IsianTahun({ nilai, ubah, kelas }: { nilai: string; ubah: (n: NilaiJawaban) => void; kelas: string }) {
  const daftar: number[] = [];
  for (let t = new Date().getFullYear() + 5; t >= 1960; t--) daftar.push(t);
  return (
    <select value={nilai} onChange={(e) => ubah(e.target.value)} className={kelas}>
      <option value="">— pilih —</option>
      {daftar.map((t) => (
        <option key={t} value={String(t)}>
          {t}
        </option>
      ))}
    </select>
  );
}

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
  hapusPesanBaris,
  pesanKelompok,
  mode,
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
  /** Galat isian di baris ini hilang begitu isiannya diubah (sama dengan isian di luar kartu). */
  hapusPesanBaris: (id: string, b: number) => void;
  pesanKelompok: () => string | null;
  mode: Mode;
  R: FnR;
}) {
  const anggota = k.anggota.map((id) => perId.get(id)).filter((p): p is Pertanyaan => Boolean(p));
  const adaWajib = anggota.some((p) => p.wajib);
  const barisBaru = () => Object.fromEntries(anggota.filter((p) => p.tata?.bawaan !== undefined).map((p) => [p.id, p.tata!.bawaan as string]));
  const t = judul.tata;
  // bolehKosong: kelompok boleh nol kartu walau isiannya wajib — mulai 0, "+ Tambah" (Saudara, Anak, Pelatihan).
  const rows = isi.length ? isi : (adaWajib && !t?.bolehKosong) || t?.barisAwal ? [barisBaru()] : [];
  const kata = t?.namaBaris ?? (judul.label.trim().split(/\s+/)[0] || 'Baris');
  const buka = terbuka ?? rows.length - 1;
  const lengkap = (r: Record<string, NilaiJawaban>) => {
    const vis = tampilBaris(anggota, new Map(Object.entries(r)), tampil);
    const terisi = anggota.some((p) => !kosong(r[p.id]) && p.tata?.bawaan === undefined);
    return terisi && anggota.every((p) => !vis.has(p.id) || !p.wajib || !kosong(r[p.id]));
  };
  const tulis = (b: number, id: string, n: NilaiJawaban) => {
    setIsi(rows.map((r, i) => (i === b ? { ...r, [id]: n } : r)));
    hapusPesanBaris(id, b);
  };
  const pk = pesanKelompok();
  const teksTambah = t?.teksTambah ?? 'sisa';

  return (
    <div className="mb-1">
      {rows.map((r, b) => {
        const vis = tampilBaris(anggota, new Map(Object.entries(r)), tampil);
        const adaGalat = anggota.some((p) => pesanBaris(p, b));
        const judulBaris = `${kata} ${b + 1}${b === 0 && t?.catatanBaris1 ? ` · ${t.catatanBaris1}` : ''}`;
        if (b !== buka && lengkap(r) && !adaGalat) {
          const ambil = pembacaBaris(anggota, new Map(Object.entries(r)), vis);
          const ringkas = t?.ringkasBaris
            ? isiBarisRingkas(t.ringkasBaris, ambil)
            : anggota
                .filter((q) => vis.has(q.id) && !kosong(r[q.id]) && q.bentuk !== 'TEKS_PANJANG' && q.bentuk !== 'YA_TIDAK')
                .slice(0, 3)
                .map((q) => tulisNilai(q, r[q.id]))
                .join(' · ');
          const [utama, ...sisa] = (ringkas ?? '').split(' · ');
          return (
            <div key={b} className="mb-3 rounded-[10px] border border-zinc-200 bg-white p-3.5">
              <h3 className="mb-2.5 flex items-center justify-between gap-2 text-label font-semibold uppercase tracking-label text-soil">
                {`${kata} ${b + 1}`} <Tag>lengkap</Tag>
              </h3>
              <div className="flex flex-wrap justify-between gap-2 text-isi">
                <span>
                  <b>{utama}</b>
                  {sisa.map((x) => ` · ${x}`)}
                </span>
                <button type="button" onClick={() => setTerbuka(b)} className="font-semibold text-brand-600 hover:text-brand-750">
                  Buka
                </button>
              </div>
            </div>
          );
        }
        const units: Unit[] = [];
        for (const p of anggota) {
          if (!vis.has(p.id)) continue;
          const akhir = units[units.length - 1];
          if (p.tata?.sebaris && akhir && akhir.jenis === 'isian' && !akhir.ikut) akhir.ikut = p;
          else units.push({ jenis: 'isian', p });
        }
        // Mockup F-05: centang pemicu digambar DI BAWAH isian yang disembunyikannya
        // ("Berhenti bekerja" + "Masih bekerja di sini"); data tetap pemicu-dulu.
        for (let i = 0; i < units.length - 1; i++) {
          const u = units[i], n = units[i + 1];
          if (u.jenis === 'isian' && n.jenis === 'isian' && adalahCentang(u.p) && !u.ikut && n.p.syarat?.pemicuId === u.p.id) {
            n.centang = u.p;
            units.splice(i, 1);
          }
        }
        const gambar = (u: Unit) =>
          u.jenis !== 'isian' ? null : (
            <Isian
              p={u.p}
              ikut={u.ikut}
              nilai={r[u.p.id] ?? null}
              nilaiIkut={u.ikut ? (r[u.ikut.id] ?? null) : null}
              ubah={(n) => tulis(b, u.p.id, n)}
              ubahIkut={u.ikut ? (n) => tulis(b, u.ikut!.id, n) : undefined}
              salah={pesanBaris(u.p, b)}
              R={R}
              dalamBaris
              centang={u.centang ? { p: u.centang, nilai: r[u.centang.id] ?? null, ubah: (n) => tulis(b, u.centang!.id, n) } : undefined}
            />
          );
        return (
          <div key={b} className="mb-3 rounded-[10px] border border-zinc-200 bg-white p-3.5">
            <h3 className="mb-2.5 flex items-center justify-between gap-2 text-label font-semibold uppercase tracking-label text-soil">
              <span className="flex items-center gap-2">
                {judulBaris}
                {t?.tagBaris && <TagAbu>{t.tagBaris}</TagAbu>}
              </span>
              {(rows.length > 1 || !adaWajib || t?.bolehKosong) && (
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
            </h3>
            <Bungkus units={units} mode={mode} gambar={gambar} dalamBaris />
          </div>
        );
      })}
      {pk && <p className="mb-2 text-meta text-rose-700">⚠ {pk}</p>}
      <button
        type="button"
        disabled={rows.length >= k.maks}
        onClick={() => {
          setIsi([...rows, barisBaru()]);
          setTerbuka(rows.length);
        }}
        className="rounded-lg border border-dashed border-brand-300 bg-white px-3 py-2 text-isi font-semibold text-brand-800 disabled:opacity-40"
      >
        + Tambah {(t?.kataTambah ?? kata).toLowerCase()}
      </button>
      {teksTambah !== 'tidak' && (
        <span className="ml-1.5 text-meta text-tinta-redup">
          {teksTambah === 'maks' ? `maks. ${k.maks}` : rows.length >= k.maks ? `sudah maksimal ${k.maks}` : `bisa ${k.maks - rows.length} lagi`}
        </span>
      )}
    </div>
  );
}

/** Halaman Periksa ulang: ringkasan per langkah (`tata.ringkas` judul langkah) + Ubah. */
function PeriksaUlang({
  langkah,
  masalah,
  masalahLangkah,
  jawaban,
  baris,
  tampil,
  kelompok,
  anggotaKelompok,
  perId,
  ambilDatar,
  namaMasalah,
  ubahKe,
  R,
}: {
  langkah: { judul: string; judulP: Pertanyaan | null; isi: Pertanyaan[] }[];
  masalah: MasalahIsian[];
  masalahLangkah: (i: number, daftar: MasalahIsian[]) => MasalahIsian[];
  jawaban: Record<string, NilaiJawaban>;
  baris: Record<string, Record<string, NilaiJawaban>[]>;
  tampil: Set<string>;
  kelompok: Map<string, { maks: number; anggota: string[] }>;
  anggotaKelompok: Set<string>;
  perId: Map<string, Pertanyaan>;
  ambilDatar: (tok: string) => string | null;
  namaMasalah: (daftar: MasalahIsian[]) => string[];
  ubahKe: (i: number) => void;
  R: FnR;
}) {
  const belum = langkah.map((_, i) => masalahLangkah(i, masalah));
  return (
    <section className="mt-[22px]">
      <h2 className="text-[15px] font-bold text-tinta">Periksa ulang sebelum dikirim</h2>
      <p className="mb-3 mt-0.5 text-meta text-tinta-redup">
        Mohon baca sekali lagi. Setelah dikirim, jawaban tidak bisa diubah. Tekan <b>Ubah</b> untuk kembali ke langkahnya.
      </p>
      {langkah.map((l, i) => {
        const datar = l.isi.filter((p) => tampil.has(p.id) && !adalahJudul(p.bentuk) && !anggotaKelompok.has(p.id));
        const yt = datar.filter((p) => p.bentuk === 'YA_TIDAK' && p.tata?.tampil !== 'centang');
        const ambil = (tok: string): string | null => {
          if (tok === 'ya') return String(yt.filter((p) => jawaban[p.id] === 'YA').length);
          if (tok === 'yt') return String(yt.length);
          if (tok === 'terjawab') return String(datar.filter((p) => !kosong(jawaban[p.id])).length);
          if (tok === 'total') return String(datar.length);
          return ambilDatar(tok);
        };
        const ringkas = l.judulP?.tata?.ringkas;
        // SEMUA isian yang terjawab, termasuk jawaban panjang (review HRD 9 Desember
        // 2026). Dulu tanpa ringkasan hanya 4 isian pertama yang tampil dan jawaban
        // panjang (mis. alamat) dibuang, padahal kalimat di atas meminta kandidat
        // membaca semuanya sekali lagi.
        const semua: [string, string][] = datar
          .filter((p) => !kosong(jawaban[p.id]))
          .map((p) => [labelTampil(p), tulisNilaiJawaban(p.bentuk, jawaban[p.id])] as [string, string]);
        const rows: [string, string][] = ringkas
          ? ringkas.map((b) => [b.label, isiBarisRingkas(b, ambil) ?? '—'] as [string, string])
          : semua;
        return (
          <div key={i} className="mb-2.5 rounded-[10px] border border-zinc-200">
            <div className="flex items-center justify-between gap-2 rounded-t-[10px] border-b border-zinc-100 bg-zinc-50 px-3.5 py-2.5">
              <b className="text-isi">
                {i + 1}. {l.judul}{' '}
                {belum[i].length > 0 && (
                  <span className="ml-1 rounded-full bg-amber-100 px-2 py-px text-[11px] font-semibold text-amber-800">{belum[i].length} isian belum lengkap</span>
                )}
              </b>
              <button type="button" onClick={() => ubahKe(i)} className="text-isi font-semibold text-brand-600 hover:text-brand-750">
                Ubah
              </button>
            </div>
            <dl className={`m-0 px-3.5 py-2.5 text-isi ${R('grid gap-1 sm:grid-cols-[170px_1fr] sm:gap-x-3', 'grid gap-1', 'grid grid-cols-[170px_1fr] gap-x-3 gap-y-1')}`}>
              {rows.map(([a, b], j) => (
                <Fragment key={j}>
                  <dt className="text-tinta-redup">{a}</dt>
                  <dd className="m-0 min-w-0 whitespace-pre-wrap break-words">{b}</dd>
                </Fragment>
              ))}
            </dl>
            {/* Ringkasan buatan HRD (tata.ringkas) menggabungkan isian; isian aslinya tetap bisa dibaca utuh. */}
            {ringkas && semua.length > 0 && (
              <details className="border-t border-zinc-100 px-3.5 py-2 text-isi">
                <summary className="cursor-pointer text-meta font-semibold text-brand-600">Lihat semua isian ({semua.length})</summary>
                <dl className={`m-0 mt-2 ${R('grid gap-1 sm:grid-cols-[170px_1fr] sm:gap-x-3', 'grid gap-1', 'grid grid-cols-[170px_1fr] gap-x-3 gap-y-1')}`}>
                  {semua.map(([a, b], j) => (
                    <Fragment key={j}>
                      <dt className="text-tinta-redup">{a}</dt>
                      <dd className="m-0 min-w-0 whitespace-pre-wrap break-words">{b}</dd>
                    </Fragment>
                  ))}
                </dl>
              </details>
            )}
          </div>
        );
      })}
      {belum.map((daftar, i) =>
        daftar.length > 0 ? (
          <div key={i} className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-isi text-amber-900">
            Langkah {i + 1} masih ada {daftar.length} isian wajib yang kosong ({namaMasalah(daftar).join(', ')}). Tekan <b>Ubah</b> pada {langkah[i].judul} untuk
            melengkapinya.
          </div>
        ) : null,
      )}
    </section>
  );
}
