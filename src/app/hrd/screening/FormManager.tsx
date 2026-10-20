'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  KETERANGAN_BENTUK,
  LABEL_BENTUK,
  bentukTersedia,
  adalahJudul,
  bisaBerkunci,
  butuhPilihan,
  pilihanKunci,
  nomorPertanyaan,
  periksaFormTerbit,
  periksaNamaJenisForm,
  teksPertanyaanWa,
  type BentukJawaban,
  type JenisFormPilihan,
  type PeranForm,
  type PertanyaanDraf,
} from '@/lib/screening';
import Modal, { KakiModal, KepalaModal } from '../_ui/Modal';
import { Panel, PanelHead, Pil } from '../_ui/Panel';
import { kotakIsian, labelIsian, tombolKecil, tombolUtama, waktuTampil } from './_ui';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';

export type VersiForm = {
  id: string;
  versi: number | null;
  judul: string;
  /** Kosong untuk ujian tulis — ujian tidak berjenis. */
  jenisId: string | null;
  jenisNama: string | null;
  /** Peran form — data diri, ujian tulis, atau prescreening. Sama untuk seluruh versi satu keluarga. */
  peran: PeranForm;
  terbitPada: string | null;
  dipakai: boolean;
  disusunOleh: string | null;
  diubahPada: string;
  /** Berapa tautan yang benar-benar mengirim versi ini. */
  terkirim: number;
  pertanyaan: PertanyaanDraf[];
};

export type KeluargaForm = {
  akarId: string;
  judul: string;
  jenisId: string | null;
  jenisNama: string | null;
  peran: PeranForm;
  /** Berapa lowongan memakai form ini. */
  lowongan: number;
  versi: VersiForm[];
};

type Draf = {
  judul: string;
  jenisId: string | null;
  peran: PeranForm;
  pertanyaan: PertanyaanDraf[];
};

function drafDari(v: VersiForm): Draf {
  return {
    judul: v.judul,
    jenisId: v.jenisId,
    peran: v.peran,
    pertanyaan: v.pertanyaan.map((p) => ({ ...p, pilihan: [...p.pilihan], kunci: [...p.kunci] })),
  };
}

function versiBerlaku(k: KeluargaForm): VersiForm | null {
  return (
    k.versi.find((v) => v.dipakai) ?? k.versi.find((v) => v.terbitPada !== null) ?? k.versi[0] ?? null
  );
}

function drafnya(k: KeluargaForm): VersiForm | undefined {
  return k.versi.find((v) => v.terbitPada === null);
}

/**
 * Pustaka form pertanyaan screening.
 *
 * BENTUKNYA "pilih form dulu, lalu kelola pertanyaannya" (24 Agustus 2026),
 * menggantikan tabel yang menampilkan seluruh versi seluruh form sekaligus.
 * Yang dikerjakan HRD di halaman ini hampir selalu satu form pada satu waktu —
 * menambah pertanyaan, mengubah urutannya — dan tabel yang memuat semuanya
 * membuat pekerjaan itu dimulai dengan mencari barisnya lebih dulu.
 *
 * Aturan versinya sama persis dengan pustaka naskah, dan itu disengaja: dua
 * pustaka yang aturannya sama sebaiknya juga sama cara memakainya, supaya
 * perbedaan perilaku di antara keduanya tidak muncul dari kelalaian.
 *
 * Yang TIDAK ada di sini: empat isian baku (nama, jenjang jabatan, posisi,
 * email). Keempatnya selalu ikut di paling atas pada form apa pun — apa pun
 * jenisnya — dan tidak bisa disunting. Kalau bisa, HRD dapat menghapusnya tanpa
 * sengaja dan form kehilangan satu-satunya cara mengenali siapa yang mengisi.
 * Itu tetap berlaku setelah jenis form bisa ditambah sendiri.
 */
export default function FormManager({
  keluarga,
  jenis,
  peran = 'FORM',
}: {
  keluarga: KeluargaForm[];
  jenis: JenisFormPilihan[];
  /**
   * Layar ini mengelola UJIAN TULIS, bukan form screening.
   *
   * Satu komponen untuk dua pustaka, bukan dua berkas yang disalin: yang
   * berbeda cuma sebutan di layar, daftar bentuk jawaban yang ditawarkan, dan
   * ada-tidaknya pemilih jenis. Salinan sepanjang seribu baris pasti menyimpang
   * — dan yang menyimpang di sini muncul sebagai dua layar yang aturan
   * penerbitannya berbeda tanpa ada yang memutuskannya begitu.
   *
   * Sejak 20 Oktober 2026 tiga pustaka, bukan dua: prescreening ikut memakai
   * komponen yang sama. Yang khas darinya cuma dua — tidak berjenis (sama
   * seperti ujian), dan soal pilihannya boleh diberi kunci.
   */
  peran?: PeranForm;
}) {
  const ujian = peran === 'UJIAN';
  const prescreening = peran === 'PRESCREENING';
  /** Ujian & prescreening tidak berjenis — jenis cuma untuk form data diri. */
  const tanpaJenis = peran !== 'FORM';
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  /** Form yang sedang dikelola. */
  const [pilih, setPilih] = useState<string | null>(keluarga[0]?.akarId ?? null);

  /** Draf yang sedang disunting; null berarti yang tampil versi terbit. */
  const [sunting, setSunting] = useState<string | null>(null);
  const [draf, setDraf] = useState<Draf | null>(null);

  /** Kotak "tambah pertanyaan" di bawah daftar. */
  const [teksBaru, setTeksBaru] = useState('');
  const [bentukBaru, setBentukBaru] = useState<BentukJawaban>(
    ujian ? 'TEKS_PANJANG' : 'TEKS_SINGKAT',
  );

  /** Kotak "tempel banyak sekaligus". */
  const [tempel, setTempel] = useState('');
  const [bentukTempel, setBentukTempel] = useState<BentukJawaban>(
    ujian ? 'TEKS_PANJANG' : 'TEKS_SINGKAT',
  );
  const [wajibTempel, setWajibTempel] = useState(true);

  /** Jendela "Buat form baru". */
  const [judulBaru, setJudulBaru] = useState('');
  const [jenisBaru, setJenisBaru] = useState(jenis[0]?.id ?? '');

  /** Versi yang sedang dikonfirmasi penghapusannya. */
  const [hapus, setHapus] = useState<VersiForm | null>(null);
  /** Form UTUH yang sedang dikonfirmasi pembuangannya — seluruh versinya. */
  const [buang, setBuang] = useState<KeluargaForm | null>(null);

  /** Jendela "Tambah jenis form". */
  const [tambahJenis, setTambahJenis] = useState(false);
  const [namaJenis, setNamaJenis] = useState('');
  const [keteranganJenis, setKeteranganJenis] = useState('');

  /**
   * Sebutan yang dipakai di seluruh layar ini.
   *
   * Satu tempat, bukan `ujian ? … : …` yang ditulis ulang di dua puluh tempat:
   * yang ditulis ulang suatu hari ada satu yang tertinggal, dan tab Ujian
   * menampilkan tombol bertuliskan "Buat form" yang membuat orang mengira dia
   * salah tab.
   */
  const kata = ujian
    ? { ini: 'ujian', Ini: 'Ujian', butir: 'soal', Butir: 'Soal' }
    : prescreening
      ? { ini: 'prescreening', Ini: 'Prescreening', butir: 'soal', Butir: 'Soal' }
      : { ini: 'form', Ini: 'Form', butir: 'pertanyaan', Butir: 'Pertanyaan' };

  // Ujian tulis hanya menawarkan bentuk yang kandidatnya MENULIS jawabannya —
  // lihat `BENTUK_UJIAN`. Diambil dari modul aturannya, bukan didaftar ulang di
  // sini: daftar kedua pasti menyimpang dari yang diperiksa saat terbit, dan
  // yang menemukan selisihnya HRD yang soalnya ditolak tanpa tahu sebabnya.
  const bentukPilihan = useMemo(() => bentukTersedia(peran), [peran]);

  const masalah = useMemo(() => (draf ? periksaFormTerbit(draf) : []), [draf]);
  const masalahJenis = useMemo(
    () => (namaJenis.trim() === '' ? [] : periksaNamaJenisForm(namaJenis, jenis.map((j) => j.nama))),
    [namaJenis, jenis],
  );

  const versiPer = new Map(keluarga.flatMap((k) => k.versi).map((v) => [v.id, v]));
  const jenisPer = new Map(jenis.map((j) => [j.id, j]));

  const dipilih = keluarga.find((k) => k.akarId === pilih) ?? null;
  const berlaku = dipilih ? versiBerlaku(dipilih) : null;
  const drafDipilih = dipilih ? drafnya(dipilih) : undefined;

  /** Yang sedang ditampilkan daftar pertanyaannya. */
  const tampil: Draf | null = draf ?? (berlaku ? drafDari(berlaku) : null);

  /**
   * Nomor tiap baris, judul bagian dilewati.
   *
   * Lewat fungsi yang sama yang dipakai layar kandidat dan server. Kalau layar
   * ini menomori sendiri dengan `i + 1`, HRD menyunting "pertanyaan 12"
   * sementara kandidat melihatnya sebagai nomor 9 — dan pesan kesalahan yang
   * menyebut nomor jadi tidak bisa dirujuk di antara keduanya.
   */
  const nomorBaris = tampil ? nomorPertanyaan(tampil.pertanyaan) : [];

  async function panggil(url: string, init: RequestInit, tag: string) {
    setBusy(tag);
    setError(null);
    setKabar(null);
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  function ubah(bagian: Partial<Draf>) {
    setDraf((d) => (d ? { ...d, ...bagian } : d));
  }

  function ubahPertanyaan(i: number, bagian: Partial<PertanyaanDraf>) {
    setDraf((d) => {
      if (!d) return d;
      const daftar = [...d.pertanyaan];
      daftar[i] = { ...daftar[i], ...bagian };
      return { ...d, pertanyaan: daftar };
    });
  }

  function geser(dari: number, ke: number) {
    setDraf((d) => {
      if (!d || ke < 0 || ke >= d.pertanyaan.length) return d;
      const daftar = [...d.pertanyaan];
      const [diambil] = daftar.splice(dari, 1);
      daftar.splice(ke, 0, diambil);
      return { ...d, pertanyaan: daftar };
    });
  }

  /** Menyisipkan beberapa baris tepat SESUDAH baris ke-`i`. */
  function sisipkan(i: number, baris: PertanyaanDraf[]) {
    setDraf((d) => {
      if (!d) return d;
      const daftar = [...d.pertanyaan];
      daftar.splice(i + 1, 0, ...baris);
      return { ...d, pertanyaan: daftar };
    });
  }

  /**
   * Batas satu bagian: dari baris judul sampai tepat sebelum judul berikutnya.
   *
   * Dipakai tombol "Duplikat bagian" — inilah yang menjawab bentuk form Infarm
   * yang sebenarnya: lima belas pertanyaan Riwayat Pekerjaan yang sama persis
   * diulang untuk pekerjaan A, B, dan C. Mengetiknya tiga kali bukan cuma
   * lama; tiap ketikan ulang menambah satu kemungkinan bunyi yang berbeda
   * sendiri, dan jawaban dua kolom yang pertanyaannya tidak persis sama tidak
   * bisa disandingkan lagi.
   */
  function batasBagian(awal: number): number {
    if (!draf) return awal;
    let akhir = awal + 1;
    while (akhir < draf.pertanyaan.length && !adalahJudul(draf.pertanyaan[akhir].bentuk)) akhir++;
    return akhir;
  }

  /**
   * Menambahkan banyak baris sekaligus dari teks yang ditempel.
   *
   * Satu baris = satu pertanyaan; baris berawalan `#` jadi judul bagian. Ini
   * yang membuat form 130 pertanyaan bisa dimasukkan sekali tempel dari
   * dokumen HRD, alih-alih diketik satu per satu lewat kotak tambah cepat.
   *
   * Bentuk jawabannya SEMUA disetel sama, lalu dibetulkan per baris. Menebak
   * bentuknya dari bunyi pertanyaan ("Tanggal Lahir" → tanggal) terdengar
   * membantu sampai tebakannya meleset pada satu baris di tengah dan tidak ada
   * yang memeriksanya lagi.
   */
  async function tempelBanyak() {
    if (!dipilih) return;

    const baris = tempel
      .split('\n')
      .map((x) => x.trim())
      .filter((x) => x !== '')
      .map<PertanyaanDraf>((x) =>
        x.startsWith('#')
          ? {
              label: x.replace(/^#+\s*/, ''),
              bentuk: 'JUDUL_BAGIAN',
              hint: null,
              pilihan: [],
              kunci: [],
              wajib: false,
            }
          : { label: x, bentuk: bentukTempel, hint: null, pilihan: [], kunci: [], wajib: wajibTempel },
      );

    if (baris.length === 0) return;

    if (!draf) {
      const siap = await bukaDraf(dipilih);
      if (!siap) return;
    }

    setDraf((d) => (d ? { ...d, pertanyaan: [...d.pertanyaan, ...baris] } : d));
    setTempel('');
    setKabar(
      `${baris.length} baris ditambahkan. Betulkan bentuk jawabannya per baris, lalu simpan.`,
    );
  }

  /**
   * Membuka draf form yang sedang dipilih untuk disunting.
   *
   * Kalau belum ada drafnya, satu dibuat dulu — disalin dari versi berlaku.
   * Tanpa langkah ini, "tambah pertanyaan" akan menyunting versi yang sudah
   * terbit, dan tautan yang sudah dikirim ikut berubah isinya.
   */
  async function bukaDraf(k: KeluargaForm): Promise<boolean> {
    const ada = drafnya(k);
    if (ada) {
      setSunting(ada.id);
      setDraf(drafDari(ada));
      return true;
    }

    const out = await panggil(
      '/api/hrd/screening/form',
      { method: 'POST', body: JSON.stringify({ action: 'VERSI', akarId: k.akarId }) },
      `versi-${k.akarId}`,
    );
    if (!out || typeof out.id !== 'string') return false;

    const sumber = versiBerlaku(k);
    if (!sumber) return false;
    setSunting(out.id);
    setDraf(drafDari(sumber));
    setKabar(
      'Draf baru dibuat, disalin dari versi yang berlaku. Versi yang sudah terkirim tidak ikut berubah.',
    );
    return true;
  }

  async function tambahPertanyaan() {
    if (!dipilih || teksBaru.trim() === '') return;

    // Drafnya dibuka lebih dulu kalau belum ada. Ini yang membuat "ketik lalu
    // tekan tambah" tetap aman pada form yang sudah terbit.
    if (!draf) {
      const siap = await bukaDraf(dipilih);
      if (!siap) return;
    }

    setDraf((d) =>
      d
        ? {
            ...d,
            pertanyaan: [
              ...d.pertanyaan,
              {
                label: teksBaru.trim(),
                bentuk: bentukBaru,
                hint: null,
                pilihan: [],
                kunci: [],
                // Judul bagian tidak pernah wajib. Dipaksa di sini juga, bukan
                // hanya saat disimpan: kotak centangnya memang disembunyikan,
                // dan baris yang tersimpan bertanda wajib akan membuat form itu
                // tidak bisa dikirim siapa pun.
                wajib: !adalahJudul(bentukBaru),
              },
            ],
          }
        : d,
    );
    setTeksBaru('');
  }

  async function simpan(mode: 'SIMPAN' | 'TERBIT' | 'TERBIT_BERLAKU') {
    if (!sunting || !draf) return;

    const tersimpan = await panggil(
      `/api/hrd/screening/form/${sunting}`,
      { method: 'POST', body: JSON.stringify({ action: 'SIMPAN', ...draf }) },
      mode === 'SIMPAN' ? 'simpan' : 'terbit',
    );
    if (!tersimpan) return;

    if (mode === 'SIMPAN') {
      setKabar('Draf tersimpan. Belum bisa dipakai lowongan — tekan Terbitkan untuk itu.');
      return;
    }

    const out = await panggil(
      `/api/hrd/screening/form/${sunting}`,
      {
        method: 'POST',
        body: JSON.stringify({ action: 'TERBITKAN', berlakukan: mode === 'TERBIT_BERLAKU' }),
      },
      'terbit',
    );
    if (out) {
      setSunting(null);
      setDraf(null);
      setKabar(
        `Terbit sebagai versi ${out.versi}. Pasang ${kata.ini} ini di Rincian lowongan supaya ikut terkirim.`,
      );
    }
  }

  async function hapusVersi(v: VersiForm) {
    const out = await panggil(`/api/hrd/screening/form/${v.id}`, { method: 'DELETE' }, `hapus-${v.id}`);
    setHapus(null);
    if (!out) return;

    if (sunting === v.id) {
      setSunting(null);
      setDraf(null);
    }
    setKabar(
      v.versi === null
        ? 'Draf dibuang. Versi yang terbit tidak ikut berubah.'
        : `Versi ${v.versi} dihapus.` +
          (out.gantinya ? ` Versi ${out.gantinya} yang sekarang berlaku.` : ''),
    );
  }

  /**
   * Membuang seluruh form. Caranya ditentukan server, bukan di sini.
   *
   * Berbeda dari naskah, lowongan yang kehilangan formnya TIDAK berhenti bisa
   * menerbitkan tautan: empat isian baku selalu ikut, jadi paket form yang
   * kosong tetap sah. Yang tetap harus disebutkan adalah nama lowongannya —
   * pertanyaan yang hilang dari sana tidak memunculkan error apa pun, dan yang
   * menemukannya belakangan cuma orang yang membaca jawaban dan bertanya ke mana
   * perginya satu bagian.
   */
  async function buangForm(k: KeluargaForm) {
    const out = await panggil(
      `/api/hrd/screening/form/${k.akarId}?keluarga=1`,
      { method: 'DELETE' },
      `buang-${k.akarId}`,
    );
    setBuang(null);
    if (!out) return;

    if (pilih === k.akarId) setPilih(keluarga.find((x) => x.akarId !== k.akarId)?.akarId ?? null);
    setSunting(null);
    setDraf(null);

    const lowongan = Array.isArray(out.lowongan) ? (out.lowongan as string[]) : [];
    setKabar(
      (out.cara === 'ARSIP'
        ? `"${out.judul}" dikeluarkan dari pustaka. Form ini sudah dikirim ke ${out.dipakaiKandidat} kandidat, jadi pertanyaannya TIDAK dihapus — jawaban yang sudah masuk tetap bisa dibaca lengkap. Yang hilang hanya tempatnya di daftar ini dan di Rincian lowongan.`
        : `"${out.judul}" dihapus beserta ${out.versi} versinya. Belum pernah dikirim ke siapa pun, jadi tidak ada jawaban yang terpengaruh.`) +
        (lowongan.length > 0
          ? ` Dilepaskan dari ${lowongan.length} lowongan: ${lowongan.join(', ')} — tautan screening lowongan itu tetap bisa diterbitkan, hanya tanpa bagian pertanyaan ini.`
          : ''),
    );
  }

  // Ujian tulis tidak berjenis, jadi daftar jenis yang kosong tidak
  // menghalanginya. Kalau tetap dihalangi, ujian pertama tidak bisa dibuat
  // sampai ada yang mengarang satu nama jenis lebih dulu.
  const adaJenis = tanpaJenis || jenis.length > 0;

  return (
    <>
      {error && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-isi text-rose-800">
          {error}
        </p>
      )}
      {kabar && (
        <p className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-isi text-brand-800">
          {kabar}
        </p>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        {/* ============================================ KIRI: kelola satu form */}
        <Panel>
          <div className="border-b border-zinc-100 px-5 py-4">
            <p className={labelIsian}>
              Pilih {kata.ini} untuk dikelola {kata.butir}nya
            </p>

            {keluarga.length === 0 ? (
              <p className="mt-2 text-isi text-tinta-redup">
                {prescreening ? (
                  <>
                    Belum ada prescreening. Prescreening adalah tes awal per lowongan yang dikirim di
                    tahap <strong>Lolos CV</strong> bersama SoW, sebelum psikotes. Lowongan yang tidak
                    memasangnya — dan tidak memakai SoW — melewati tahap Lolos CV dengan sendirinya.
                  </>
                ) : ujian ? (
                  <>
                    Belum ada ujian tulis. Ujian bersifat <strong>tambahan</strong> — lowongan yang
                    tidak memasangnya tetap bisa mengirim tautan screening seperti biasa, dan
                    kandidatnya tercatat memang tidak diberi ujian. Buat ujian di sebelah kanan
                    kalau ada posisi yang perlu diuji tertulis.
                  </>
                ) : (
                  <>
                    Belum ada form. Empat isian baku —{' '}
                    <strong>nama, jenjang jabatan, posisi, email</strong> — selalu ikut di setiap
                    tautan screening, jadi{' '}
                    <strong>alurnya tetap jalan tanpa satu form pun</strong>. Buat form di sebelah
                    kanan kalau ada yang perlu ditanyakan lebih dari itu.
                  </>
                )}
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {keluarga.map((k) => {
                  const aktif = k.akarId === pilih;
                  const jml = (versiBerlaku(k)?.pertanyaan.length ?? 0);
                  return (
                    <button
                      key={k.akarId}
                      onClick={() => {
                        // Draf yang sedang diketik ditutup saat pindah form —
                        // membawanya ke form lain berarti menyimpan pertanyaan
                        // ke tempat yang tidak sedang dilihat siapa pun.
                        setSunting(null);
                        setDraf(null);
                        setTeksBaru('');
                        setPilih(k.akarId);
                      }}
                      className={`rounded-xl px-3 py-2 text-isi font-medium transition ${
                        aktif
                          ? 'bg-brand-600 text-white'
                          : 'bg-white text-zinc-700 ring-1 ring-inset ring-zinc-200 hover:bg-zinc-50'
                      }`}
                    >
                      {k.judul || '(belum diberi judul)'}
                      <span
                        className={`ml-2 rounded-full px-1.5 py-0.5 text-meta tabular-nums ${
                          aktif ? 'bg-white/20' : 'bg-zinc-100 text-tinta-redup'
                        }`}
                      >
                        {jml}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {dipilih && tampil && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4">
                <div className="min-w-0">
                  <h3 className="font-semibold text-tinta">
                    Butir {kata.butir}: {dipilih.judul || '(belum diberi judul)'}
                  </h3>
                  <p className="mt-1 text-meta text-tinta-redup">
                    {prescreening
                      ? 'Soal tes awal yang dikirim bersama SoW di tahap Lolos CV. Soal pilihan boleh diberi kunci — hasilnya cuma ditampilkan sebagai "benar X dari Y" saat jawabannya ditinjau, dan tidak pernah menggugurkan siapa pun.'
                      : ujian
                      ? 'Soal yang harus dikerjakan pelamar kalau ujian ini dipasang di lowongannya. Kandidat menuliskan jawabannya sendiri — tidak ada pilihan yang tinggal dicentang, dan tidak ada nilai yang dihitung aplikasi.'
                      : `Daftar pertanyaan yang harus dijawab pelamar kalau form ini dipakai lowongannya.`}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {dipilih.jenisNama && (
                      <Pil text={dipilih.jenisNama} cls="bg-zinc-100 text-zinc-600" />
                    )}
                    {berlaku && berlaku.terbitPada !== null ? (
                      <Pil text={`v${berlaku.versi} berlaku`} cls="bg-brand-100 text-brand-800" />
                    ) : (
                      <Pil text="Belum pernah terbit" cls="bg-zinc-100 text-zinc-600" />
                    )}
                    {drafDipilih && <Pil text="Ada draf" cls="bg-amber-100 text-amber-800" />}
                    <span className="text-meta text-tinta-redup">
                      {dipilih.lowongan === 0 ? (
                        <span className="text-amber-700">Belum dipakai lowongan mana pun</span>
                      ) : (
                        `Dipakai ${dipilih.lowongan} lowongan`
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {!draf && (
                    <button
                      onClick={() => bukaDraf(dipilih)}
                      disabled={busy !== null}
                      className={tombolKecil}
                    >
                      {drafDipilih ? 'Sunting draf' : 'Buat versi baru'}
                    </button>
                  )}
                  {draf && (
                    <button
                      onClick={() => {
                        setSunting(null);
                        setDraf(null);
                      }}
                      className={tombolKecil}
                    >
                      Tutup tanpa menyimpan
                    </button>
                  )}
                  <button
                    onClick={() => setBuang(dipilih)}
                    disabled={busy !== null}
                    className="rounded-lg px-2.5 py-1.5 text-meta font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                  >
                    Hapus form
                  </button>
                </div>
              </div>

              {/* Riwayat versi DITUTUP secara bawaan. Yang dikerjakan di halaman
                  ini hampir selalu versi yang berlaku; daftar versi lama cuma
                  dibuka saat ada yang perlu dibuang atau ditelusuri, dan kalau
                  selalu terbentang ia mendorong daftar pertanyaan ke bawah. */}
              <details className="group border-b border-zinc-100 px-5 py-2">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-meta font-medium text-tinta-redup transition hover:text-tinta">
                  <span aria-hidden className="text-label transition group-open:rotate-90">
                    ▶
                  </span>
                  Riwayat versi ({dipilih.versi.length})
                </summary>
                <ul className="mt-2 space-y-1">
                  {dipilih.versi.map((v) => (
                    <li
                      key={v.id}
                      className="flex flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 text-meta hover:bg-zinc-50"
                    >
                      <span className="font-medium tabular-nums text-zinc-700">
                        {v.versi === null ? 'Draf' : `v${v.versi}`}
                      </span>
                      {v.dipakai && v.terbitPada !== null && (
                        <Pil text="berlaku" cls="bg-brand-100 text-brand-800" />
                      )}
                      <span className="text-tinta-redup">
                        {v.terkirim === 0
                          ? 'belum dikirim ke siapa pun'
                          : `terkirim ke ${v.terkirim} kandidat`}
                      </span>
                      <span className="ml-auto flex gap-1.5">
                        {v.terbitPada !== null && !v.dipakai && (
                          <button
                            onClick={async () => {
                              const out = await panggil(
                                `/api/hrd/screening/form/${v.id}`,
                                { method: 'POST', body: JSON.stringify({ action: 'PAKAI' }) },
                                `pakai-${v.id}`,
                              );
                              if (out) setKabar(`Versi ${out.versi} sekarang yang berlaku.`);
                            }}
                            disabled={busy !== null}
                            className="rounded-lg px-2 py-1 font-medium text-brand-800 transition hover:bg-brand-50 disabled:opacity-50"
                          >
                            Berlakukan
                          </button>
                        )}
                        {/* Tombolnya tetap muncul walau nanti ditolak: alasan
                            penolakannya — berapa kandidat sudah menerimanya —
                            justru yang perlu dibaca HRD. */}
                        <button
                          onClick={() => setHapus(v)}
                          disabled={busy !== null}
                          className="rounded-lg px-2 py-1 font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          Hapus
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </details>

              {draf && (
                <div className="grid gap-3 border-b border-zinc-100 bg-zinc-50/60 px-5 py-4 sm:grid-cols-[2fr,1fr]">
                  <div>
                    <label className={labelIsian} htmlFor="judul-form">
                      Judul form
                    </label>
                    <input
                      id="judul-form"
                      value={draf.judul}
                      onChange={(e) => ubah({ judul: e.target.value })}
                      maxLength={200}
                      placeholder={
                        ujian
                          ? 'Ujian tulis — Data Analyst'
                          : prescreening
                            ? 'Prescreening — Data Analyst'
                            : 'Kompetensi — Data Analyst'
                      }
                      className={`mt-1 ${kotakIsian}`}
                    />
                  </div>
                  {!tanpaJenis && (
                    <div>
                      <label className={labelIsian} htmlFor="jenis-form">
                        Jenis form
                      </label>
                      <select
                        id="jenis-form"
                        value={draf.jenisId ?? ''}
                        onChange={(e) => ubah({ jenisId: e.target.value })}
                        className={`mt-1 ${kotakIsian}`}
                      >
                        {jenis.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.nama}
                          </option>
                        ))}
                      </select>
                      {jenisPer.get(draf.jenisId ?? '')?.keterangan && (
                        <p className="mt-1 text-meta text-tinta-redup">
                          {jenisPer.get(draf.jenisId ?? '')!.keterangan}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {masalah.length > 0 && (
                <div className="border-b border-amber-200 bg-amber-50 px-5 py-3">
                  <p className="text-isi font-semibold text-amber-900">
                    Belum bisa diterbitkan — {masalah.length} hal perlu dibereskan:
                  </p>
                  <ul className="mt-1.5 space-y-0.5 text-isi text-amber-900">
                    {masalah.map((m, i) => (
                      <li key={i}>
                        • {m.pertanyaan !== null && <strong>Pertanyaan {m.pertanyaan}: </strong>}
                        {m.pesan}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3 px-5 py-4">
                {tampil.pertanyaan.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-8 text-center text-isi text-tinta-redup">
                    Belum ada {kata.butir}. {kata.Ini} tanpa {kata.butir} tidak bisa diterbitkan — kalau yang
                    dibutuhkan cuma perjanjian, lowongan tidak perlu memakai form sama sekali.
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {tampil.pertanyaan.map((p, i) => {
                      // Judul bagian tidak ikut dinomori — nomor yang dilihat
                      // HRD di sini harus sama dengan yang dilihat kandidat,
                      // dan `nomorPertanyaan()` yang menjamin keduanya sama.
                      const nomor = nomorBaris[i];
                      const judul = adalahJudul(p.bentuk);
                      const sebutan = judul ? `judul bagian` : `pertanyaan ${nomor}`;

                      return (
                      <li
                        key={i}
                        className={
                          judul
                            ? 'rounded-xl border border-brand-200 bg-brand-25 p-3'
                            : 'rounded-xl border border-zinc-200 bg-white p-3'
                        }
                      >
                        <div className="flex flex-wrap items-start gap-2">
                          <span
                            className={`mt-2 w-5 shrink-0 tabular-nums text-isi font-semibold ${
                              judul ? 'text-brand-600' : 'text-zinc-400'
                            }`}
                          >
                            {judul ? '§' : `${nomor}.`}
                          </span>

                          {draf ? (
                            <input
                              value={p.label}
                              onChange={(e) => ubahPertanyaan(i, { label: e.target.value })}
                              placeholder={judul ? 'Judul bagian' : 'Tulis pertanyaannya'}
                              maxLength={400}
                              aria-label={sebutan}
                              className={`min-w-0 flex-1 ${kotakIsian} ${
                                judul ? 'font-bold' : ''
                              }`}
                            />
                          ) : (
                            <span
                              className={`min-w-0 flex-1 py-2 text-isi text-tinta ${
                                judul ? 'font-bold uppercase tracking-label' : 'font-medium'
                              }`}
                            >
                              {p.label || `(${sebutan} belum ditulis)`}
                            </span>
                          )}

                          {draf && (
                            <div className="flex shrink-0 gap-1">
                              <button
                                onClick={() => geser(i, i - 1)}
                                disabled={i === 0}
                                aria-label={`Naikkan ${sebutan}`}
                                className="rounded-lg border border-zinc-200 px-2 py-2 text-meta disabled:opacity-30"
                              >
                                ▲
                              </button>
                              <button
                                onClick={() => geser(i, i + 1)}
                                disabled={i === tampil.pertanyaan.length - 1}
                                aria-label={`Turunkan ${sebutan}`}
                                className="rounded-lg border border-zinc-200 px-2 py-2 text-meta disabled:opacity-30"
                              >
                                ▼
                              </button>
                              {/* Menyalin, bukan mengetik ulang. Pada form yang
                                  pertanyaannya berulang — Training 1–4,
                                  Riwayat Pekerjaan A/B/C — ketikan ulang
                                  menghasilkan bunyi yang sedikit berbeda, dan
                                  jawaban yang pertanyaannya tidak persis sama
                                  tidak bisa disandingkan lagi. */}
                              <button
                                onClick={() =>
                                  sisipkan(judul ? batasBagian(i) - 1 : i, [
                                    ...(judul
                                      ? draf.pertanyaan
                                          .slice(i, batasBagian(i))
                                          .map((x) => ({ ...x, pilihan: [...x.pilihan], kunci: [...x.kunci] }))
                                      : [{ ...p, pilihan: [...p.pilihan], kunci: [...p.kunci] }]),
                                  ])
                                }
                                title={judul ? 'Duplikat bagian ini beserta isinya' : 'Duplikat'}
                                aria-label={`Duplikat ${sebutan}`}
                                className="rounded-lg border border-zinc-200 px-2 py-2 text-meta text-zinc-600 transition hover:bg-zinc-50"
                              >
                                ⧉
                              </button>
                              <button
                                onClick={() =>
                                  ubah({ pertanyaan: draf.pertanyaan.filter((_, j) => j !== i) })
                                }
                                aria-label={`Hapus ${sebutan}`}
                                className="rounded-lg border border-rose-200 px-2 py-2 text-meta text-rose-600 transition hover:bg-rose-50"
                              >
                                ✕
                              </button>
                            </div>
                          )}
                        </div>

                        {draf ? (
                          <div className="mt-2 grid gap-2 pl-7 sm:grid-cols-[auto,1fr,auto]">
                            <div>
                              <label className={labelIsian} htmlFor={`bentuk-${i}`}>
                                Bentuk jawaban
                              </label>
                              <select
                                id={`bentuk-${i}`}
                                value={p.bentuk}
                                onChange={(e) =>
                                  ubahPertanyaan(i, { bentuk: e.target.value as BentukJawaban })
                                }
                                className={`mt-1 ${kotakIsian}`}
                              >
                                {bentukPilihan.map((b) => (
                                  <option key={b} value={b}>
                                    {LABEL_BENTUK[b]}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className={labelIsian} htmlFor={`hint-${i}`}>
                                Keterangan kecil (boleh kosong)
                              </label>
                              <input
                                id={`hint-${i}`}
                                value={p.hint ?? ''}
                                onChange={(e) => ubahPertanyaan(i, { hint: e.target.value })}
                                maxLength={400}
                                className={`mt-1 ${kotakIsian}`}
                              />
                            </div>

                            {/* Judul bagian tidak menyimpan jawaban, jadi
                                "wajib" tidak berarti apa-apa di sana.
                                Disembunyikan DAN dipaksa false saat disimpan —
                                yang disembunyikan di layar tetap bisa datang
                                lewat baris lama yang bentuknya diubah. */}
                            {!judul && (
                              <div className="self-end">
                                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-isi text-zinc-700">
                                  <input
                                    type="checkbox"
                                    checked={p.wajib}
                                    onChange={(e) => ubahPertanyaan(i, { wajib: e.target.checked })}
                                    className="h-4 w-4 accent-brand-600"
                                  />
                                  Wajib
                                </label>
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="mt-1 pl-7 text-meta text-tinta-redup">
                            {LABEL_BENTUK[p.bentuk]}
                            {judul ? '' : p.wajib ? ' · wajib' : ' · boleh dilewati'}
                            {p.hint ? ` · ${p.hint}` : ''}
                            {p.kunci.length > 0 ? ` · kunci: ${p.kunci.join(', ')}` : ''}
                          </p>
                        )}

                        {draf && KETERANGAN_BENTUK[p.bentuk] && (
                          <p className="mt-2 pl-7 text-meta text-tinta-redup">
                            {KETERANGAN_BENTUK[p.bentuk]}
                          </p>
                        )}

                        {draf && butuhPilihan(p.bentuk) && (
                          <div className="mt-2 pl-7">
                            <label className={labelIsian} htmlFor={`pilihan-${i}`}>
                              Daftar pilihan — satu per baris
                            </label>
                            <textarea
                              id={`pilihan-${i}`}
                              value={p.pilihan.join('\n')}
                              onChange={(e) =>
                                ubahPertanyaan(i, { pilihan: e.target.value.split('\n') })
                              }
                              rows={Math.max(3, Math.min(10, p.pilihan.length + 1))}
                              placeholder={'Bersedia\nTidak bersedia'}
                              className={`mt-1 ${kotakIsian}`}
                            />
                            <p className="mt-1 text-meta text-tinta-redup">
                              Minimal dua. Baris kosong dibuang saat disimpan.
                            </p>
                          </div>
                        )}

                        {/* Kunci jawaban (20 Oktober 2026) — opsional, hanya di
                            prescreening. Dipilih dari daftar pilihannya sendiri,
                            bukan diketik: kunci yang salah ketik membuat soal itu
                            mustahil dijawab benar oleh siapa pun. Tidak pernah
                            menggugurkan; cuma dibaca "benar X dari Y". */}
                        {draf && prescreening && bisaBerkunci(p.bentuk) && (
                          <fieldset className="mt-2 pl-7">
                            <legend className={labelIsian}>
                              Kunci jawaban — opsional
                            </legend>
                            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                              {pilihanKunci(p)
                                .map((x) => x.trim())
                                .filter((x) => x !== '')
                                .map((x) => (
                                  <label key={x} className="flex items-center gap-1.5 text-isi text-zinc-700">
                                    <input
                                      type={p.bentuk === 'PILIHAN_BANYAK' ? 'checkbox' : 'radio'}
                                      name={`kunci-${i}`}
                                      checked={p.kunci.includes(x)}
                                      onChange={(e) =>
                                        ubahPertanyaan(i, {
                                          kunci:
                                            p.bentuk === 'PILIHAN_BANYAK'
                                              ? e.target.checked
                                                ? [...p.kunci, x]
                                                : p.kunci.filter((k) => k !== x)
                                              : [x],
                                        })
                                      }
                                    />
                                    {p.bentuk === 'YA_TIDAK' ? (x === 'YA' ? 'Ya' : 'Tidak') : x}
                                  </label>
                                ))}
                              {p.kunci.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => ubahPertanyaan(i, { kunci: [] })}
                                  className="text-meta text-tinta-redup underline"
                                >
                                  Tanpa kunci
                                </button>
                              )}
                            </div>
                          </fieldset>
                        )}
                      </li>
                      );
                    })}
                  </ol>
                )}
              </div>

              {/* Kotak tambah cepat. Mengetik lalu menekan Enter sudah cukup —
                  menyusun daftar pertanyaan berarti mengetik belasan baris
                  berturut-turut, dan mengharuskan tangan pindah ke tetikus tiap
                  baris membuat pekerjaan itu terasa jauh lebih panjang. */}
              <div className="border-t border-zinc-100 bg-zinc-50/60 px-5 py-4">
                <p className={labelIsian}>Tambah pertanyaan baru ke form ini</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    value={teksBaru}
                    onChange={(e) => setTeksBaru(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && teksBaru.trim() !== '' && busy === null) {
                        tambahPertanyaan();
                      }
                    }}
                    maxLength={400}
                    placeholder="Teks butir pertanyaan…"
                    aria-label="Teks pertanyaan baru"
                    className={`min-w-0 flex-1 ${kotakIsian}`}
                  />
                  <select
                    value={bentukBaru}
                    onChange={(e) => setBentukBaru(e.target.value as BentukJawaban)}
                    aria-label="Bentuk jawaban pertanyaan baru"
                    className={KELAS_ISIAN}
                  >
                    {bentukPilihan.map((b) => (
                      <option key={b} value={b}>
                        {LABEL_BENTUK[b]}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={tambahPertanyaan}
                    disabled={busy !== null || teksBaru.trim() === ''}
                    className={tombolUtama}
                  >
                    + Tambah pertanyaan
                  </button>
                </div>
                {!draf && (
                  <p className="mt-2 text-meta text-tinta-redup">
                    {kata.Ini} ini sudah terbit dan tidak bisa disunting. Menambah {kata.butir} akan{' '}
                    <strong>membuat versi baru</strong> lebih dulu — tautan yang sudah dikirim tidak
                    ikut berubah.
                  </p>
                )}

                {/* Tempel banyak sekaligus. Form kandidat Infarm yang
                    sebenarnya berisi sekitar 130 pertanyaan; memasukkannya
                    lewat kotak satu-satu di atas berarti 130 kali mengetik lalu
                    menekan Enter, dan tiap ketikan ulang menambah satu
                    kemungkinan bunyi yang berbeda dari dokumen aslinya. Menempel
                    langsung dari dokumen HRD menghapus keduanya. */}
                <details className="mt-3 border-t border-zinc-200 pt-3">
                  <summary className="cursor-pointer text-meta font-semibold text-brand-800">
                    Tempel banyak {kata.butir} sekaligus
                  </summary>

                  <p className="mt-2 text-meta text-tinta-redup">
                    Satu baris = satu pertanyaan. Baris yang diawali <strong>#</strong> jadi{' '}
                    <strong>judul bagian</strong>, mis. <code>#A. Data Pribadi</code>. Baris kosong
                    dilewati.
                  </p>
                  <p className="mt-1 text-meta text-tinta-redup">
                    Bentuk jawabannya disetel sama untuk semuanya, lalu dibetulkan per baris
                    sesudahnya. Bentuknya sengaja <strong>tidak ditebak</strong> dari bunyi
                    pertanyaan: tebakan yang meleset di satu baris di tengah tidak akan diperiksa
                    siapa pun lagi.
                  </p>

                  <textarea
                    value={tempel}
                    onChange={(e) => setTempel(e.target.value)}
                    rows={8}
                    placeholder={
                      '#A. Data Pribadi\nNama Lengkap\nNama Panggilan\nTempat Lahir\n\n#B. Alamat\nAlamat KTP'
                    }
                    aria-label="Daftar pertanyaan untuk ditempel"
                    className={`mt-2 ${kotakIsian}`}
                  />

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <select
                      value={bentukTempel}
                      onChange={(e) => setBentukTempel(e.target.value as BentukJawaban)}
                      aria-label="Bentuk jawaban untuk semua baris yang ditempel"
                      className={KELAS_ISIAN}
                    >
                      {bentukPilihan.filter((b) => !adalahJudul(b)).map((b) => (
                        <option key={b} value={b}>
                          {LABEL_BENTUK[b]}
                        </option>
                      ))}
                    </select>

                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-isi text-zinc-700">
                      <input
                        type="checkbox"
                        checked={wajibTempel}
                        onChange={(e) => setWajibTempel(e.target.checked)}
                        className="h-4 w-4 accent-brand-600"
                      />
                      Wajib
                    </label>

                    <button
                      onClick={tempelBanyak}
                      disabled={busy !== null || tempel.trim() === ''}
                      className={tombolUtama}
                    >
                      + Tambahkan {tempel.split('\n').filter((x) => x.trim() !== '').length} baris
                    </button>
                  </div>
                </details>
              </div>

              {draf && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 px-5 py-4">
                  <span className="mr-auto text-meta text-tinta-redup">
                    {sunting && versiPer.get(sunting)
                      ? `Terakhir disimpan ${waktuTampil(versiPer.get(sunting)!.diubahPada)}`
                      : 'Belum pernah disimpan'}
                  </span>

                  <button
                    onClick={async () => {
                      const out = await panggil(
                        `/api/hrd/screening/form/${sunting}`,
                        { method: 'DELETE' },
                        'buang',
                      );
                      if (out) {
                        setSunting(null);
                        setDraf(null);
                        setKabar('Draf dibuang. Versi yang terbit tidak ikut berubah.');
                      }
                    }}
                    disabled={busy !== null}
                    className={kelasTombol('bahayaGaris', 'sedang')}
                  >
                    {busy === 'buang' ? 'Membuang…' : 'Buang draf'}
                  </button>

                  <button
                    onClick={() => simpan('SIMPAN')}
                    disabled={busy !== null}
                    className={kelasTombol('sekunder', 'sedang')}
                  >
                    {busy === 'simpan' ? 'Menyimpan…' : 'Simpan draf'}
                  </button>

                  <button
                    onClick={() => simpan('TERBIT')}
                    disabled={busy !== null || masalah.length > 0}
                    title={
                      masalah.length > 0
                        ? 'Masih ada yang perlu dibereskan — daftarnya di atas.'
                        : 'Dibekukan dan diberi nomor versi, tapi lowongan masih memakai versi yang berlaku sekarang.'
                    }
                    className={kelasTombol('sekunder', 'sedang')}
                  >
                    Terbitkan
                  </button>

                  <button
                    onClick={() => simpan('TERBIT_BERLAKU')}
                    disabled={busy !== null || masalah.length > 0}
                    className={kelasTombol('utama', 'sedang')}
                  >
                    {busy === 'terbit' ? 'Menerbitkan…' : 'Terbitkan & berlakukan'}
                  </button>
                </div>
              )}
            </>
          )}
        </Panel>

        {/* ============================================ KANAN: buat form & jenis */}
        <div className="space-y-5 lg:sticky lg:top-[72px]">
          {/*
            Pratinjau {{pertanyaan}} (Tahap H2, mockup PL-Dokumen). Disusun
            `teksPertanyaanWa()` — penyusun yang SAMA dengan yang dipakai
            `bahanPesanWa()` saat pesan prescreening benar-benar dikirim, bukan
            salinannya. Yang ditampilkan versi yang sedang dilihat (draf kalau
            sedang disunting); yang terkirim tetap versi yang BERLAKU.
          */}
          {prescreening && tampil && (
            <Panel>
              <PanelHead judul="Pratinjau {{pertanyaan}} di WhatsApp" />
              <div className="space-y-2 px-5 py-4">
                {tampil.pertanyaan.some((p) => !adalahJudul(p.bentuk)) ? (
                  <div className="whitespace-pre-line rounded-[12px_12px_12px_4px] bg-brand-100 px-3.5 py-3 text-isi leading-5 text-tinta">
                    {teksPertanyaanWa(tampil.pertanyaan)}
                  </div>
                ) : (
                  <p className="text-meta text-tinta-redup">Belum ada soal.</p>
                )}
                <p className="text-meta leading-relaxed text-tinta-redup">
                  Disusun otomatis: soal bernomor, pilihan ganda ditulis a/b/c, judul bagian tebal dan
                  tidak dinomori. Pesan lengkapnya diatur di <strong>Template pesan</strong>
                  {draf ? '; yang terkirim versi yang berlaku, bukan draf ini.' : '.'}
                </p>
              </div>
            </Panel>
          )}

          <Panel>
            <PanelHead
              judul={`Buat ${kata.ini} baru`}
              hitung={`${keluarga.length} ${kata.ini}`}
            />
            <div className="space-y-3 px-5 py-4">
              <p className="text-isi text-zinc-600">
                Satu lowongan boleh memakai <strong>beberapa</strong> {kata.ini} sekaligus. Kandidat
                tetap menerima <strong>satu</strong> tautan — {kata.ini}nya ikut di dalam tautan
                screening yang sama.
              </p>

              <div>
                <label className={labelIsian} htmlFor="judul-baru">
                  Judul {kata.ini}
                </label>
                <input
                  id="judul-baru"
                  value={judulBaru}
                  onChange={(e) => setJudulBaru(e.target.value)}
                  maxLength={200}
                  placeholder="Kompetensi — Data Analyst"
                  className={`mt-1 ${kotakIsian}`}
                />
                <p className="mt-1 text-meta text-tinta-redup">
                  Dibaca kandidat sebagai kepala bagian, dan Anda saat memilih di Rincian lowongan.
                </p>
              </div>

              {/* Jenis hanya untuk form screening. Ujian tulis tidak berjenis —
                  "jenis" menjawab untuk apa sebuah form disusun, dan ujian
                  sudah menjawabnya lewat namanya sendiri. */}
              {!tanpaJenis && (
                <div>
                  <label className={labelIsian} htmlFor="jenis-baru">
                    Jenis form
                  </label>
                  <select
                    id="jenis-baru"
                    value={jenisBaru}
                    onChange={(e) => setJenisBaru(e.target.value)}
                    disabled={!adaJenis}
                    className={`mt-1 ${kotakIsian}`}
                  >
                    {jenis.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.nama}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                onClick={async () => {
                  const out = await panggil(
                    '/api/hrd/screening/form',
                    {
                      method: 'POST',
                      body: JSON.stringify({
                        action: 'BARU',
                        jenisId: tanpaJenis ? null : jenisBaru,
                        judul: judulBaru,
                        peran,
                      }),
                    },
                    'baru',
                  );
                  if (out && typeof out.id === 'string') {
                    setSunting(out.id);
                    setDraf({
                      judul: judulBaru.trim(),
                      jenisId: tanpaJenis ? null : jenisBaru,
                      peran,
                      pertanyaan: [],
                    });
                    setPilih(out.id);
                    setJudulBaru('');
                    setKabar(
                      `${kata.Ini} baru dibuat. Tambahkan ${kata.butir}nya di sebelah kiri.`,
                    );
                  }
                }}
                disabled={busy !== null || judulBaru.trim() === '' || !adaJenis}
                title={
                  judulBaru.trim() === ''
                    ? `Beri judul dulu — ${kata.butir} baru bisa diisi setelah ${kata.ini}nya punya judul.`
                    : undefined
                }
                className={`w-full ${tombolUtama}`}
              >
                {busy === 'baru' ? 'Membuat…' : `+ Buat ${kata.ini}`}
              </button>
            </div>
          </Panel>

          {/* Panel jenis TIDAK muncul di tab Ujian: ujian tidak berjenis, dan
              menampilkannya di sana cuma mengajak HRD menambah jenis yang tidak
              akan pernah dipakai apa pun di layar itu. */}
          {!tanpaJenis && (
          <Panel>
            <PanelHead judul="Jenis form" hitung={`${jenis.length} jenis`}>
              <button onClick={() => setTambahJenis(true)} className={tombolKecil}>
                + Tambah jenis
              </button>
            </PanelHead>
            <div className="space-y-2 px-5 py-4">
              {jenis.length === 0 ? (
                <p className="text-isi text-tinta-redup">
                  Belum ada jenis. Tanpa satu pun jenis, form tidak bisa dibuat — tambahkan dulu.
                </p>
              ) : (
                jenis.map((j) => (
                  <div
                    key={j.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-zinc-200 p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-isi font-medium text-tinta">{j.nama}</p>
                      {j.keterangan && (
                        <p className="mt-0.5 text-meta text-tinta-redup">{j.keterangan}</p>
                      )}
                    </div>
                    {j.bawaan ? (
                      <span className="shrink-0 text-meta text-tinta-redup">bawaan</span>
                    ) : (
                      <button
                        onClick={async () => {
                          const out = await panggil(
                            `/api/hrd/screening/jenis-form?id=${encodeURIComponent(j.id)}`,
                            { method: 'DELETE' },
                            `hapus-jenis-${j.id}`,
                          );
                          if (out) setKabar(`Jenis "${out.nama}" dihapus.`);
                        }}
                        disabled={busy !== null}
                        aria-label={`Hapus jenis ${j.nama}`}
                        className={kelasTombol('bahayaGaris', 'kecil', 'shrink-0')}
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                ))
              )}

              <p className="pt-1 text-meta text-tinta-redup">
                Jenis cuma <strong>label pengelompokan</strong>. Empat isian baku — nama, jenjang
                jabatan, posisi, email — selalu ikut di setiap tautan, apa pun jenis formnya.
              </p>
            </div>
          </Panel>
          )}
        </div>
      </div>

      {/* ------------------------------------------------ JENDELA: hapus versi */}
      {hapus && (
        <Modal tutup={() => setHapus(null)} label="Hapus versi form">
          <KepalaModal
            judul={hapus.versi === null ? 'Buang draf ini?' : `Hapus versi ${hapus.versi}?`}
            tutup={() => setHapus(null)}
          />
          <div className="space-y-4 px-6 py-5">

            <p className="text-isi text-zinc-600">
              {hapus.judul || '(belum diberi judul)'} — {hapus.pertanyaan.length} pertanyaan.
            </p>

            {hapus.terkirim > 0 && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
                <strong>Versi ini sudah dikirim ke {hapus.terkirim} kandidat.</strong> Server akan
                menolak menghapusnya. Pertanyaan yang mereka baca harus tetap bisa dibuka — itulah
                yang menerangkan jawaban mereka. Kalau tidak dipakai lagi, berlakukan versi lain.
              </p>
            )}

            {hapus.dipakai && hapus.terkirim === 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
                Ini versi yang <strong>sedang berlaku</strong>. Setelah dihapus, versi terbit
                tertinggi yang tersisa otomatis menggantikannya. Kalau tidak ada yang tersisa, form
                ini tidak lagi ikut di tautan mana pun — tautannya tetap terbit, hanya tanpa bagian
                pertanyaan ini.
              </p>
            )}

            <p className="text-isi text-tinta-redup">Penghapusan ini tidak bisa dibatalkan.</p>

            <KakiModal diDalamIsi>
              <button
                onClick={() => setHapus(null)}
                className={kelasTombol('sekunder', 'sedang')}
              >
                Batal
              </button>
              <button
                onClick={() => hapusVersi(hapus)}
                disabled={busy !== null}
                className={kelasTombol('bahaya', 'sedang')}
              >
                {busy?.startsWith('hapus-') ? 'Menghapus…' : 'Hapus'}
              </button>
            </KakiModal>
          </div>
        </Modal>
      )}

      {/* ----------------------------------------- JENDELA: buang seluruh form */}
      {buang && (
        <Modal tutup={() => setBuang(null)} label="Hapus form">
          <KepalaModal
            judul={`Hapus “${buang.judul || '(belum diberi judul)'}” beserta semua versinya?`}
            tutup={() => setBuang(null)}
          />
          <div className="space-y-4 px-6 py-5">

            {(() => {
              const terkirim = buang.versi.reduce((n, v) => n + v.terkirim, 0);
              return terkirim > 0 ? (
                <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
                  <strong>Form ini sudah dikirim ke {terkirim} kandidat,</strong> jadi
                  pertanyaannya tidak dihapus — hanya dikeluarkan dari pustaka. Jawaban yang sudah
                  masuk tetap bisa dibaca lengkap dengan pertanyaannya. Yang hilang cuma tempatnya
                  di daftar ini dan pilihannya di halaman <strong>Lowongan</strong>.
                </p>
              ) : (
                <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
                  Belum pernah dikirim ke siapa pun, jadi{' '}
                  <strong>
                    {buang.versi.length} versinya benar-benar dihapus dan tidak bisa dikembalikan
                  </strong>
                  .
                </p>
              );
            })()}

            {buang.lowongan > 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
                <strong>{buang.lowongan} lowongan memakai form ini</strong> dan akan dilepaskan.
                Tautan screening lowongan itu <strong>tetap bisa diterbitkan</strong> — empat isian
                baku selalu ikut — hanya tanpa bagian pertanyaan ini. Namanya kami sebutkan setelah
                ini.
              </p>
            )}

            <KakiModal diDalamIsi>
              <button
                onClick={() => setBuang(null)}
                className={kelasTombol('sekunder', 'sedang')}
              >
                Batal
              </button>
              <button
                onClick={() => buangForm(buang)}
                disabled={busy !== null}
                className={kelasTombol('bahaya', 'sedang')}
              >
                {busy?.startsWith('buang-') ? 'Memproses…' : 'Hapus form'}
              </button>
            </KakiModal>
          </div>
        </Modal>
      )}

      {/* -------------------------------------------- JENDELA: tambah jenis form */}
      {tambahJenis && (
        <Modal tutup={() => setTambahJenis(false)} label="Tambah jenis form">
          <KepalaModal judul="Tambah jenis form" tutup={() => setTambahJenis(false)} />
          <div className="space-y-4 px-6 py-5">

            <p className="text-isi text-zinc-600">
              Jenis dipakai mengelompokkan form supaya enam bulan lagi masih terbaca untuk apa satu
              form disusun. Ia <strong>tidak</strong> mengubah apa yang ditanyakan ke kandidat.
            </p>

            <div>
              <label className={labelIsian} htmlFor="nama-jenis">
                Nama jenis
              </label>
              <input
                id="nama-jenis"
                value={namaJenis}
                onChange={(e) => setNamaJenis(e.target.value)}
                maxLength={60}
                autoFocus
                placeholder="Kesesuaian & gaji"
                className={`mt-1 ${kotakIsian}`}
              />
            </div>

            <div>
              <label className={labelIsian} htmlFor="ket-jenis">
                Keterangan (boleh kosong)
              </label>
              <input
                id="ket-jenis"
                value={keteranganJenis}
                onChange={(e) => setKeteranganJenis(e.target.value)}
                maxLength={300}
                placeholder="Satu kalimat: isinya kira-kira apa."
                className={`mt-1 ${kotakIsian}`}
              />
            </div>

            {masalahJenis.length > 0 && (
              <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
                {masalahJenis.map((m, i) => (
                  <li key={i}>• {m.pesan}</li>
                ))}
              </ul>
            )}

            <KakiModal diDalamIsi>
              <button
                onClick={() => setTambahJenis(false)}
                className={kelasTombol('sekunder', 'sedang')}
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  const out = await panggil(
                    '/api/hrd/screening/jenis-form',
                    {
                      method: 'POST',
                      body: JSON.stringify({ nama: namaJenis, keterangan: keteranganJenis }),
                    },
                    'jenis-baru',
                  );
                  if (out) {
                    setTambahJenis(false);
                    setNamaJenis('');
                    setKeteranganJenis('');
                    if (typeof out.id === 'string') setJenisBaru(out.id);
                    setKabar(`Jenis "${out.nama}" ditambahkan.`);
                  }
                }}
                disabled={busy !== null || namaJenis.trim() === '' || masalahJenis.length > 0}
                className={tombolUtama}
              >
                {busy === 'jenis-baru' ? 'Menambahkan…' : 'Tambah jenis'}
              </button>
            </KakiModal>
          </div>
        </Modal>
      )}
    </>
  );
}
