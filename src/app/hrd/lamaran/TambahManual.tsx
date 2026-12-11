'use client';

import { tombolJendela, KELAS_ISIAN_JENDELA, KELAS_AREA_JENDELA, KELAS_LABEL_JENDELA } from '../_ui/PolaJendela';
import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useRouter } from 'next/navigation';
import { PESAN_GAGAL_MENYIMPAN, PESAN_KONEKSI_SIMPAN } from '@/lib/galat-klien';
import { fetchAman } from '@/lib/fetch-aman';
import { useEffect, useState } from 'react';
import { bacaNomor, naskahTesWa, tautanWa } from '@/lib/whatsapp';
import { TanyaKaki } from '../_ui/PenegasanTingkat';
import {
  TAHAP_MASUK,
  langkahMasuk,
  perluLowongan,
  perluTanggal,
  periksaMasukTahap,
  type TahapMasuk,
} from '@/lib/masuk-tahap';
import { sebutanLowongan, tolakTesMati } from '@/lib/lowongan';
import { opsiLowongan } from '@/lib/lowongan-pilihan';
import {
  naskahUndanganTesEmail,
  PENANDA_LINK,
  periksaPerihalUndangan,
  PERIHAL_UNDANGAN_TES,
  pasangTautan,
} from '@/lib/naskah-undangan';
import {
  SUMBER_PILIHAN,
  perluKeterangan,
  periksaSumber,
  type SumberPilihan,
} from '@/lib/sumber-lamaran';
import type { LowonganPilihan } from './LamaranList';
import { kelasTombol } from '../_ui/Tombol';
import { PenyuntingPesan } from '../_ui/PenyuntingPesan';
import { KELAS_PERINGATAN } from '../_ui/KotakPeringatan';
import { isiTemplateKiriman, periksaNaskahPsikotes, type PenandaTes } from '@/lib/template-kiriman';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { sebutanPesan } from '../_ui/JendelaKerja';
import { useBatasWaktu } from '../_ui/BatasWaktuKonteks';

/**
 * Mencatat lamaran satu per satu — dan, kalau perlu, langsung di tahap tempat
 * kandidatnya sekarang.
 *
 * Ini jalur utama untuk lamaran yang tidak bisa ditarik mesin: Glints tanpa
 * paket yang punya ekspor CSV, lamaran lewat WhatsApp, atau titipan langsung.
 *
 * ## "Masuk di tahap" (31 Agustus 2026)
 *
 * Sebagian kandidat sudah diproses di LUAR aplikasi — datang dari rekomendasi,
 * CV-nya sudah dibaca, kadang sudah diwawancara awal — lalu perlu dimasukkan
 * pada tahap tempat dia sekarang, bukan diulang dari awal. Yang paling sering:
 * langsung ke psikotes, supaya tesnya dikerjakan lewat tautan dan dinilai
 * aplikasi alih-alih dihitung tangan.
 *
 * Sebelum ini bisa, tapi lewat tiga tombol di tiga tempat: Catat lamaran →
 * Tandai lolos CV → Kirim link tes. Tiga tombol berturut-turut untuk satu
 * pekerjaan yang utuh adalah tiga kesempatan untuk lupa di tengah jalan — dan
 * yang tertinggal separuh jalan tidak memunculkan error, cuma orang yang duduk
 * di tab yang bukan tempatnya.
 *
 * **Pilihan tahapnya PERINTAH, bukan nilai yang disimpan.** Aturannya beserta
 * alasannya ada di `src/lib/masuk-tahap.ts`; yang penting di sini: server
 * menjalankan langkah-langkah biasa, lalu tabnya dihitung seperti kandidat lain.
 * Tidak ada kolom "tahap sekarang" di mana pun.
 */

type Isian = {
  /** Dari mana kandidatnya datang. EMAIL tidak ada di sini — lihat sumber-lamaran.ts. */
  /** Kosong = belum dipilih; Simpan ditahan sampai dipilih (review HRD 9 Desember 2026). */
  source: SumberPilihan | '';
  /** Keterangan saluran kalau sumbernya "Lainnya". */
  sourceLain: string;
  applicantName: string;
  applicantEmail: string;
  phone: string;
  receivedAt: string;
  sourceUrl: string;
  note: string;
};

type Duplikat = {
  id: string;
  positionApplied: string | null;
  /** T060: nama lowongan (atau ketikan pelamar) dan tab sekarang, dalam kata. */
  lowongan?: string | null;
  tab?: string | null;
  receivedAt: string;
  status: string;
};

/** Apa yang benar-benar terjadi — dibaca dari server, bukan dari yang diminta. */
type Hasil = {
  nama: string;
  tahapTercapai: TahapMasuk;
  langkahGagal: string | null;
  /** Kalimat "jatah email habis", kalau itu sebab suratnya tertahan. */
  jatahHabis: string | null;
  link: string | null;
  expiresAt: string | null;
  /** `null` = memang tidak diminta dikirim aplikasi, bukan gagal. */
  terkirim: boolean | null;
  /** Nomor & posisi disimpan saat berhasil, supaya tombol WA tetap benar
   *  walau formulirnya sudah dikosongkan untuk pelamar berikutnya. */
  telepon: string;
  posisi: string;
  /**
   * Naskah yang sudah ditinjau HRD, masih memuat `{{link}}`.
   *
   * Dibawa ke layar sesudahnya untuk jalur WhatsApp: di sana yang menekan kirim
   * orangnya, jadi tautannya baru disisipkan di browser. Kalau naskahnya
   * disusun ulang di sana, suntingan HRD hilang tanpa ada yang menyebutkannya.
   */
  pesan: string;
  /** Isi link dari server (template gabungan, Tahap 8) — mengisi `{{isi_tes}}` di naskah WhatsApp. */
  isiTes: PenandaTes | null;
};

/**
 * Tanggal dalam WIB, satu tempat.
 *
 * Vercel berjam UTC. Batas yang ditulis apa adanya membuat "berlaku sampai
 * 7 September" terbaca sebagai 6 September bagi pembacanya di Jakarta — dan yang
 * menemukan selisihnya kandidat yang membuka tautannya di hari yang disebutkan.
 */
function tanggalWib(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

const KOSONG: Isian = {
  // KOSONG, bukan "Referensi" (review HRD 9 Desember 2026): bawaan yang terisi
  // sendiri terlewat tanpa dibaca, lalu pelamar Glints/JobStreet tercatat
  // referensi dan laporan saluran ikut salah. Sumber terakhir cukup ditaruh
  // paling atas di daftar, tidak terpilih sendiri.
  source: '',
  sourceLain: '',
  applicantName: '',
  applicantEmail: '',
  phone: '',
  receivedAt: '',
  sourceUrl: '',
  note: '',
};

const KUNCI_SUMBER_TERAKHIR = 'input-lamaran:sumber-terakhir';

export function IsiManual({ lowongan }: { lowongan: LowonganPilihan[] }) {
  const router = useRouter();
  const [isi, setIsi] = useState<Isian>(KOSONG);
  // Sumber terakhir di peramban ini — ditaruh paling atas di daftar, TIDAK terpilih sendiri.
  const [sumberTerakhir, setSumberTerakhir] = useState<SumberPilihan | null>(null);
  useEffect(() => {
    try {
      const s = window.localStorage.getItem(KUNCI_SUMBER_TERAKHIR);
      if (s && SUMBER_PILIHAN.some((x) => x.kunci === s)) setSumberTerakhir(s as SumberPilihan);
    } catch {
      /* penyimpanan peramban mati */
    }
  }, []);
  const [tahap, setTahap] = useState<TahapMasuk>('BELUM_SCREENING');
  const [posisiId, setPosisiId] = useState<string>('');
  const [lewat, setLewat] = useState<'EMAIL' | 'WA'>('EMAIL');
  // Angka pertama = Pengaturan → Batas waktu (link tes).
  const batasWaktu = useBatasWaktu();
  const [hari, setHari] = useState(batasWaktu.linkTes);
  /**
   * Naskah undangan yang sedang ditinjau HRD.
   *
   * String kosong berarti "belum disentuh" — dan selama begitu, naskahnya
   * DIHITUNG ULANG dari isian yang sekarang. Begitu HRD mengetik satu huruf,
   * suntingannya berhenti ditimpa: naskah yang berubah sendiri saat orang
   * mengganti kotak lain adalah pekerjaan yang hilang tanpa peringatan.
   */
  const [pesanSuntingan, setPesanSuntingan] = useState('');
  const [perihalSuntingan, setPerihalSuntingan] = useState('');
  /**
   * Template Undangan psikotes dari Template pesan (27 Oktober 2026), dibaca
   * sekali saat formulir dibuka. Null = belum termuat / gagal → naskah kode.
   */
  const [tplPsikotes, setTplPsikotes] = useState<{
    email: { perihal: string | null; isi: string };
    wa: { id: string; sebutan: string; isi: string }[];
  } | null>(null);
  const [versiWaId, setVersiWaId] = useState<string | null>(null);
  useEffect(() => {
    let batal = false;
    void fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TEMPLATE_PSIKOTES' }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { email: { perihal: string | null; isi: string }; wa: { id: string; sebutan: string; isi: string }[] } | null) => {
        if (batal || !j?.email) return;
        setTplPsikotes({ email: j.email, wa: j.wa ?? [] });
        // Rotasi: satu versi WhatsApp aktif dipilih acak untuk kandidat ini.
        if (j.wa?.length) setVersiWaId(j.wa[Math.floor(Math.random() * j.wa.length)].id);
      })
      .catch(() => null);
    return () => {
      batal = true;
    };
  }, []);
  const [busy, setBusy] = useState(false);
  /**
   * Penegasan sebelum undangan psikotes berangkat. Lihat `KonfirmasiKirim`.
   *
   * Isinya PILIHAN yang sedang ditunda — tombol "Simpan", "Pakai lamaran ini",
   * dan "Buat lamaran baru terpisah" ketiganya mengirim surat yang sama, dan
   * ketiganya lewat sini. Kalau hanya tombol pertama yang ditahan, dua tombol
   * di kotak duplikat mengirim tanpa bertanya.
   */
  const [tanyaKirim, setTanyaKirim] = useState<{
    paksa?: boolean;
    pakaiLamaranId?: string;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [duplikat, setDuplikat] = useState<{ pesan: string; daftar: Duplikat[] } | null>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);

  /**
   * Yang ditekan seluruh tombol simpan.
   *
   * Penegasan hanya pada jalur yang MENGIRIM: tahap Psikotes lewat EMAIL.
   * Lewat WhatsApp aplikasi tidak mengirim apa pun — linknya dikembalikan ke
   * layar dan HRD yang menekan kirim; dua tahap lain tidak mengirim apa pun.
   *
   * Kotak "Periksa lagi" di atas TIDAK menggantikan ini: ia membacakan ulang
   * isian, sedangkan yang ditanyakan di sini keputusan mengirimnya.
   */
  function mintaSimpan(opsi: { paksa?: boolean; pakaiLamaranId?: string } = {}) {
    if (tahap === 'PSIKOTES' && lewat === 'EMAIL') {
      setTanyaKirim(opsi);
      return;
    }
    void simpan(opsi);
  }


  const dipilih = lowongan.find((l) => l.id === posisiId) ?? null;

  // Diurutkan menurut sebutannya, dan itu sudah mengelompok sendiri menurut
  // jenjang — nama lowongan diawali jenjangnya.
  // Lowongan ditutup tidak ditawarkan (M1): pelamar baru tidak dimasukkan ke
  // lowongan yang sudah ditutup. "Pakai lamaran ini" tidak memakai daftar ini.
  const daftarPosisi = opsiLowongan(lowongan).sort((a, b) =>
    sebutanLowongan(a).localeCompare(sebutanLowongan(b), 'id-ID'),
  );

  /**
   * Aturannya dari `periksaMasukTahap()` — fungsi yang sama dengan yang dipakai
   * server. Kalau layar memakai aturannya sendiri, keduanya pasti menyimpang,
   * dan penyimpangannya muncul sebagai lamaran yang sudah terbentuk lalu
   * tertahan di langkah kedua tanpa cara membatalkannya.
   */
  const periksa = periksaMasukTahap(
    {
      tahap,
      email: isi.applicantEmail,
      positionId: posisiId || null,
      tanggal: isi.receivedAt,
      catatan: isi.note,
    },
    new Date(),
  );

  /**
   * Seluruh masalah isian, dari kedua pemeriksa yang sama dengan yang dipakai
   * server. Digabung jadi satu daftar supaya HRD melihat semuanya sekaligus,
   * bukan satu per satu tiap kali tombolnya ditekan.
   */
  /**
   * Naskah bawaan, disusun ulang setiap kali isian yang disebutnya berubah.
   *
   * Dua naskah, dan keduanya dari sumber yang SUDAH ADA — bukan disalin ke sini:
   * email dari `naskahUndanganTesEmail()` (dipakai juga oleh pengirimnya), dan
   * WhatsApp dari `naskahTesWa()` (dikunci `cek:whatsapp`, termasuk kalimat
   * "mohon tidak diteruskan kepada orang lain"). Salinan di layar pasti
   * menyimpang dari yang benar-benar dikirim suatu hari.
   */
  //
  // Sejak 27 Oktober 2026 yang dipakai lebih dulu TEMPLATE Undangan psikotes
  // di halaman Template pesan (email, dan versi WhatsApp aktif — satu dipilih
  // acak, boleh diganti). Kedua naskah kode di bawah tinggal cadangan selama
  // templatenya belum termuat atau gagal dibaca.
  const dataNaskah = { nama: isi.applicantName || null, posisi: dipilih ? sebutanLowongan(dipilih) : null };
  const versiWa = tplPsikotes?.wa.find((v) => v.id === versiWaId) ?? tplPsikotes?.wa[0] ?? null;
  const pesanBawaan =
    lewat === 'EMAIL'
      ? tplPsikotes
        ? isiTemplateKiriman(tplPsikotes.email.isi, dataNaskah).teks
        : naskahUndanganTesEmail({ ...dataNaskah, tautan: PENANDA_LINK })
      : versiWa
        ? isiTemplateKiriman(versiWa.isi, dataNaskah).teks
        : naskahTesWa({ ...dataNaskah, tautan: PENANDA_LINK });

  const pesan = pesanSuntingan || pesanBawaan;
  const perihal =
    perihalSuntingan ||
    (tplPsikotes?.email.perihal ? isiTemplateKiriman(tplPsikotes.email.perihal, dataNaskah).teks : PERIHAL_UNDANGAN_TES);

  /**
   * Seluruh masalah isian, dari pemeriksa yang sama dengan yang dipakai server.
   * Digabung jadi satu daftar supaya HRD melihat semuanya sekaligus, bukan satu
   * per satu tiap kali tombolnya ditekan.
   */
  /**
   * NOMORNYA DIPERIKSA SEBELUM TOMBOL SIMPAN, bukan sesudah linknya terbit.
   *
   * Kotak "No. HP / WhatsApp" sudah lama bertuliskan "wajib untuk mengirim lewat
   * WhatsApp", tapi tidak ada yang benar-benar menahannya. Akibatnya nyata dan
   * tidak bisa dibatalkan: HRD memilih WhatsApp, kotaknya kosong atau isinya
   * tidak terbaca (`081234567890 (WA)` sudah cukup), Simpan ditekan — sesi tes
   * TERBENTUK, lalu layar sesudahnya tidak punya tombol "Buka WhatsApp" sama
   * sekali karena nomornya tidak bisa dipakai.
   *
   * Yang membuatnya parah dulu: link tes tidak bisa ditampilkan ulang. Sejak
   * 7 September 2026 ada tombol "Lihat link tes" di tab Psikotes, jadi
   * keadaannya bisa dipulihkan — tapi penjagaan ini TETAP, karena membetulkan
   * nomor sebelum menekan Simpan jauh lebih murah daripada menelusuri orangnya
   * kembali di daftar lalu membuka linknya satu per satu. Satu-satunya jalan
   * keluar dari keadaan itu adalah menerbitkan link baru, dan itu mematikan link
   * yang barusan dibuat. Jadi penjagaannya harus ada di sini — di titik yang
   * masih bisa dibatalkan tanpa kehilangan apa pun.
   *
   * `bacaNomor()` yang sama dengan tombol WhatsApp, bukan aturan kedua: yang
   * diterima di sini harus persis yang bisa membuka WhatsApp nanti.
   */
  const nomorWa = bacaNomor(isi.phone);

  const masalah = [
    ...periksa.masalah,
    isi.source === '' ? 'Pilih sumber lamaran — dari mana kandidat ini datang.' : periksaSumber(isi.source, isi.sourceLain),
    // Naskahnya hanya berarti pada tahap yang benar-benar mengirim tautan.
    ...(tahap === 'PSIKOTES'
      ? [
          // Pemeriksa yang SAMA dengan jendela kirim (Tahap H3). Peringatannya
          // (mis. "mohon tidak diteruskan" dibuang) tampil di bawah naskah,
          // tidak menahan Simpan.
          periksaNaskahPsikotes(pesan, undefined, true).tolak.join(' ') || null,
          lewat === 'EMAIL' ? periksaPerihalUndangan(perihal) : null,
          lewat === 'WA' && !nomorWa.ok
            ? `Nomor ini belum bisa membuka WhatsApp. ${nomorWa.alasan} Betulkan dulu, atau kirim lewat email.`
            : null,
          // Aturan yang sama dengan server (H7b, P3): tes mati di paket menolak
          // link, jadi Simpan ditahan di sini — bukan lamaran yang terbentuk
          // lalu tertinggal di Lolos CV.
          dipilih
            ? tolakTesMati(
                dipilih.name,
                dipilih.tesMati.map((kode) => ({ nama: dipilih.namaTes[kode] ?? kode, aktif: false })),
              )
            : null,
        ]
      : []),
  ].filter((m): m is string => Boolean(m));

  function ubah(key: keyof Isian, nilai: string) {
    setIsi((prev) => ({ ...prev, [key]: nilai }));
    setDuplikat(null);
  }

  function kosongkan() {
    setIsi({ ...KOSONG });
    setPosisiId('');
    setError(null);
    setDuplikat(null);
    // Naskah suntingan ikut dibuang: ia menyebut nama dan posisi pelamar yang
    // barusan, dan naskah lama yang tertinggal untuk pelamar berikutnya adalah
    // surat yang menyapa orang yang salah.
    setPesanSuntingan('');
    setPerihalSuntingan('');
  }

  async function simpan(opsi: { paksa?: boolean; pakaiLamaranId?: string } = {}) {
    setBusy(true);
    setError(null);

    const res = await fetchAman('/api/hrd/lamaran/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...isi,
        tahap,
        positionId: posisiId || null,
        validForDays: hari,
        // WhatsApp berarti aplikasi TIDAK mengirim apa pun — linknya dikembalikan
        // ke layar dan HRD yang menekan kirim.
        kirimEmail: tahap === 'PSIKOTES' ? lewat === 'EMAIL' : true,
        /**
         * Naskahnya hanya dikirim pada jalur EMAIL — di jalur WhatsApp server
         * tidak mengirim apa pun, jadi naskahnya tidak punya urusan di sana dan
         * cukup tinggal di browser sampai tombol WhatsApp ditekan.
         */
        ...(tahap === 'PSIKOTES' && lewat === 'EMAIL' ? { pesan, perihal } : {}),
        ...opsi,
      }),
    });
    if (!res) {
      // Lamaran, sesi, dan link bisa sudah terbentuk sebelum jawabannya hilang.
      setBusy(false);
      setError(PESAN_KONEKSI_SIMPAN);
      return;
    }
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (res.status === 409) {
      setDuplikat({ pesan: json.message ?? 'Sudah pernah tercatat.', daftar: json.duplikat ?? [] });
      return;
    }
    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }

    setHasil({
      nama: isi.applicantName || isi.applicantEmail,
      tahapTercapai: (json.tahapTercapai as TahapMasuk) ?? 'BELUM_SCREENING',
      langkahGagal: (json.langkahGagal as string) ?? null,
      jatahHabis: json.email?.sebab === 'JATAH' ? (json.email.alasan as string) : null,
      link: (json.link as string) ?? null,
      expiresAt: (json.expiresAt as string) ?? null,
      terkirim: json.terkirim === undefined ? null : (json.terkirim as boolean | null),
      telepon: isi.phone,
      // Sebutan posisinya diambil dari lowongan yang DIPILIH — tidak ada lagi
      // ketikan bebas yang bisa berselisih dengannya.
      posisi: dipilih ? sebutanLowongan(dipilih) : '',
      pesan,
      isiTes:
        json.isiTes && typeof json.isiTes === 'object' && typeof json.isiTes.isi_tes === 'string'
          ? { isi_tes: json.isiTes.isi_tes, aturan_waktu: String(json.isiTes.aturan_waktu ?? '') }
          : null,
    });
    // Tahap dipertahankan; sumber TIDAK (review HRD 9 Desember 2026) — ia diingat
    // sebagai pilihan teratas di daftar, tapi orang berikutnya tetap memilihnya.
    if (isi.source !== '') {
      setSumberTerakhir(isi.source);
      try {
        window.localStorage.setItem(KUNCI_SUMBER_TERAKHIR, isi.source);
      } catch {
        /* penyimpanan peramban mati: cukup tanpa pengingat */
      }
    }
    setIsi({ ...KOSONG });
    setPosisiId('');
    setDuplikat(null);
    setPesanSuntingan('');
    setPerihalSuntingan('');
    router.refresh();
  }

  /**
   * Layar sesudah berhasil, dan ia MENGGANTI formulirnya — bukan muncul di
   * atasnya.
   *
   * Sebabnya link tes. Kalau formulirnya masih terpampang di bawah, HRD yang
   * langsung mengetik pelamar berikutnya akan mendorong link itu keluar layar,
   * lalu harus menelusuri orangnya kembali di daftar untuk membukanya lagi —
   * pekerjaan yang tidak perlu ada.
   */
  if (hasil) {
    return <SetelahSimpan hasil={hasil} tutup={() => setHasil(null)} />;
  }

  const tahapIni = TAHAP_MASUK.find((t) => t.kunci === tahap)!;

  return (
    <div>
      <p className="mb-4 text-isi text-jendela-abu">
        Untuk pelamar yang datanya tidak bisa ditarik otomatis. Wajib: email dan sumber lamaran —
        ditambah beberapa isian lain kalau kandidat masuk langsung di Lolos CV atau Psikotes.
      </p>

      {error && <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}

      {/**
       * "Masuk di tahap" ada di PALING ATAS (31 Agustus 2026).
       *
       * Sebelumnya di bawah, dan itu keliru: pilihan inilah yang menentukan
       * isian mana yang wajib — tanggal masuk proses, lowongan, dan dua kotak
       * pengiriman yang baru muncul saat Psikotes dipilih. HRD mengisi seluruh
       * formulir dari atas, sampai di bawah memilih tahapnya, lalu tiba-tiba ada
       * bintang merah yang tadinya tidak ada. Formulir yang syaratnya berubah
       * setelah diisi adalah formulir yang harus diulang dari atas.
       */}
      <div className="mb-5 rounded-xl border border-jendela-garis-kartu bg-jendela-latar p-4">
        <p className={KELAS_LABEL_JENDELA}>
          Masuk di tahap
        </p>
        <p className="mt-1 text-meta text-jendela-abu">
          Untuk kandidat yang sudah diproses di luar aplikasi. Tahap sebelumnya dilewati, dan itu
          dicatat pada lamarannya.
        </p>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {TAHAP_MASUK.map((t) => (
            <label
              key={t.kunci}
              className={`cursor-pointer rounded-lg border p-3 text-meta transition ${
                tahap === t.kunci
                  ? 'border-jendela-hijau bg-jendela-kartu-aktif ring-1 ring-brand-600'
                  : 'border-jendela-garis-kartu bg-white hover:border-jendela-garis-isian'
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="radio"
                  name="tahap-masuk"
                  checked={tahap === t.kunci}
                  onChange={() => setTahap(t.kunci)}
                  className="accent-jendela-hijau"
                />
                <span className="font-semibold text-jendela-teks">{t.label}</span>
              </span>
              <span className="mt-1 block pl-6 text-jendela-abu">{t.keterangan}</span>
            </label>
          ))}
        </div>

        <p className="mt-3 text-meta text-jendela-abu">
          Yang akan dijalankan:{' '}
          <strong className="text-jendela-teks">{langkahMasuk(tahap).join(' → ')}</strong>
          {tahap !== 'BELUM_SCREENING' && (
            <> · dicatat sebagai “{tahapIni.label}, tahap sebelumnya diproses di luar aplikasi”</>
          )}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* T058 (20 November 2026): tulisan abu "Budi Santoso" dulu terbaca seperti
            nama yang akan dipakai, padahal kotak kosong tersimpan sebagai alamat
            email. Diganti keterangan yang jujur — namanya tetap boleh kosong
            (lamaran CSV/email kadang tanpa nama), dan kandidat mengoreksinya
            sendiri di formulir data diri. */}
        <Bidang label="Nama pelamar" petunjuk="kalau dikosongkan, alamat email yang dipakai sebagai nama">
          <input
            value={isi.applicantName}
            onChange={(e) => ubah('applicantName', e.target.value)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          />
        </Bidang>

        <Bidang label="Email" wajib petunjuk="link tes dikirim ke alamat ini">
          <input
            type="email"
            value={isi.applicantEmail}
            onChange={(e) => ubah('applicantEmail', e.target.value)}
            placeholder="budi@gmail.com"
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          />
        </Bidang>

        <Bidang
          label="No. HP / WhatsApp"
          wajib={tahap === 'PSIKOTES' && lewat === 'WA'}
          petunjuk={
            tahap === 'PSIKOTES' && lewat === 'WA'
              ? 'wajib untuk mengirim lewat WhatsApp'
              : 'dipakai kalau linknya dikirim lewat WhatsApp'
          }
        >
          <input
            value={isi.phone}
            onChange={(e) => ubah('phone', e.target.value)}
            placeholder="0812…"
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          />
          {/**
           * Nomornya dibacakan kembali dalam bentuk INTERNASIONAL, selagi
           * diketik.
           *
           * Itulah bentuk yang benar-benar dipakai membuka WhatsApp; kalau layar
           * cuma menampilkan `08…` sementara yang dikirim `62…`, HRD tidak punya
           * cara memeriksa apakah nomornya tertukar. Dan yang lebih penting: ia
           * memperlihatkan nomornya terbaca atau tidak SEKARANG, bukan setelah
           * link tesnya terbit dan tidak bisa ditampilkan ulang.
           *
           * Hanya muncul di jalur WhatsApp — di jalur email nomornya tidak
           * dipakai mengirim apa pun, dan keterangan yang tidak menuntut
           * tindakan apa-apa cuma jadi derau.
           */}
          {/* Review HRD 9 Desember 2026: dibacakan di SEMUA tahap, bukan hanya
              Psikotes lewat WhatsApp. "0812 345" dulu tersimpan tanpa tanda, lalu
              baru ketahuan berminggu-minggu kemudian di jendela kirim. Di luar
              jalur WhatsApp ini peringatan, tidak menahan Simpan. */}
          {isi.phone.trim() !== '' && (
            <p
              className={`mt-1 text-meta ${nomorWa.ok ? 'text-jendela-hijau' : 'text-jendela-amber-teks'}`}
            >
              {nomorWa.ok
                ? `Terbaca: ${nomorWa.tampil}`
                : tahap === 'PSIKOTES' && lewat === 'WA'
                  ? nomorWa.alasan
                  : `Nomor tidak terbaca: ${nomorWa.alasan} Boleh disimpan, tapi WhatsApp tidak bisa dipakai sampai dibetulkan.`}
            </p>
          )}
        </Bidang>

        <Bidang
          label="Tanggal masuk proses"
          wajib={perluTanggal(tahap)}
          petunjuk={
            perluTanggal(tahap)
              ? 'tanggal kandidat mulai diproses, bukan hari ini kalau prosesnya sudah lama berjalan di luar'
              : 'kosongkan kalau tidak tahu (diisi hari ini)'
          }
        >
          <IsianTanggal
            value={isi.receivedAt}
            onChange={(v) => ubah('receivedAt', v)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          />
        </Bidang>

        {/**
         * Kotak ketikan "Posisi dilamar" DIBUANG (31 Agustus 2026).
         *
         * Bukan cuma karena berlebihan. Ketikan bebas di sini dulu di-upsert ke
         * daftar lowongan: mengetik "Staff IT" lalu memilih posisi yang sebenarnya
         * meninggalkan lowongan "Staff IT" di daftar selamanya — tanpa masa buka,
         * tanpa paket tes, dan tanpa ada yang memutuskannya. Daftar itulah yang
         * dipakai memilih tes, naskah, dan ujian, jadi barisnya bukan sekadar
         * sampah.
         *
         * Gantinya dua kotak pilihan di bawah. **Lowongan baru hanya lahir di
         * halaman Lowongan.**
         */}
        {/**
         * SATU dropdown, bukan jenjang + posisi (31 Agustus 2026 sore).
         *
         * Bentuk dua kotak bersyarat itu peninggalan dari masa nama lowongan
         * masih diketik bebas: jenjang dipakai menyaring supaya daftar posisinya
         * tidak sepanjang seluruh daftar lowongan. Sejak namanya dihitung dari
         * jenjang + posisi, satu barisnya sudah menyebutkan keduanya sekaligus —
         * "Internship Data Analyst" — jadi kotak penyaringnya cuma menambah satu
         * ketukan tanpa menambah satu keterangan pun.
         *
         * Urutannya menurut nama, dan itu **sudah mengelompok sendiri menurut
         * jenjang**: nama diawali jenjangnya, jadi seluruh "Internship …"
         * berjajar tanpa perlu pengelompokan tersendiri.
         */}
        <Bidang
          label="Posisi"
          wajib={perluLowongan(tahap)}
          petunjuk={
            perluLowongan(tahap)
              ? 'paket tesnya dibaca dari sini'
              : 'boleh menyusul, ditanyakan lagi saat menandai lolos CV'
          }
        >
          <Pilihan
            value={posisiId}
            onChange={(e) => setPosisiId(e.target.value)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          >
            <option value="">— pilih —</option>
            {daftarPosisi.map((l) => (
              <option key={l.id} value={l.id}>
                {sebutanLowongan(l)}
              </option>
            ))}
          </Pilihan>
        </Bidang>

        {/**
         * DARI MANA kandidatnya datang — bukan bagaimana lamarannya masuk ke
         * aplikasi (31 Agustus 2026 sore).
         *
         * Daftar lamanya cuma dua, "Glints" dan "Lainnya (WhatsApp, titipan,
         * dsb.)", dan yang kedua tersimpan sebagai `MANUAL` — nilai yang artinya
         * "diketik HRD". Akibatnya seluruh lamaran ketikan tercatat berasal dari
         * tempat yang sama, padahal justru merekalah yang paling beragam
         * asalnya, dan pertanyaan "saluran mana yang layak dibayar" tidak bisa
         * dijawab sama sekali.
         *
         * **Email tidak ada di daftar**: ia ditetapkan sendiri saat lamarannya
         * ditarik dari mailbox.
         */}
        <Bidang label="Sumber lamaran" wajib>
          <Pilihan
            value={isi.source}
            onChange={(e) => ubah('source', e.target.value)}
            className={`${KELAS_ISIAN_JENDELA} w-full`}
          >
            <option value="">— Pilih sumber —</option>
            {[...SUMBER_PILIHAN]
              .sort((a, b) => Number(b.kunci === sumberTerakhir) - Number(a.kunci === sumberTerakhir))
              .map((s) => (
                <option key={s.kunci} value={s.kunci}>
                  {s.label}
                  {s.kunci === sumberTerakhir ? ' · terakhir dipakai' : ''}
                </option>
              ))}
          </Pilihan>
        </Bidang>

        {/* Selebar dua kolom, dan itu bukan selera: kotak ini muncul-hilang
            mengikuti pilihan sumbernya. Kalau ia selebar setengah, tiap kali
            "Lainnya" dipilih seluruh isian di bawahnya bergeser tempat — dan
            yang sedang diketik orang berpindah di bawah tangannya. */}
        {isi.source !== '' && perluKeterangan(isi.source) && (
          <div className="sm:col-span-2">
            <Bidang label="Sumbernya dari mana" wajib petunjuk="mis. job fair kampus, Instagram">
              <input
                value={isi.sourceLain}
                onChange={(e) => ubah('sourceLain', e.target.value)}
                placeholder="Job fair UGM"
                maxLength={120}
                className={`${KELAS_ISIAN_JENDELA} w-full`}
              />
            </Bidang>
          </div>
        )}

        <div className="sm:col-span-2">
          <Bidang label="Link CV atau profil" petunjuk="mis. link Google Drive, atau profil di Glints">
            <input
              value={isi.sourceUrl}
              onChange={(e) => ubah('sourceUrl', e.target.value)}
              placeholder="https://…"
              className={`${KELAS_ISIAN_JENDELA} w-full`}
            />
          </Bidang>
        </div>

        <div className="sm:col-span-2">
          <Bidang
            label="Catatan"
            petunjuk={
              tahap === 'BELUM_SCREENING'
                ? undefined
                : 'dari mana kandidat ini, dan apa yang sudah dikerjakan di luar aplikasi'
            }
          >
            <textarea
              value={isi.note}
              onChange={(e) => ubah('note', e.target.value)}
              rows={2}
              placeholder={
                tahap === 'BELUM_SCREENING'
                  ? undefined
                  : 'Rekomendasi Pak Andi, CV & interview awal sudah dilakukan langsung.'
              }
              className={`${KELAS_AREA_JENDELA} w-full`}
            />
          </Bidang>
        </div>
      </div>

      {/**
       * ── Pengiriman link tes ──────────────────────────────────────────────
       *
       * Hanya muncul pada tahap Psikotes, karena hanya di sana ada link yang
       * dikirim. Kotak pemilih tahapnya sendiri ada di PALING ATAS — pernah
       * tergandakan di sini saat dipindahkan, dan dua kotak pilihan yang
       * sama-sama hidup berarti yang satu bisa diubah tanpa yang lain terlihat
       * ikut berubah.
       */}
      {tahap === 'PSIKOTES' && (
        <div className="mt-6 rounded-xl border border-jendela-garis-kartu bg-jendela-latar p-4">
          <p className={KELAS_LABEL_JENDELA}>
            Pengiriman link tes
          </p>
          <p className="mt-1 text-meta text-jendela-abu">
            Tesnya mengikuti paket posisi di atas, sama seperti tombol “Kirim link psikotes” di
            tab Psikotes.
          </p>

          {/* Isi paketnya disebutkan SEBELUM tombolnya ditekan. Karena tesnya
              tidak ditanyakan lagi, membacanya di sini adalah satu-satunya cara
              HRD memeriksa paket lowongannya sudah benar. */}
          {dipilih && (
            <div className="mt-3 rounded-lg border border-jendela-garis-kartu bg-white p-3 text-meta">
              <p className="font-semibold text-jendela-teks">Tes yang akan dikirim</p>
              {dipilih.tes.length > 0 ? (
                <ul className="mt-1 list-disc pl-5 text-jendela-abu">
                  {dipilih.tes.map((t) => (
                    <li key={t}>{dipilih.namaTes[t] ?? t}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-jendela-amber-teks">
                  Posisi ini belum punya paket tes yang aktif. Link tesnya tidak bisa dibuat.
                  Susun paketnya di Pengaturan lowongan → Rincian lowongan.
                </p>
              )}
              {dipilih.tesMati.length > 0 && (
                <p className="mt-1 text-rose-800">
                  Sedang dimatikan: {dipilih.tesMati.map((k) => dipilih.namaTes[k] ?? k).join(', ')}. Link tidak bisa dibuat sampai tesnya
                  dinyalakan atau dikeluarkan dari paket lowongan.
                </p>
              )}
            </div>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Bidang label="Kirim link lewat">
              <Pilihan
                value={lewat}
                onChange={(e) => setLewat(e.target.value as 'EMAIL' | 'WA')}
                className={`${KELAS_ISIAN_JENDELA} w-full`}
              >
                <option value="EMAIL">Email — dikirim aplikasi, tercatat</option>
                <option value="WA">WhatsApp — dikirim HRD sendiri</option>
              </Pilihan>
            </Bidang>
            <Bidang label="Link berlaku" petunjuk="1–90 hari">
              <input
                type="number"
                min={1}
                max={90}
                value={hari}
                onChange={(e) => setHari(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
                className={`${KELAS_ISIAN_JENDELA} w-full`}
              />
            </Bidang>
          </div>

          {/* Peringatan WhatsApp ditulis di sini, bukan setelah linknya terbit:
              yang ditukar adalah catatan pengiriman, dan itu keputusan yang harus
              diambil SEBELUM tombolnya ditekan. */}
          {lewat === 'WA' && (
            <p className="mt-3 text-meta text-jendela-abu">
              Lewat WhatsApp, Anda sendiri yang menekan kirim. Tidak ada catatan terkirim atau
              gagal.
            </p>
          )}
        </div>
      )}


      {/**
        * ── Pesan untuk kandidat ─────────────────────────────────────────────
        *
        * Ditinjau — dan kalau perlu disunting — SEBELUM dikirim. Sebelum ini
        * naskahnya disusun aplikasi lalu berangkat tanpa pernah dilihat siapa
        * pun; satu-satunya cara HRD mengetahui bunyinya adalah menjadi kandidat
        * sendiri, dan surat yang sudah berangkat tidak bisa ditarik kembali.
        *
        * Tautannya BELUM ADA di sini: ia baru diterbitkan server setelah tombol
        * Simpan ditekan, dan tanda tangannya tidak pernah disimpan sehingga tidak
        * bisa disusun lebih dulu di browser. Karena itu naskahnya memuat penanda
        * {{link}}, dan yang menggantinya server tepat sebelum mengirim — pada
        * jalur email tautannya jadi tidak perlu singgah di layar sama sekali.
        */}
      {tahap === 'PSIKOTES' && (
        <div className="mt-4 rounded-xl border border-jendela-garis-kartu bg-jendela-latar p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={KELAS_LABEL_JENDELA}>
              Pesan untuk kandidat
            </p>
            {/* Hanya muncul kalau memang ada yang disunting — tombol yang tidak
                mengerjakan apa-apa membuat orang menekannya untuk mencari tahu. */}
            {(pesanSuntingan || perihalSuntingan) && (
              <button
                type="button"
                onClick={() => {
                  setPesanSuntingan('');
                  setPerihalSuntingan('');
                }}
                className={kelasTombol('sekunder')}
              >
                Kembalikan ke naskah bawaan
              </button>
            )}
          </div>
          <p className="mt-1 text-meta text-jendela-abu">
            {lewat === 'EMAIL'
              ? 'Teks ini yang dikirim aplikasi. Sunting dulu kalau perlu.'
              : 'Naskah ini yang terbuka di WhatsApp Anda setelah link terbit. Masih bisa disunting lagi di sana sebelum ditekan kirim.'}
          </p>

          {/* Versi WhatsApp (27 Oktober 2026): dipilih acak, boleh diganti.
              Mengganti versi membuang suntingan — suntingannya milik versi lama. */}
          {lewat === 'WA' && tplPsikotes && tplPsikotes.wa.length > 1 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-meta text-jendela-abu">
              Pesan (dipilih acak)
              <Pilihan
                value={versiWa?.id ?? ''}
                onChange={(e) => {
                  setVersiWaId(e.target.value);
                  setPesanSuntingan('');
                }}
                className={`${KELAS_ISIAN_JENDELA} py-1`}
                aria-label="Pesan WhatsApp"
              >
                {/* UX7: sebutan layar "Pesan 1 / Pesan 2" (`sebutanPesan`). Hanya
                    tampilan — yang tersimpan di riwayat tetap sebutan server. */}
                {tplPsikotes.wa.map((v, i) => (
                  <option key={v.id} value={v.id}>
                    {sebutanPesan(v.sebutan, i)}
                  </option>
                ))}
              </Pilihan>
            </div>
          )}

          {lewat === 'EMAIL' && (
            <div className="mt-3">
              <Bidang label="Perihal">
                <input
                  value={perihal}
                  onChange={(e) => setPerihalSuntingan(e.target.value)}
                  className={`${KELAS_ISIAN_JENDELA} w-full`}
                />
              </Bidang>
            </div>
          )}

          <div className="mt-3">
            <PenyuntingPesan label="Naskah undangan" nilai={pesan} ubah={setPesanSuntingan} baris={16} />
          </div>

          {/* Penanda dijelaskan sekali, di tempat ia dipakai. Keterangan yang
              ditaruh jauh dari kotaknya tidak dibaca siapa pun, dan yang
              menghapusnya baru tahu akibatnya dari kandidat yang diam. */}
          <p className="mt-2 text-meta text-jendela-abu">
            Tulisan <code className="rounded bg-white px-1 font-mono text-jendela-teks">{PENANDA_LINK}</code> diganti
            link tes saat dikirim, jadi <strong>jangan dihapus</strong>. Nama dan posisi terisi
            dari isian di atas dan ikut berubah selama naskah belum Anda sunting.
          </p>
          {periksaNaskahPsikotes(pesan).peringatan.map((m) => (
            <p key={m} className={`${KELAS_PERINGATAN} mt-2 px-3 py-2 text-meta`}>
              {m}
            </p>
          ))}
        </div>
      )}

      {masalah.length > 0 && (
        <ul className="mt-4 list-disc space-y-0.5 rounded-lg border border-jendela-garis-kartu bg-jendela-latar pl-8 pr-4 py-3 text-meta text-jendela-abu">
          {masalah.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}

      {duplikat && (
        <div className={`mt-4 p-4 text-isi ${KELAS_PERINGATAN}`}>
          <p className="font-medium">{duplikat.pesan}</p>
          {/**
           * Dua jalan keluar, dan yang PERTAMA hampir selalu yang benar.
           *
           * Kandidat jalur luar sering sudah pernah melamar lewat email
           * berbulan-bulan lalu — orang yang direkomendasikan seseorang biasanya
           * sudah mencoba sendiri lebih dulu. Kalau baris baru yang dibuat, satu
           * orang jadi dua data di dua tab berbeda, dan dua-duanya kelihatan
           * benar.
           */}
          <ul className="mt-2 space-y-1.5 text-meta">
            {duplikat.daftar.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2">
                <span>
                  {d.lowongan ?? d.positionApplied ?? 'tanpa lowongan'} ·{' '}
                  {new Date(d.receivedAt).toLocaleDateString('id-ID', {
                    dateStyle: 'medium',
                    timeZone: 'Asia/Jakarta',
                  })}{' '}
                  ·{' '}
                  {d.tab ?? '—'}
                </span>
                {/* Tidak muncul pada tahap paling awal: di sana meneruskan
                    lamaran lama tidak mengerjakan apa pun, dan tombol yang
                    ditekan lalu tidak berakibat apa-apa membuat orang mengira
                    jendelanya rusak. */}
                {tahap !== 'BELUM_SCREENING' && (
                  <button
                    onClick={() => mintaSimpan({ pakaiLamaranId: d.id })}
                    disabled={busy}
                    className={kelasTombol('utama')}
                  >
                    Pakai lamaran ini
                  </button>
                )}
              </li>
            ))}
          </ul>
          {/* Penjelasnya ikut syarat tombolnya (30 November 2026): di tahap Inbox tombol
              "Pakai lamaran ini" tidak ada, dan kalimat tentang tombol yang tidak tampil
              membuat orang mencarinya. */}
          {tahap !== 'BELUM_SCREENING' && (
            <p className="mt-2">
              “Pakai lamaran ini” meneruskan lamaran yang sudah ada ke tahap yang dipilih. Nama dan
              email yang baru diketik diabaikan, dan catatan lamanya tidak dihapus.
            </p>
          )}
          <button
            onClick={() => mintaSimpan({ paksa: true })}
            disabled={busy}
            className={kelasTombol('sekunder', 'kecil', 'mt-3')}
          >
            Buat lamaran baru terpisah
          </button>
        </div>
      )}

      {/**
       * PERIKSA LAGI — data yang akan tersimpan, dibacakan kembali tepat di
       * atas tombolnya (7 September 2026, permintaan HRD).
       *
       * Bukan jendela penegasan yang menuntut satu klik lagi: yang muncul tiap
       * kali dengan jawaban yang sama tiap kali berhenti dibaca setelah hari
       * ketiga, dan yang tersisa cuma satu ketukan tambahan. Yang dibaca orang
       * adalah yang terpampang di jalan yang memang dilaluinya.
       *
       * Disusun ulang dari isian yang sekarang, jadi ia berubah selagi diketik.
       * Nama dan email sengaja ditampilkan APA ADANYA termasuk huruf besar
       * kecilnya — salah ketik paling sering ada di situ, dan yang dirapikan
       * layar justru menyembunyikannya.
       */}
      <div className="mt-5 rounded-lg border border-jendela-garis-kartu bg-jendela-latar p-4">
        <p className={KELAS_LABEL_JENDELA}>
          Periksa lagi sebelum disimpan
        </p>
        <dl className="mt-2 grid gap-x-6 gap-y-1 text-meta sm:grid-cols-2">
          <PeriksaBaris label="Nama" nilai={isi.applicantName} />
          <PeriksaBaris label="Email" nilai={isi.applicantEmail} />
          <PeriksaBaris
            label="No. HP"
            nilai={isi.phone}
            catatan={isi.phone.trim() ? (nomorWa.ok ? nomorWa.tampil : 'tidak terbaca') : null}
          />
          <PeriksaBaris label="Lowongan" nilai={dipilih ? sebutanLowongan(dipilih) : ''} />
          <PeriksaBaris label="Tanggal masuk proses" nilai={isi.receivedAt} />
          <PeriksaBaris
            label="Masuk di tahap"
            nilai={TAHAP_MASUK.find((t) => t.kunci === tahap)?.label ?? ''}
          />
        </dl>
        <p className="mt-3 text-meta text-jendela-abu">
          Salah ketik bisa dibetulkan nanti lewat <strong>Detail kandidat</strong> (menu ⋯) pada baris
          orangnya, lalu tekan <strong>Edit</strong>. Tidak perlu mencatat lamaran baru.
        </p>
      </div>

      {tanyaKirim ? (
        // Tingkat 1 di kaki formulir (putaran 6): tanpa pop-up kedua.
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <TanyaKaki
            pertanyaan={`Simpan dan kirim undangan psikotes ke ${isi.applicantEmail.trim() || 'kandidat'}?`}
            keterangan={`Dicatat, ditandai lolos CV, link tes dibuat dan undangan dikirim — tiga langkah sekaligus. Link berlaku ${hari} hari.${dipilih ? ` Paket tes: ${dipilih.tes.map((k) => dipilih.namaTes[k] ?? k).join(', ') || '—'}.` : ''}`}
            labelYa="Ya, simpan dan kirim"
            sedang={busy}
            onBatal={() => setTanyaKirim(null)}
            onYa={() => {
              const opsi = tanyaKirim;
              setTanyaKirim(null);
              void simpan(opsi);
            }}
          />
        </div>
      ) : (
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() => mintaSimpan()}
          disabled={busy || masalah.length > 0}
          className={tombolJendela('utama')}
        >
          {busy
            ? 'Menyimpan…'
            : tahap === 'BELUM_SCREENING'
              ? 'Simpan'
              : /**
                 * Tombolnya MENYEBUT WhatsApp pada jalur itu.
                 *
                 * "Simpan & jalankan" tidak memberi tahu apa pun tentang langkah
                 * berikutnya, dan HRD mencari tombol "Buka WhatsApp" di
                 * formulir ini — tombol yang memang tidak mungkin ada di sini.
                 */
                tahap === 'PSIKOTES' && lewat === 'WA'
                ? 'Simpan, lalu siapkan pesan WhatsApp'
                : 'Simpan dan jalankan'}
        </button>
        <button onClick={kosongkan} className={tombolJendela('sekunder')}>
          Kosongkan
        </button>
      </div>
      )}

      {/**
       * Kenapa tombol WhatsApp-nya TIDAK ADA di formulir ini, dikatakan
       * terang-terangan (7 September 2026).
       *
       * Tautannya belum ada saat formulir ini diisi — ia baru diterbitkan server
       * setelah Simpan ditekan, dan tanda tangannya tidak pernah disimpan
       * sehingga tidak bisa disusun lebih dulu di browser. Itu sebabnya naskah
       * di atas masih memuat `{{link}}`.
       *
       * Tanpa kalimat ini, yang mencari tombolnya di sini menyimpulkan fiturnya
       * belum ada — lalu menyalin nomor dan naskahnya sendiri, persis kerepotan
       * yang hendak dihapus tombol itu.
       */}
      {tahap === 'PSIKOTES' && lewat === 'WA' && (
        <p className="mt-2 text-meta text-jendela-abu">
          Tombol <strong className="text-jendela-teks">Buka WhatsApp</strong> muncul di layar
          berikutnya, setelah linknya dibuat.
        </p>
      )}

      <p className="mt-3 text-meta text-jendela-abu">
        Berkas CV tidak diunggah ke sini. Simpan CV-nya di tempat biasa, lalu tempelkan linknya di
        kolom “Link CV atau profil”.
      </p>

    </div>
  );
}

/**
 * Kabar sesudah tombolnya ditekan — termasuk link tes, kalau ada.
 *
 * Yang dibaca di sini `tahapTercapai` dari server, **bukan tahap yang diminta**.
 * Langkah kedua atau ketiga bisa gagal sementara lamarannya sudah terbentuk, dan
 * kabar "berhasil" pada keadaan setengah jadi membuat HRD mengira kandidatnya
 * sudah menerima link tes.
 */
function SetelahSimpan({ hasil, tutup }: { hasil: Hasil; tutup: () => void }) {
  const [tersalin, setTersalin] = useState(false);
  const label = TAHAP_MASUK.find((t) => t.kunci === hasil.tahapTercapai)?.label ?? '—';
  const nomor = bacaNomor(hasil.telepon);

  const sampai = hasil.expiresAt ? new Date(hasil.expiresAt) : null;
  const sampaiTeks = sampai ? tanggalWib(sampai) : '';

  /**
   * Naskah yang SUDAH DITINJAU HRD di formulir, tautannya baru disisipkan di
   * sini. Bukan disusun ulang: kalau disusun ulang, suntingan yang barusan
   * diketik hilang tanpa ada yang menyebutkannya — dan HRD baru menyadarinya
   * setelah pesannya terbuka di WhatsApp.
   *
   * Cadangannya naskah bawaan, untuk hasil yang datang tanpa `pesan` (mis. dari
   * pemanggil lama).
   */
  const naskah = hasil.link
    ? pasangTautan(
        // {{isi_tes}} diisi dari yang BENAR-BENAR terbit (server), bukan ditebak di layar.
        isiTemplateKiriman(
          hasil.pesan ||
          naskahTesWa({
            nama: hasil.nama,
            posisi: hasil.posisi,
            tautan: PENANDA_LINK,
            ...(hasil.isiTes ? { isiTes: hasil.isiTes.isi_tes, aturanWaktu: hasil.isiTes.aturan_waktu } : {}),
          }),
          { ...(hasil.isiTes ?? {}) },
        ).teks,
        hasil.link,
      )
    : '';

  /**
   * Dipakai meredupkan tombol penutup. Ditulis terpisah dari penjaga JSX-nya
   * karena `NomorTerbaca` union: `nomor.ok` harus diperiksa di tempat pemakaian
   * supaya `e164`/`tampil` ikut terbaca TypeScript.
   */
  const adaTombolWa = Boolean(hasil.link && nomor.ok && naskah);

  return (
    <div>
      <div
        className={`rounded-xl border p-4 text-isi ${
          hasil.langkahGagal
            ? 'border-amber-200 bg-amber-50 text-amber-900'
            : 'border-brand-200 bg-jendela-kartu-aktif text-jendela-hijau'
        }`}
      >
        <p className="font-semibold">
          {hasil.nama} tercatat — sekarang di tahap {label}.
        </p>
        {hasil.langkahGagal && <p className="mt-1">{hasil.langkahGagal}</p>}
        {hasil.terkirim === true && <p className="mt-1">Undangan tesnya sudah terkirim.</p>}
        {hasil.terkirim === false && hasil.jatahHabis && <p className="mt-1">{hasil.jatahHabis}</p>}
        {hasil.terkirim === false && (
          <p className="mt-1">
            Undangan tesnya <strong>tidak terkirim</strong>. Linknya ada di bawah. Salin dan kirim
            sendiri, atau ulangi pengirimannya dari daftar “Surat belum terkirim”.
          </p>
        )}
      </div>

      {/**
       * Link tes ditahan di layar sampai HRD menutupnya sendiri.
       *
       * Pada jalur WhatsApp yang menekan kirim orangnya, jadi jendelanya harus
       * tetap memegang link itu sampai pesannya benar-benar berangkat.
       *
       * Alasan lamanya ("hanya muncul sekali, tidak bisa ditampilkan ulang")
       * sudah TIDAK berlaku sejak 7 September 2026 — tombol "Lihat link tes" di
       * tab Psikotes bisa menampilkannya kembali. Yang tersisa alasan di atas,
       * dan itu sudah cukup: menutup jendela ini sebelum pesannya berangkat
       * berarti menelusuri orangnya kembali di daftar, dan itu pekerjaan yang
       * tidak perlu ada.
       */}
      {hasil.link && (
        <div className="mt-4 rounded-lg border border-jendela-garis-kartu p-4">
          <p className={KELAS_LABEL_JENDELA}>
            Link tes
          </p>
          <p className="mt-2 break-all rounded-lg bg-jendela-latar p-2 font-mono text-meta text-jendela-teks">
            {hasil.link}
          </p>
          {sampai && (
            <p className="mt-1 text-meta text-jendela-abu">
              {/* T073: istilah sekarang "Perpanjang link". */}
              Berlaku sampai {sampaiTeks}. Kalau kedaluwarsa, link bisa diperpanjang dari tab Psikotes.
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                void navigator.clipboard.writeText(hasil.link ?? '').then(() => setTersalin(true));
              }}
              className={kelasTombol('sekunder')}
            >
              {tersalin ? 'Tersalin' : 'Salin link'}
            </button>

            {/* Tautan sungguhan, bukan `window.open()`: pemblokir jendela
                sembulan menghentikan yang kedua tanpa pemberitahuan, dan yang
                tampak rusak adalah tombolnya. */}
            {nomor.ok && naskah && (
              <a
                href={tautanWa(nomor.e164, naskah)}
                target="_blank"
                rel="noreferrer"
                className={tombolJendela('utama')}
              >
                Buka WhatsApp ke {nomor.tampil}
              </a>
            )}
          </div>

          {!nomor.ok && hasil.terkirim === null && (
            <p className="mt-2 text-meta text-jendela-amber-teks">
              Nomornya tidak bisa dipakai: {nomor.alasan} Salin linknya dan kirim lewat jalur lain.
            </p>
          )}
        </div>
      )}

      {/**
       * Tombol penutup DIREDUPKAN selagi tombol WhatsApp ada di layar.
       *
       * Dulu keduanya sama-sama hijau penuh dan yang penutup justru lebih besar,
       * jadi tombol paling menonjol di jendela ini adalah tombol yang MENUTUP
       * linknya sebelum pesannya berangkat. HRD yang terbiasa menekan tombol
       * hijau besar menekan yang salah.
       *
       * Satu jendela, satu tombol hijau: yang menjalankan tindakannya.
       */}
      <button
        onClick={tutup}
        className={kelasTombol(adaTombolWa ? 'sekunder' : 'utama', 'besar', 'mt-4')}
      >
        Catat pelamar berikutnya
      </button>
    </div>
  );
}

/** Satu baris pada kotak "Periksa lagi". Kosong ditulis kosong, bukan disamarkan. */
function PeriksaBaris({
  label,
  nilai,
  catatan,
}: {
  label: string;
  nilai: string;
  catatan?: string | null;
}) {
  const isi = nilai.trim();
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-jendela-abu">{label}:</dt>
      <dd className="min-w-0 break-words font-medium text-jendela-teks">
        {isi === '' ? <span className="font-normal text-zinc-400">belum diisi</span> : isi}
        {catatan && <span className="ml-1 font-normal text-zinc-400">({catatan})</span>}
      </dd>
    </div>
  );
}

function Bidang({
  label,
  wajib,
  petunjuk,
  children,
}: {
  label: string;
  wajib?: boolean;
  petunjuk?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-meta font-medium text-tinta-redup">
        {label}
        {wajib && <span className="text-status-critical"> *</span>}
      </label>
      {children}
      {petunjuk && <p className="mt-1 text-meta text-jendela-abu">{petunjuk}</p>}
    </div>
  );
}
