'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LogoKandidat } from '@/app/_ui/LogoKandidat';
import { useSiap } from '@/app/_ui/useSiap';
import {
  adalahJudul,
  bacaRupiah,
  bacaTautan,
  butuhPilihan,
  kelompokBerulang,
  langkahForm,
  NAMA_BULAN,
  nomorPertanyaan,
  periksaIsianKandidat,
  TAHUN_BULAN_TAHUN,
  tulisRentangRupiah,
  tulisRupiah,
  type BentukJawaban,
  type IsianKandidat,
  type MasalahIsian,
  type NilaiJawaban,
  type PilihanLowongan,
  TANPA_NASKAH,
} from '@/lib/screening';
import { PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { BATAS_FORMULIR_LENGKAP, JUDUL_FORMULIR_LENGKAP } from '@/lib/profil-kandidat';
import { NaskahTampil } from '@/app/_ui/NaskahTampil';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { KELAS_ISIAN_KANDIDAT } from '@/app/hrd/_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import type { SyaratTampil } from '@/lib/syarat-tampil';
import type { Tata } from '@/lib/tata-isian';

/**
 * Form screening sebagaimana dilihat kandidat.
 *
 * Rangkanya sengaja seperti komponen `Pratinjau` di halaman HRD — HRD menyusun
 * naskahnya di sana dan harus bisa memperkirakan hasilnya. Keduanya TIDAK
 * disatukan jadi satu komponen: perubahan kecil pada tampilan HRD akan langsung
 * merembet ke halaman yang dibaca orang luar, dan itu bukan jenis kejutan yang
 * pantas ditanggung orang yang sedang dinilai.
 *
 * Pemeriksaan isian dijalankan lewat `periksaIsianKandidat()` — fungsi yang sama
 * yang dipakai server. Kalau layar memakai aturannya sendiri, dua aturan itu
 * pasti menyimpang, dan penyimpangannya muncul sebagai "sudah saya isi kok
 * ditolak" dari orang yang tidak bisa memperbaiki apa pun.
 */

export type Pertanyaan = {
  id: string;
  label: string;
  bentuk: BentukJawaban;
  hint: string | null;
  pilihan: string[];
  wajib: boolean;
  /** Tautan bahan soal tes teknis (M1). */
  tautanBahan?: string | null;
  /** Kelompok berulang (M1b, K-J) — hanya pada judul bagian formulir data diri. */
  berulang?: boolean;
  maksBaris?: number | null;
  /** "Tampil hanya jika…" (26 Nov 2026) — pemicunya berupa id. Hanya formulir data diri. */
  syarat?: SyaratTampil | null;
  /** Judul yang tidak memulai langkah baru (26 Nov 2026). */
  subBagian?: boolean;
  /** Petunjuk tampilan formulir data diri (26 Nov 2026). */
  tata?: Tata | null;
};

/** Satu bagian pertanyaan. Satu tautan bisa memuat beberapa. */
export type FormBagian = {
  judul: string;
  versi: number | null;
  /**
   * Bagian ini UJIAN TULIS, bukan pertanyaan screening.
   *
   * Hanya mengubah kepala bagiannya. Kotak isian, penomoran, dan pemeriksaannya
   * persis sama — dan memang harus sama: ujian dikirim lewat tautan yang sama,
   * disimpan di tempat yang sama, dan diperiksa aturan yang sama.
   */
  ujian: boolean;
  /** Petunjuk pengerjaan tes teknis (M1) — tampil sebelum soal. */
  petunjuk?: string | null;
  /**
   * Soal dinomori (M1b, K-M): prescreening & tes teknis ya, formulir data diri
   * tidak. Nomornya dari `nomorPertanyaan()` — sama dengan teks WhatsApp.
   */
  bernomor?: boolean;
  pertanyaan: Pertanyaan[];
};

type Props = {
  token: string;
  /**
   * Naskah ketentuan. **Null kalau lowongannya tidak memakainya**
   * (28 Agustus 2026) — halamannya tetap tampil dan tetap bisa dikirim, yang
   * hilang cuma bagian perjanjiannya beserta tulisan tombol yang berasal
   * darinya.
   */
  naskah: {
    judul: string;
    versi: number | null;
    isi: string;
    labelSetuju: string;
    labelTolak: string;
  } | null;
  forms: FormBagian[];
  isianBaku: { kunci: string; label: string }[];
  pilihan: PilihanLowongan;
  awal: { nama: string; email: string; jabatan: string; posisi: string; telepon?: string };
  /**
   * Tanggal batas link, ditulis di kepala halaman. KOSONG untuk tes teknis di
   * dalam link psikotes (keputusan pemilik 20 November 2026): undangannya sengaja
   * menulis "24 jam", jadi halaman di dalam link yang sama tidak boleh membuka
   * tanggal batas aslinya. /s/ (prescreening, data diri, tes teknis lama) tetap.
   */
  berlakuSampai: string | null;
  /** Formulir data diri (M1b): berlangkah, ber-WhatsApp, disimpan sementara. */
  dataDiri?: boolean;
  /** T043: kandidat sudah mengisi formulir singkat di /t — nama, email, WA tidak ditanya ulang. */
  sudahDiisiPertama?: boolean;
  /** Isian sementara milik tautan ini — melanjutkan dari langkah terakhir (K-I). */
  sementara?: { isian: IsianKandidat; langkah: number } | null;
  /**
   * Tes teknis ALUR GABUNG (9i Tahap 6): dibuka lewat link `/t/`, dikirim ke
   * route kandidat sendiri, TANPA isian baku (diisi server dari data diri), tanpa
   * pilihan "tidak bersedia", dan disimpan sementara otomatis (9i butir 18).
   * `kembali` = alamat daftar tes.
   */
  tesTeknis?: { alamat: string; kembali: string } | null;
  /**
   * Link tes teknis LAMA lewat `/s/` (jenis UJIAN, terbit sebelum alur gabung):
   * judulnya "Tes teknis", bukan "Form screening" (12 November 2026, pertanyaan
   * HRD nomor 4 di COPY_AUDIT.md). Hanya judul — jalur kirim & isiannya tetap
   * milik `/s/`.
   */
  tesTeknisLama?: boolean;
};

const kotak =
  `${KELAS_ISIAN_KANDIDAT} mt-1 w-full`;

/** Kalimat formulir data diri — ditulis pemilik 30 Oktober 2026; HRD boleh menggantinya. */
// T043: nama dibedakan dari formulir pertama di /t ("singkat").
const JUDUL_DATA_DIRI = JUDUL_FORMULIR_LENGKAP;
const KAKI_DATA_DIRI = 'Ada pertanyaan? Balas pesan undangan interview dari tim rekrutmen.';
// Tes teknis alur gabung dibuka dari link psikotes (/t), jadi pesannya undangan psikotes.
/** Pengganti tanggal batas di tes teknis link psikotes (20 November 2026) — tanpa tanggal & jam. */
export const KALIMAT_BATAS_TES_TEKNIS =
  'Selesaikan sebelum masa berlaku link habis. Jawaban tersimpan otomatis selama Anda mengetik, dan hanya bisa dikirim satu kali.';
const KAKI_TES_TEKNIS = 'Ada pertanyaan? Balas pesan undangan psikotes dari tim rekrutmen.';

/** Jam WIB untuk "Tersimpan · 10.31". */
function jamSimpan(): string {
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date());
}

export default function FormScreeningKandidat({
  token,
  naskah,
  forms,
  isianBaku,
  pilihan,
  awal,
  berlakuSampai,
  dataDiri = false,
  sudahDiisiPertama = false,
  sementara = null,
  tesTeknis = null,
  tesTeknisLama = false,
}: Props) {
  const alamat = tesTeknis?.alamat ?? `/api/screening/${token}`;
  const s0 = sementara?.isian;
  const [nama, setNama] = useState(s0?.nama ?? awal.nama);
  const [email, setEmail] = useState(s0?.email ?? awal.email);
  const [telepon, setTelepon] = useState(s0?.telepon ?? awal.telepon ?? '');
  // V2 (20 November 2026): di formulir data diri lengkap jenjang & posisi DIKUNCI
  // ke lowongan tautannya, sama seperti formulir psikotes. Server ikut menolak
  // kiriman yang berbeda (`kunciLowonganDataDiri()`).
  const lowonganTerkunci = dataDiri && awal.jabatan !== '' && awal.posisi !== '';
  const [jabatan, setJabatan] = useState(lowonganTerkunci ? awal.jabatan : s0?.jabatan || awal.jabatan);
  const [posisi, setPosisi] = useState(lowonganTerkunci ? awal.posisi : s0?.posisi || awal.posisi);
  const [jawaban, setJawaban] = useState<Record<string, NilaiJawaban>>(() =>
    Object.fromEntries((s0?.jawaban ?? []).filter((j) => j.baris === undefined).map((j) => [j.questionId, j.nilai])),
  );
  /** Kelompok berulang (K-J): id judul → baris → id pertanyaan → nilai. */
  const [baris, setBaris] = useState<Record<string, Record<string, NilaiJawaban>[]>>(() =>
    Object.fromEntries(
      (s0?.jawaban ?? [])
        .filter((j) => j.baris !== undefined)
        .map((j) => [j.questionId, (j.baris ?? []).map((b) => Object.fromEntries(b.map((x) => [x.questionId, x.nilai])))]),
    ),
  );

  const [masalah, setMasalah] = useState<MasalahIsian[]>([]);
  const [kabar, setKabar] = useState<string | null>(null);
  const [selesai, setSelesai] = useState<string | null>(null);
  const [menolak, setMenolak] = useState(false);
  // Tes teknis hanya bisa dikirim sekali (review HRD 1 Desember 2026, #6):
  // penekanan pertama "Kirim jawaban" membuka penegasan, bukan mengirim.
  const [tanyaKirim, setTanyaKirim] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [simpanKabar, setSimpanKabar] = useState<string | null>(null);
  const siap = useSiap();

  /**
   * Seluruh pertanyaan dari semua form, dalam satu urutan.
   *
   * Nomor yang dipakai memeriksa isian dihitung MENYELURUH, bukan per form —
   * kalau per form, "pertanyaan 2 belum dijawab" bisa menunjuk tiga kotak
   * berbeda di satu halaman, dan yang membacanya tidak punya cara mengetahui
   * yang mana.
   */
  const semuaPertanyaan = useMemo(() => forms.flatMap((f) => f.pertanyaan), [forms]);

  /**
   * Nomor tiap pertanyaan, dihitung MENYELURUH dan lewat fungsi yang sama yang
   * dipakai server. Judul bagian dilewati.
   */
  const nomorPer = useMemo(() => {
    const nomor = nomorPertanyaan(semuaPertanyaan);
    return new Map(semuaPertanyaan.map((p, i) => [p.id, nomor[i]]));
  }, [semuaPertanyaan]);

  /** Kelompok berulang — pembaca yang SAMA dengan server (`kelompokBerulang`). */
  const kelompok = useMemo(() => kelompokBerulang(semuaPertanyaan), [semuaPertanyaan]);

  const isian: IsianKandidat = useMemo(() => {
    const anggota = new Set([...kelompok.values()].flatMap((k) => k.anggota));
    const datar = semuaPertanyaan
      .filter((p) => !anggota.has(p.id) && !kelompok.has(p.id))
      .map((p) => ({ questionId: p.id, nilai: jawaban[p.id] ?? null }));
    const berbaris = [...kelompok].map(([judulId, k]) => ({
      questionId: judulId,
      nilai: null,
      baris: (baris[judulId] ?? []).map((b) => k.anggota.map((id) => ({ questionId: id, nilai: b[id] ?? null }))),
    }));
    return {
      nama,
      email,
      jabatan,
      posisi,
      ...(dataDiri ? { telepon } : {}),
      jawaban: [...datar, ...berbaris],
    };
  }, [nama, email, telepon, jabatan, posisi, jawaban, baris, semuaPertanyaan, kelompok, dataDiri]);

  const labelBaku = (kunci: string, bawaan: string) =>
    isianBaku.find((i) => i.kunci === kunci)?.label ?? bawaan;

  const pesanUntuk = (kunci: string | null, nomor: number | null) =>
    masalah.find((m) => m.kunci === kunci && m.nomor === nomor)?.pesan ?? null;

  /**
   * LANGKAH formulir data diri (M1b, 24 Oktober 2026, K-I). Satu langkah = satu
   * kelompok, dipotong `langkahForm()` di setiap judul bagian; bagian awal tiap
   * form ikut langkahnya sendiri. Langkah pertama memuat isian baku. Bukan
   * formulir data diri = satu langkah berisi semuanya (prescreening & tes
   * teknis tetap satu gulungan).
   */
  const langkah = useMemo(() => {
    if (!dataDiri) return [{ judul: null as string | null, bagian: forms }];
    const hasil: { judul: string | null; bagian: FormBagian[] }[] = [];
    forms.forEach((f, fi) => {
      for (const l of langkahForm(f.pertanyaan)) {
        const isi = f.pertanyaan.slice(l.dari, l.sampai);
        const pertama = fi === 0 && l.dari === 0;
        if (isi.length === 0 && !pertama) continue;
        hasil.push({ judul: l.judul ?? (pertama ? null : f.judul), bagian: [{ ...f, pertanyaan: isi }] });
      }
    });
    return hasil.length ? hasil : [{ judul: null, bagian: [] }];
  }, [dataDiri, forms]);
  const [langkahKe, setLangkahKe] = useState(() =>
    Math.min(Math.max(sementara?.langkah ?? 0, 0), Math.max(langkah.length - 1, 0)),
  );
  const terakhir = langkahKe >= langkah.length - 1;

  const pertanyaanTerbit = () =>
    semuaPertanyaan.map((p) => ({
      id: p.id,
      label: p.label,
      bentuk: p.bentuk,
      pilihan: p.pilihan,
      wajib: p.wajib,
      berulang: p.berulang ?? false,
      maksBaris: p.maksBaris ?? null,
    }));

  /**
   * Isian diperiksa SEBELUM pilihan apa pun atas SoW dikirim — termasuk "tidak
   * bersedia" (20 Oktober 2026, keputusan HRD): kandidat mengisi semua
   * jawaban dulu, baru memilih di akhir, dan jawabannya tersimpan di kedua
   * pilihan. Pemeriksanya sama dengan server.
   */
  function periksaDulu(): boolean {
    const temuan = periksaIsianKandidat(pertanyaanTerbit(), isian, pilihan, { telepon: dataDiri });

    setMasalah(temuan);
    if (temuan.length > 0) {
      setKabar('Ada isian yang belum benar. Periksa keterangan merah di atas.');
      return false;
    }
    return true;
  }

  /**
   * Pemeriksaan SATU langkah sebelum Lanjut (K-I) — aturan yang sama, disaring
   * ke isian baku (langkah pertama) dan nomor pertanyaan langkah itu.
   */
  function periksaLangkah(ke: number): boolean {
    const nomorLangkah = new Set(
      langkah[ke].bagian.flatMap((b) => b.pertanyaan.map((p) => nomorPer.get(p.id) ?? null)).filter((n) => n !== null),
    );
    const temuan = periksaIsianKandidat(pertanyaanTerbit(), isian, pilihan, { telepon: dataDiri }).filter((m) =>
      m.kunci !== null ? ke === 0 : m.nomor !== null && nomorLangkah.has(m.nomor),
    );
    setMasalah(temuan);
    if (temuan.length > 0) {
      setKabar('Ada isian yang belum benar di langkah ini. Periksa keterangan merah di atas.');
      return false;
    }
    setKabar(null);
    return true;
  }

  /**
   * Simpan sementara di server tiap pindah langkah (K-I). BUKAN mengirim:
   * server tidak mengubah status, isian baku, maupun riwayat. Kegagalannya
   * tidak menahan perpindahan — disebut kecil saja.
   */
  async function simpanSementaraKe(ke: number) {
    try {
      const res = await fetch(alamat, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'SIMPAN_SEMENTARA', langkah: ke, isian }),
      });
      if (tesTeknis) {
        setSimpanKabar(res.ok ? `Tersimpan · ${jamSimpan()}` : 'Belum tersimpan. Jangan tutup halaman ini.');
        if (res.ok) setKotor(false);
      } else {
        setSimpanKabar(res.ok ? 'Isian tersimpan sementara.' : 'Isian belum tersimpan sementara. Jangan tutup halaman ini.');
      }
    } catch {
      setSimpanKabar('Isian belum tersimpan sementara. Jangan tutup halaman ini.');
    }
  }

  // Tes teknis disimpan sementara otomatis (9i butir 18) — tanpa langkah, jadi
  // tanpa tombol Lanjut yang memicunya. Review HRD 9 Desember 2026: jedanya dulu
  // 2,5 detik dan ketikan di jeda itu HILANG kalau halaman ditutup, tanpa tanda
  // apa pun. Sekarang 1 detik, disimpan sekali lagi saat halaman ditinggal
  // (`keepalive`), peramban bertanya dulu kalau ada yang belum tersimpan, dan
  // keadaannya ditulis dengan kata.
  // Dibandingkan ISINYA dengan isian saat halaman dibuka, bukan "lewati render
  // pertama": efek dijalankan dua kali di StrictMode, dan isian yang terisi dari
  // lamaran membuat status langsung "Menyimpan…" sebelum kandidat mengetik apa pun
  // (uji staging 10 Desember 2026). Sekali berubah, setiap perubahan berikutnya disimpan.
  const isianAwal = useRef<string | null>(null);
  const sudahBerubah = useRef(false);
  const [kotor, setKotor] = useState(false);
  useEffect(() => {
    if (!tesTeknis) return;
    const j = JSON.stringify(isian);
    if (isianAwal.current === null) isianAwal.current = j;
    if (!sudahBerubah.current && j === isianAwal.current) return;
    sudahBerubah.current = true;
    setKotor(true);
    setSimpanKabar('Belum tersimpan — menyimpan…');
    const t = setTimeout(() => void simpanSementaraKe(0), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isian, tesTeknis]);
  const tinggalRef = useRef<() => void>(() => undefined);
  tinggalRef.current = () => {
    if (!tesTeknis || !kotor || selesai) return;
    void fetch(alamat, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aksi: 'SIMPAN_SEMENTARA', langkah: 0, isian }),
    }).catch(() => undefined);
  };
  const kotorRef = useRef(false);
  kotorRef.current = Boolean(tesTeknis && kotor && !selesai);
  useEffect(() => {
    if (!tesTeknis) return;
    const tinggal = () => tinggalRef.current();
    const sembunyi = () => {
      if (document.visibilityState === 'hidden') tinggal();
    };
    const tanya = (e: BeforeUnloadEvent) => {
      if (!kotorRef.current) return;
      tinggal();
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('pagehide', tinggal);
    window.addEventListener('beforeunload', tanya);
    document.addEventListener('visibilitychange', sembunyi);
    return () => {
      window.removeEventListener('pagehide', tinggal);
      window.removeEventListener('beforeunload', tanya);
      document.removeEventListener('visibilitychange', sembunyi);
    };
  }, [tesTeknis]);

  function pindahLangkah(ke: number) {
    if (ke > langkahKe && !periksaLangkah(langkahKe)) return;
    if (ke < langkahKe) {
      setMasalah([]);
      setKabar(null);
    }
    setLangkahKe(ke);
    void simpanSementaraKe(ke);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  }

  async function kirim() {
    // Centangan "saya menyetujui perjanjian di atas" DIBUANG (20 Oktober 2026):
    // SoW sekarang dibaca di AKHIR halaman, dan tombol yang ditekan di bawahnya
    // — setuju atau tidak bersedia — itulah pilihannya.
    if (!periksaDulu()) return;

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
        setKabar(out?.message ?? 'Jawaban belum terkirim. Tekan tombolnya sekali lagi.');
        return;
      }
      setSelesai(out?.pesanSelesai ?? 'Terima kasih. Jawaban Anda sudah kami terima.');
    } catch {
      // Jaringan yang putus di tengah kiriman: yang dilarang adalah membiarkan
      // orang mengira jawabannya masuk padahal tidak.
      setKabar('Sambungan terputus, jawaban Anda belum terkirim. Periksa internet Anda, lalu coba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  async function tolak() {
    // Ber-SoW: jawaban ikut terkirim, jadi diperiksa dulu seperti persetujuan.
    // Tanpa SoW perilakunya tetap seperti dulu — berhenti, tanpa jawaban.
    if (naskah && !periksaDulu()) {
      setMenolak(false);
      return;
    }
    setSibuk(true);
    setKabar(null);
    try {
      const res = await fetch(alamat, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          naskah
            ? { aksi: 'TOLAK', alasan: alasan.trim() || null, isian }
            : { aksi: 'TOLAK', alasan: alasan.trim() || null },
        ),
      });
      const out = await res.json().catch(() => null);
      if (!res.ok) {
        setMasalah(out?.masalah ?? []);
        setKabar(out?.message ?? 'Pilihan Anda belum terkirim. Coba lagi.');
        return;
      }
      setSelesai(
        naskah
          ? 'Terima kasih. Jawaban Anda sudah kami terima, beserta pilihan Anda atas SoW. Tim rekrutmen akan meninjaunya.'
          : 'Terima kasih sudah memberi tahu kami. Lamaran Anda kami tutup untuk lowongan ini.',
      );
    } catch {
      setKabar(PESAN_KONEKSI_PUTUS);
    } finally {
      setSibuk(false);
    }
  }

  if (selesai) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
        {/* Logo & rata tengah (31 Oktober 2026, uji manual 9i) — sama dengan halaman
            "Jawaban terkirim" psikotes. */}
        <div className="w-full rounded-xl border border-zinc-100 bg-white p-6 text-center shadow-kartu">
          <LogoKandidat className="mx-auto mb-4" />
          <h1 className="mb-2 text-judul-modal font-bold text-tinta">Terkirim</h1>
          <p className="text-zinc-600">{selesai}</p>
          {tesTeknis && (
            <a href={tesTeknis.kembali} className={kelasTombol('utama', 'sedang', 'mt-4')}>
              Kembali ke daftar tes
            </a>
          )}
          <p className="mt-4 text-dasar text-tinta-redup">
            Halaman ini boleh ditutup. Jawaban yang sudah dikirim tidak bisa diubah di sini. Kalau
            ada yang perlu dikoreksi, hubungi tim rekrutmen.
          </p>
        </div>
      </main>
    );
  }

  const tampilBaku = langkahKe === 0 && !tesTeknis;
  const isiLangkah = langkah[langkahKe] ?? langkah[0];

  return (
    <main className="mx-auto min-h-screen max-w-2xl p-4 sm:p-6">
      <div className="space-y-5 rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu sm:p-6">
        <div>
          {/* Judul halaman tidak lagi judul naskahnya (20 Oktober 2026): SoW
              pindah ke akhir halaman, dan judulnya menjadi kepala bagian itu. */}
          {/* Formulir data diri berjudul sendiri (30 Oktober 2026, keputusan
              pemilik): "Form screening" terbaca seperti tahap seleksi yang
              sudah lewat bagi orang yang baru diundang interview. */}
          <h1 className="text-judul-modal font-bold text-tinta">{tesTeknis || tesTeknisLama ? 'Tes teknis' : dataDiri ? JUDUL_DATA_DIRI : TANPA_NASKAH.judul}</h1>
          <p className="mt-1 text-dasar text-tinta-redup">
            {dataDiri ? (
              BATAS_FORMULIR_LENGKAP
            ) : berlakuSampai ? (
              <>
                Isi paling lambat <strong>{berlakuSampai}</strong>. Sesudah itu link ini tidak bisa
                dibuka lagi.
              </>
            ) : (
              KALIMAT_BATAS_TES_TEKNIS
            )}
          </p>
          {langkah.length > 1 && (
            <>
              <p className="mt-3 text-label font-semibold uppercase tracking-label text-soil">
                Langkah {langkahKe + 1} dari {langkah.length}
                {isiLangkah.judul ? ` · ${isiLangkah.judul}` : ' · Identitas'}
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
                <div
                  className="h-full rounded-full bg-brand-600"
                  style={{ width: `${((langkahKe + 1) / langkah.length) * 100}%` }}
                />
              </div>
              <p className="mt-1.5 text-meta text-tinta-redup">
                Isian tersimpan sementara setiap pindah langkah. Kalau halaman tertutup, buka lagi
                linknya untuk melanjutkan.
              </p>
            </>
          )}
        </div>

        {/* Seluruh isian & tombol mati sampai halaman siap (16 November 2026,
            uji klik di HP lambat). Semua isian di sini terkendali state: yang
            diketik sebelum siap terlihat di kotak tapi state-nya kosong, lalu
            terkirim kosong. Fieldset membawa `space-y-5` sendiri karena isinya
            bukan lagi anak langsung kartu. */}
        <fieldset disabled={!siap} className="min-w-0 space-y-5">
        {/* Isian baku. Terisi dari lamaran, boleh dikoreksi. */}
        {tampilBaku && (
          <section className="space-y-4">
            <h2 className="text-label font-semibold uppercase tracking-label text-soil">
              {dataDiri ? 'Identitas' : 'Data Anda'}
            </h2>

            {dataDiri && sudahDiisiPertama ? (
              <p className="text-dasar text-zinc-700">Nama, email, dan nomor WhatsApp sudah Anda isi sebelumnya.</p>
            ) : (
            <>
            <Baris label={labelBaku('nama', 'Nama lengkap')} wajib salah={pesanUntuk('nama', null)}>
              <input
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className={kotak}
                autoComplete="name"
              />
            </Baris>

            <Baris
              label={labelBaku('email', 'Alamat email')}
              wajib
              salah={pesanUntuk('email', null)}
              keterangan={dataDiri ? 'Kabar berikutnya dikirim ke alamat ini. Pastikan benar.' : 'Link tes akan dikirim ke alamat ini. Pastikan benar.'}
            >
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={kotak}
                inputMode="email"
                autoComplete="email"
              />
            </Baris>

            {/* Nomor WhatsApp (K-K) — formulir data diri saja. Koreksi di sini
                tersimpan di jawaban ini saja; tim rekrutmen yang memutuskan
                memakainya. Pemeriksanya `bacaNomor()`, sama dengan server. */}
            {dataDiri && (
              <Baris
                label={labelBaku('telepon', 'Nomor WhatsApp')}
                wajib
                salah={pesanUntuk('telepon', null)}
                keterangan="Terisi dari lamaran Anda. Kalau sudah berganti, perbaiki di sini."
              >
                <input
                  value={telepon}
                  onChange={(e) => setTelepon(e.target.value)}
                  className={kotak}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="08…"
                />
              </Baris>
            )}
            </>
            )}

            {lowonganTerkunci ? (
              <Baris label="Posisi yang dilamar">
                <p className="mt-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-dasar text-tinta">
                  {awal.jabatan} {awal.posisi}
                </p>
                <p className="mt-1 text-meta text-tinta-redup">
                  Diisi dari lamaran Anda. Kalau keliru, hubungi tim rekrutmen.
                </p>
              </Baris>
            ) : pilihan.jabatan.length === 0 && pilihan.posisi.length === 0 ? (
              // Daftar lowongan belum dirinci HRD. Dikatakan apa adanya, bukan
              // ditampilkan sebagai kotak kosong yang tidak bisa dipilih — dan
              // isiannya tidak diwajibkan, karena orang yang membuka halaman ini
              // tidak bisa berbuat apa pun soal itu.
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-dasar text-amber-800">
                Jenjang jabatan dan posisi tidak perlu diisi. Posisi Anda sudah kami catat dari
                lamaran.
              </p>
            ) : (
              <>
                {pilihan.jabatan.length > 0 && (
                  <Baris
                    label={labelBaku('jabatan', 'Jenjang jabatan yang dilamar')}
                    wajib
                    salah={pesanUntuk('jabatan', null)}
                  >
                    <Pilihan
                      value={jabatan}
                      onChange={(e) => setJabatan(e.target.value)}
                      className={kotak}
                    >
                      <option value="">— pilih —</option>
                      {pilihan.jabatan.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </Pilihan>
                  </Baris>
                )}

                {pilihan.posisi.length > 0 && (
                  <Baris
                    label={labelBaku('posisi', 'Posisi yang dilamar')}
                    wajib
                    salah={pesanUntuk('posisi', null)}
                  >
                    <Pilihan
                      value={posisi}
                      onChange={(e) => setPosisi(e.target.value)}
                      className={kotak}
                    >
                      <option value="">— pilih —</option>
                      {pilihan.posisi.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </Pilihan>
                  </Baris>
                )}
              </>
            )}
          </section>
        )}

        {/* Satu bagian per form, judulnya dari judul form itu. Pada formulir
            data diri hanya bagian langkah yang sedang dibuka. */}
        {isiLangkah.bagian.map((f, fi) => (
          <IsiBagian
            key={`${f.judul}-${langkahKe}-${fi}`}
            bagian={f}
            nomorPer={nomorPer}
            jawaban={jawaban}
            ubah={(id, nilai) => setJawaban((lama) => ({ ...lama, [id]: nilai }))}
            baris={baris}
            ubahBaris={(judulId, isiBaru) => setBaris((lama) => ({ ...lama, [judulId]: isiBaru }))}
            pesanUntuk={(nomor) => pesanUntuk(null, nomor)}
          />
        ))}

        {/* SoW (nama baru "naskah ketentuan") — di AKHIR, sesudah seluruh
            jawaban (20 Oktober 2026, keputusan HRD). Kandidat mengisi semua
            jawaban dulu, lalu memilih setuju atau tidak bersedia atas SoW; dan
            jawabannya tersimpan di kedua pilihan.

            Yang tersimpan tetap teks apa adanya, bukan HTML — menerima HTML
            dari kotak isian berarti menerima juga skrip yang ikut tertempel di
            dalamnya. NaskahTampil membaca penanda susunannya (tebal, miring,
            perataan) jadi elemen React satu per satu; tidak ada
            dangerouslySetInnerHTML di jalur ini, dan jangan ditambahkan. */}
        {naskah && terakhir && (
          <section>
            <h2 className="text-label font-semibold uppercase tracking-label text-soil">SoW</h2>
            <p className="mt-1 text-dasar font-medium text-tinta">{naskah.judul}</p>
            <NaskahTampil
              naskah={naskah.isi}
              className="mt-2 max-h-96 space-y-1 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-dasar leading-relaxed text-zinc-700"
            />
            <p className="mt-1 text-meta text-tinta-redup">
              Bisa dicetak atau disimpan lewat menu cetak peramban Anda.
              {naskah.versi !== null && ` SoW versi ${naskah.versi}.`}
            </p>
            <p className="mt-2 text-dasar text-zinc-600">
              Setelah membaca SoW di atas, pilih salah satu di bawah. Jawaban Anda ikut terkirim
              pada kedua pilihan.
            </p>
          </section>
        )}

        <section className="space-y-3 border-t border-zinc-100 pt-4">
          {kabar && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-dasar text-rose-700">
              {kabar}
            </p>
          )}

          {!terakhir ? (
            // Kembali / Lanjut (K-I). Lanjut memeriksa langkah ini lebih dulu.
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <button
                type="button"
                onClick={() => pindahLangkah(langkahKe - 1)}
                disabled={langkahKe === 0}
                className={kelasTombol('sekunder', 'besar', 'w-full text-dasar sm:w-auto')}
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={() => pindahLangkah(langkahKe + 1)}
                aria-busy={!siap || undefined}
                className={kelasTombol('utama', 'besar', 'w-full text-dasar sm:w-auto')}
              >
                {siap ? 'Lanjut' : 'Memuat…'}
              </button>
            </div>
          ) : (
            <>
              {langkah.length > 1 && (
                <button
                  type="button"
                  onClick={() => pindahLangkah(langkahKe - 1)}
                  disabled={sibuk}
                  className={kelasTombol('sekunder', 'besar', 'w-full text-dasar')}
                >
                  Kembali
                </button>
              )}
              {tesTeknis && tanyaKirim ? (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                  <p className="text-dasar font-medium text-tinta">Kirim sekarang? Jawaban tidak bisa diubah lagi.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setTanyaKirim(false)}
                      disabled={sibuk}
                      className={kelasTombol('sekunder', 'sedang')}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={kirim}
                      disabled={sibuk}
                      aria-busy={sibuk || undefined}
                      className={kelasTombol('utama', 'sedang')}
                    >
                      {sibuk ? 'Mengirim…' : 'Kirim'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={tesTeknis ? () => { if (periksaDulu()) setTanyaKirim(true); } : kirim}
                  disabled={sibuk}
                  aria-busy={!siap || sibuk}
                  className={kelasTombol('utama', 'besar', 'w-full text-dasar')}
                >
                  {!siap ? 'Memuat…' : sibuk ? 'Mengirim…' : (naskah?.labelSetuju ?? TANPA_NASKAH.labelSetuju)}
                </button>
              )}
            </>
          )}

          {simpanKabar && (langkah.length > 1 || tesTeknis) && (
            <p className={`text-center text-meta ${tesTeknis && kotor ? 'text-amber-800' : 'text-tinta-redup'}`}>{simpanKabar}</p>
          )}

          {/* "Tidak bersedia" sengaja berupa tautan teks, bukan tombol sebesar
              yang di atas: keputusannya tidak bisa dibatalkan kandidat, dan beda
              ukuran itu sendiri mengurangi salah tekan di layar sempit.
              Penekanan pertama hanya membuka konfirmasi, tidak mengeksekusi. */}
          {tesTeknis ? null : terakhir && !menolak ? (
            <button
              onClick={() => setMenolak(true)}
              disabled={sibuk}
              className="w-full text-center text-dasar text-tinta-redup underline hover:text-zinc-700 disabled:opacity-50"
            >
              {/* Tulisannya dari naskah yang dibekukan saat tautan diterbitkan,
                  sama seperti tombol setuju. */}
              {naskah?.labelTolak ?? TANPA_NASKAH.labelTolak}
            </button>
          ) : terakhir ? (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-dasar font-medium text-tinta">
                {naskah
                  ? 'Jawaban Anda tetap terkirim, dengan catatan Anda tidak menyetujui SoW. Sesudah ini link tidak bisa dibuka lagi. Lanjutkan?'
                  : 'Setelah ini link tidak bisa dibuka lagi. Yakin?'}
              </p>
              <p className="mt-1 text-meta text-tinta-redup">
                Kalau salah tekan, hubungi tim rekrutmen. Mereka masih bisa mengirim link baru.
              </p>
              <textarea
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                rows={3}
                placeholder="Alasannya (boleh dikosongkan)"
                className={kotak}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => setMenolak(false)}
                  disabled={sibuk}
                  className={kelasTombol('sekunder', 'sedang')}
                >
                  Batal, saya lanjut mengisi
                </button>
                <button
                  onClick={tolak}
                  disabled={sibuk}
                  className={kelasTombol('utama', 'sedang')}
                >
                  Ya, saya tidak bersedia
                </button>
              </div>
            </div>
          ) : null}
        </section>
        </fieldset>
      </div>

      {/* Formulir data diri dikirim bersama undangan interview, tes teknis alur gabung lewat link psikotes,
          jadi ajakan membalas WhatsApp di sana menunjuk pesan yang tidak ada.
          Prescreening memang datang lewat WhatsApp — kalimatnya tetap. */}
      <p className="mx-auto mt-4 max-w-2xl text-center text-meta text-tinta-redup">
        {tesTeknis ? KAKI_TES_TEKNIS : dataDiri ? KAKI_DATA_DIRI : 'Ada yang tidak jelas? Balas pesan tim rekrutmen yang berisi link ini.'}
      </p>
    </main>
  );
}

/**
 * Satu bagian (satu form) sebagaimana dibaca kandidat — kepala, kotak ujian,
 * petunjuk pengerjaan, lalu soalnya.
 *
 * Diekspor untuk PRATINJAU penyunting dokumen HRD (M1, 23 Okt 2026): yang
 * dipratinjau harus potongan yang SAMA dengan halaman kandidat, bukan
 * gambarannya. Ini tidak membatalkan catatan di kepala berkas ("layar HRD dan
 * halaman kandidat bukan satu komponen") — yang dibagi cuma isi bagiannya;
 * kotak data baku, SoW, dan tombol kirim tetap milik halaman ini sendiri.
 *
 * M1b (24 Oktober 2026): soal BERNOMOR untuk prescreening & tes teknis
 * (`bagian.bernomor`, nomor dari `nomorPertanyaan()` — sama dengan teks
 * WhatsApp; judul bagian tidak dinomori, formulir data diri tidak dinomori),
 * dan kelompok berulang digambar per baris dengan "+ Tambah baris".
 */
export function IsiBagian({
  bagian: f,
  nomorPer,
  jawaban,
  ubah,
  baris = {},
  ubahBaris,
  pesanUntuk,
}: {
  bagian: FormBagian;
  nomorPer: Map<string, number | null>;
  jawaban: Record<string, NilaiJawaban>;
  ubah: (id: string, nilai: NilaiJawaban) => void;
  /** Isi kelompok berulang: id judul → baris → id pertanyaan → nilai. */
  baris?: Record<string, Record<string, NilaiJawaban>[]>;
  /** Tidak diberikan (pratinjau) = baris tidak bisa ditambah. */
  ubahBaris?: (judulId: string, isi: Record<string, NilaiJawaban>[]) => void;
  pesanUntuk: (nomor: number | null) => string | null;
}) {
  if (f.pertanyaan.length === 0 && !(f.ujian && f.petunjuk)) return null;

  // Kelompok berulang di bagian ini: judul → anggota (pembaca yang sama dengan
  // server). Anggota tidak digambar di daftar datar — mereka digambar per baris.
  const kelompok = kelompokBerulang(f.pertanyaan);
  const anggota = new Set([...kelompok.values()].flatMap((k) => k.anggota));
  const perId = new Map(f.pertanyaan.map((p) => [p.id, p]));
  const labelBernomor = (p: Pertanyaan) => {
    const n = f.bernomor ? nomorPer.get(p.id) : null;
    return n ? `${n}. ${p.label}` : p.label;
  };

  return (
    <section className="space-y-4">
      <h2 className="text-label font-semibold uppercase tracking-label text-soil">{f.judul}</h2>

      {/* Disebutkan terang-terangan bahwa ini ujian, dan bahwa jawabannya
          dibaca orang. Tanpa itu, soal uraian di ekor form screening
          terbaca seperti pertanyaan isian biasa — dan yang dijawab
          sekenanya adalah bagian yang justru dinilai. */}
      {f.ujian && (
        <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-dasar text-brand-800">
          <strong>Bagian ini tes teknis.</strong> Jawabannya dibaca langsung oleh tim
          rekrutmen, jadi tulis selengkap yang Anda perlukan. Kalau soalnya meminta link
          (portofolio, contoh pekerjaan), pastikan linknya bisa dibuka orang lain.
        </p>
      )}

      {/* Petunjuk pengerjaan tulisan HRD (M1) — teks apa adanya, baris baru
          dipertahankan, tanpa HTML. */}
      {f.ujian && f.petunjuk && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
          <p className="text-label font-semibold uppercase tracking-label text-soil">
            Petunjuk pengerjaan
          </p>
          <p className="mt-1 whitespace-pre-wrap text-dasar text-zinc-700">{f.petunjuk}</p>
        </div>
      )}

      {f.pertanyaan.map((p) => {
        if (anggota.has(p.id)) return null;
        // Judul bagian bukan pertanyaan: tidak ada kotak isian, tidak
        // ada tanda wajib, tidak ada nomor. Ia cuma memecah daftar
        // panjang jadi bagian yang bisa dikerjakan satu per satu.
        if (adalahJudul(p.bentuk)) {
          const k = kelompok.get(p.id);
          const judul = (
            <h3 key={p.id} className="border-t border-zinc-200 pt-4 text-dasar font-bold text-tinta">
              {p.label}
              {p.hint && (
                <span className="mt-0.5 block text-meta font-normal text-tinta-redup">{p.hint}</span>
              )}
            </h3>
          );
          if (!k) return judul;
          // Kelompok berulang (K-J): minimal satu baris tampil supaya
          // pertanyaannya terbaca; baris yang tidak diisi tidak dikirim.
          const isi = baris[p.id]?.length ? baris[p.id] : [{}];
          const tulisBaris = (b: number, id: string, nilai: NilaiJawaban) =>
            ubahBaris?.(
              p.id,
              isi.map((r, i) => (i === b ? { ...r, [id]: nilai } : r)),
            );
          return (
            <div key={p.id} className="space-y-3">
              {judul}
              {isi.map((r, b) => (
                <div key={b} className="space-y-3 rounded-xl border border-zinc-200 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-label font-semibold uppercase tracking-label text-soil">
                      Baris {b + 1}
                    </span>
                    {ubahBaris && isi.length > 1 && (
                      <button
                        type="button"
                        onClick={() => ubahBaris(p.id, isi.filter((_, i) => i !== b))}
                        className="text-meta text-tinta-redup underline hover:text-rose-700"
                      >
                        Hapus baris
                      </button>
                    )}
                  </div>
                  {k.anggota.map((id) => {
                    const q = perId.get(id);
                    if (!q) return null;
                    return (
                      <Baris
                        key={id}
                        label={labelBernomor(q)}
                        wajib={q.wajib}
                        keterangan={q.hint ?? undefined}
                      >
                        <Isian pertanyaan={q} nilai={r[id] ?? null} ubah={(nilai) => tulisBaris(b, id, nilai)} />
                      </Baris>
                    );
                  })}
                </div>
              ))}
              {/* Masalah kelompok (batas baris, wajib per baris) ditulis
                  pemeriksa dengan nomor pertanyaan anggotanya. */}
              {k.anggota.map((id) => {
                const pesan = pesanUntuk(nomorPer.get(id) ?? null);
                return pesan ? (
                  <span key={id} className="block text-meta text-rose-600">
                    {pesan}
                  </span>
                ) : null;
              })}
              {ubahBaris && (
                <button
                  type="button"
                  onClick={() => ubahBaris(p.id, [...isi, {}])}
                  disabled={isi.length >= k.maks}
                  className={kelasTombol('sekunder', 'sedang', 'w-full sm:w-auto')}
                >
                  + Tambah baris {isi.length >= k.maks ? `(maksimal ${k.maks})` : ''}
                </button>
              )}
            </div>
          );
        }
        return (
          <Baris
            key={p.id}
            label={labelBernomor(p)}
            wajib={p.wajib}
            keterangan={p.hint ?? undefined}
            salah={pesanUntuk(nomorPer.get(p.id) ?? null)}
          >
            <TautanBahan alamat={p.tautanBahan ?? null} />
            {/* `data-soal`: nomor soal untuk catatan "tempel teks" tes teknis (putaran 4). */}
            <div data-soal={nomorPer.get(p.id) ?? undefined}>
              <Isian pertanyaan={p} nilai={jawaban[p.id] ?? null} ubah={(nilai) => ubah(p.id, nilai)} />
            </div>
          </Baris>
        );
      })}
    </section>
  );
}

/**
 * "Buka bahan soal" — tautan bahan tes teknis (M1). Dibaca ulang lewat
 * `bacaTautan()` saat digambar: hanya http/https yang jadi tautan, walau
 * penyimpannya sudah menolak yang lain. Tab baru, tanpa perujuk.
 */
function TautanBahan({ alamat }: { alamat: string | null }) {
  const url = alamat ? bacaTautan(alamat) : null;
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-1 inline-block text-dasar font-medium text-brand-700 underline hover:text-brand-750"
    >
      Buka bahan soal ↗
    </a>
  );
}

function Baris({
  label,
  wajib,
  keterangan,
  salah,
  children,
}: {
  label: string;
  wajib?: boolean;
  keterangan?: string;
  salah?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="text-dasar font-medium text-zinc-700">
        {label}
        {wajib && <span className="ml-1 text-rose-500">*</span>}
      </span>
      {keterangan && <span className="block text-meta text-tinta-redup">{keterangan}</span>}
      {children}
      {salah && <span className="mt-1 block text-meta text-rose-600">{salah}</span>}
    </div>
  );
}

/** Satu kotak isian, bentuknya menurut `bentuk` pertanyaannya. */
function Isian({
  pertanyaan,
  nilai,
  ubah,
}: {
  pertanyaan: Pertanyaan;
  nilai: NilaiJawaban;
  ubah: (nilai: NilaiJawaban) => void;
}) {
  const teks = typeof nilai === 'string' ? nilai : '';

  if (butuhPilihan(pertanyaan.bentuk)) {
    const banyak = pertanyaan.bentuk === 'PILIHAN_BANYAK';
    const terpilih = Array.isArray(nilai) ? nilai : [];

    return (
      <div className="mt-1 space-y-1.5">
        {pertanyaan.pilihan.map((x) => (
          <label key={x} className="flex items-center gap-2 text-dasar text-zinc-700">
            <input
              type={banyak ? 'checkbox' : 'radio'}
              name={pertanyaan.id}
              checked={banyak ? terpilih.includes(x) : teks === x}
              onChange={(e) => {
                if (!banyak) {
                  ubah(x);
                  return;
                }
                ubah(
                  e.target.checked ? [...terpilih, x] : terpilih.filter((y) => y !== x),
                );
              }}
              className="h-4 w-4"
            />
            {x}
          </label>
        ))}
      </div>
    );
  }

  switch (pertanyaan.bentuk) {
    case 'TEKS_PANJANG':
      return (
        <textarea value={teks} onChange={(e) => ubah(e.target.value)} rows={4} className={kotak} />
      );
    case 'YA_TIDAK':
      return (
        <div className="mt-1 flex gap-2">
          {(['YA', 'TIDAK'] as const).map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => ubah(x)}
              className={`rounded-lg border px-4 py-2 text-dasar ${
                teks === x
                  ? 'border-brand-600 bg-brand-50 font-semibold text-brand-800'
                  : 'border-zinc-300 text-zinc-600'
              }`}
            >
              {x === 'YA' ? 'Ya' : 'Tidak'}
            </button>
          ))}
        </div>
      );
    case 'TANGGAL':
      return (
        <IsianTanggal
          value={teks}
          onChange={(v) => ubah(v)}
          className={kotak}
        />
      );
    case 'ANGKA':
      // Sengaja bukan type="number": pemisah ribuan yang biasa ditulis orang
      // ("8.500.000") ditolak kotak angka peramban tanpa keterangan apa pun, dan
      // yang tampak rusak justru formnya. Pemeriksaan angkanya di
      // periksaIsianKandidat(), yang memaklumi pemisah ribuan.
      return (
        <input
          value={teks}
          onChange={(e) => ubah(e.target.value)}
          inputMode="numeric"
          className={kotak}
        />
      );
    case 'EMAIL':
      return (
        <input
          value={teks}
          onChange={(e) => ubah(e.target.value)}
          inputMode="email"
          autoComplete="email"
          className={kotak}
        />
      );
    case 'TELEPON':
      return (
        <input
          value={teks}
          onChange={(e) => ubah(e.target.value)}
          inputMode="tel"
          autoComplete="tel"
          placeholder="08…"
          className={kotak}
        />
      );
    case 'BULAN_TAHUN':
      return <IsianBulanTahun nilai={teks} ubah={ubah} />;
    case 'PERSETUJUAN':
      // Pratinjau penyunting saja — halaman kandidat formulir data diri memakai FormDataDiri.
      return (
        <label className="mt-1 flex items-start gap-2 text-dasar text-zinc-700">
          <input type="checkbox" checked={teks === 'SETUJU'} onChange={(e) => ubah(e.target.checked ? 'SETUJU' : '')} className="mt-0.5 h-4 w-4" />
          Saya menyetujui pernyataan di atas.
        </label>
      );
    case 'RUPIAH':
      return <IsianRupiah nilai={teks} ubah={ubah} />;
    case 'RENTANG_RUPIAH':
      return <IsianRentangRupiah nilai={teks} ubah={ubah} />;
    default:
      return <input value={teks} onChange={(e) => ubah(e.target.value)} className={kotak} />;
  }
}

/**
 * Bulan & tahun (M1) — dua kotak pilihan, disimpan `"YYYY-MM"`.
 *
 * Sengaja bukan `type="month"`: sebagian peramban (Safari & Firefox desktop)
 * menggambarnya sebagai kotak teks polos tanpa petunjuk bentuk apa pun.
 * Selagi baru satu yang dipilih, yang tersimpan separuh ("2024-" / "-03") —
 * `periksaIsianKandidat()` yang menolaknya, satu tempat, alasan yang sama
 * dengan rentang rupiah.
 */
function IsianBulanTahun({ nilai, ubah }: { nilai: string; ubah: (n: NilaiJawaban) => void }) {
  const [tahun = '', bulan = ''] = nilai.split('-');
  const sekarang = new Date().getFullYear();
  const daftarTahun: number[] = [];
  for (let t = Math.min(sekarang + 5, TAHUN_BULAN_TAHUN.sampai); t >= TAHUN_BULAN_TAHUN.dari; t--) daftarTahun.push(t);
  const tulis = (t: string, b: string) => ubah(t === '' && b === '' ? '' : `${t}-${b}`);

  return (
    <div className="mt-1 grid grid-cols-2 gap-2">
      <Pilihan
        value={bulan}
        onChange={(e) => tulis(tahun, e.target.value)}
        aria-label="Bulan"
        className={`${kotak} mt-0`}
      >
        <option value="">Bulan</option>
        {NAMA_BULAN.map((n, i) => (
          <option key={n} value={String(i + 1).padStart(2, '0')}>
            {n}
          </option>
        ))}
      </Pilihan>
      <Pilihan
        value={tahun}
        onChange={(e) => tulis(e.target.value, bulan)}
        aria-label="Tahun"
        className={`${kotak} mt-0`}
      >
        <option value="">Tahun</option>
        {daftarTahun.map((t) => (
          <option key={t} value={String(t)}>
            {t}
          </option>
        ))}
      </Pilihan>
    </div>
  );
}

/**
 * Satu kotak rupiah.
 *
 * Yang DISIMPAN angka bulat tanpa pemisah; yang ditampilkan di bawah kotak
 * bentuk rupiahnya. Sengaja tidak merapikan isi kotaknya sambil diketik:
 * menyisipkan titik di tengah ketikan memindahkan kursor, dan orang yang
 * sedang membetulkan satu angka di tengah malah menghapus angka lain.
 */
function IsianRupiah({ nilai, ubah }: { nilai: string; ubah: (n: NilaiJawaban) => void }) {
  const angka = bacaRupiah(nilai);
  return (
    <div>
      <div className="mt-1 flex items-center gap-2">
        <span className="text-dasar text-tinta-redup">Rp</span>
        <input
          value={nilai}
          onChange={(e) => ubah(e.target.value)}
          inputMode="numeric"
          placeholder="15000000"
          className={`${kotak} mt-0`}
        />
      </div>
      {nilai.trim() !== '' && (
        <span className={`mt-1 block text-meta ${angka === null ? 'text-rose-600' : 'text-tinta-redup'}`}>
          {angka === null ? 'Tulis angka saja, mis. 15000000.' : tulisRupiah(angka)}
        </span>
      )}
    </div>
  );
}

/**
 * Dua kotak rupiah, "dari" dan "sampai", disimpan sebagai satu nilai.
 *
 * Sengaja bukan dua pertanyaan terpisah: batas bawah tanpa batas atasnya bukan
 * jawaban yang bisa dibaca, dan dua pertanyaan bisa dijawab separuh lalu
 * separuhnya lagi tidak pernah ketahuan hilang.
 */
function IsianRentangRupiah({ nilai, ubah }: { nilai: string; ubah: (n: NilaiJawaban) => void }) {
  const [dariTeks, sampaiTeks] = nilai.includes('-') ? nilai.split('-') : [nilai, ''];
  const dari = bacaRupiah(dariTeks ?? '');
  const sampai = bacaRupiah(sampaiTeks ?? '');

  // Disimpan apa adanya walau salah satunya belum terbaca — yang menolaknya
  // periksaIsianKandidat(), satu tempat. Kalau kotak ini menolak sendiri,
  // ketikan yang belum selesai ("800") hilang di tengah jalan.
  const tulis = (kiri: string, kanan: string) =>
    ubah(kiri.trim() === '' && kanan.trim() === '' ? '' : `${kiri.trim()}-${kanan.trim()}`);

  return (
    <div>
      <div className="mt-1 grid gap-2 sm:grid-cols-[1fr,auto,1fr] sm:items-center">
        <input
          value={dariTeks ?? ''}
          onChange={(e) => tulis(e.target.value, sampaiTeks ?? '')}
          inputMode="numeric"
          placeholder="dari — mis. 8000000"
          aria-label="Dari"
          className={`${kotak} mt-0`}
        />
        <span className="text-center text-dasar text-tinta-redup">sampai</span>
        <input
          value={sampaiTeks ?? ''}
          onChange={(e) => tulis(dariTeks ?? '', e.target.value)}
          inputMode="numeric"
          placeholder="sampai — mis. 12000000"
          aria-label="Sampai"
          className={`${kotak} mt-0`}
        />
      </div>
      {dari !== null && sampai !== null && (
        <span
          className={`mt-1 block text-meta ${dari > sampai ? 'text-rose-600' : 'text-tinta-redup'}`}
        >
          {dari > sampai
            ? 'Angka “dari” lebih besar daripada “sampai”.'
            : `${tulisRupiah(dari)} – ${tulisRupiah(sampai)}`}
        </span>
      )}
    </div>
  );
}
