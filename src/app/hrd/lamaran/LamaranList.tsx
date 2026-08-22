'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Inisial, Pil } from '../_ui/Panel';
import { IconUnduh } from '../_ui/Icons';
import { keadaanScreening, type KeadaanScreening } from '@/lib/screening';
import { tabMenungguHrd, tabMenungguKandidat, type TabLamaran } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { bacaNomor, naskahScreeningWa, tautanWa } from '@/lib/whatsapp';

export type LamaranItem = {
  id: string;
  source: 'EMAIL' | 'GLINTS' | 'MANUAL';
  applicantEmail: string;
  applicantName: string | null;
  phone: string | null;
  positionApplied: string | null;
  subject: string | null;
  sourceUrl: string | null;
  receivedAt: string;
  bodyText: string | null;
  status: 'NEW' | 'LINKED' | 'ON_HOLD' | 'IGNORED' | 'LOLOS_CV';
  /**
   * Tab tempat lamaran ini berada, dihitung server lewat `tahapLamaran()`.
   *
   * Dikirim sebagai kesimpulan, bukan dihitung ulang di layar: aturannya satu
   * tempat, dan layar tidak boleh punya versinya sendiri.
   */
  tab: TabLamaran;
  /**
   * Sejak kapan bolanya di tangan kandidat, kalau memang sedang di tangannya.
   * null berarti yang ditunggu bukan kandidat — jadi tidak ada yang perlu
   * ditagih.
   */
  diamSejak: string | null;
  testSessionId: string | null;
  note: string | null;
  handledBy: string | null;
  /** Siapa yang memasukkan lamaran ini ke aplikasi. Kosong = penarikan cron. */
  importedBy: string | null;
  importedAt: string | null;
  /**
   * Data diri yang diisi kandidat sendiri sebelum mengerjakan tes.
   *
   * null berarti sesinya belum ada, atau kandidat belum membuka linknya. Isinya
   * BUKAN salinan dari data lamaran — kandidat mengetiknya sendiri, jadi boleh
   * berbeda, dan perbedaannya justru yang perlu terlihat.
   */
  kandidat: { nama: string; email: string } | null;
  attachments: {
    id: string;
    filename: string;
    sizeBytes: number | null;
    dariEmail: boolean;
    /** PDF — boleh dibuka langsung di tab baru, tidak perlu diunduh dulu. */
    bisaDilihat: boolean;
  }[];
  /** Berapa kali email ini pernah dibuatkan link sebelumnya. */
  linkSebelumnya: number;
  /**
   * Tahap sesudah tes, apa adanya dari database — bukan kesimpulan.
   *
   * Tabnya sudah dihitung server di `tab`; yang ini dipakai baris di tab
   * 8-12 untuk menerangkan keadaannya. Di tab Penjadwalan, "sudah punya
   * jadwal" dan "belum" menuntut tindakan yang berbeda, dan tanpa
   * keterangan ini keduanya terlihat persis sama.
   */
  sesudahTes: {
    interviewAt: string | null;
    interviewMinutes: number;
    interviewOutcome: 'PASSED' | 'FAILED' | 'NEXT_ROUND' | 'NO_SHOW' | null;
    offerStatus: 'PREPARED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN' | null;
    onboardingStatus: 'SCHEDULED' | 'JOINED' | 'NO_SHOW' | 'CANCELLED' | null;
  } | null;
  /**
   * Tautan screening TERAKHIR untuk lamaran ini, kalau ada.
   *
   * Yang dikirim datanya, bukan kesimpulannya. Keadaannya dihitung
   * `keadaanScreening()` — satu tempat, sehingga tidak bisa menyimpang dari yang
   * diuji `npm run cek:screening`.
   */
  screening: {
    status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
    expiresAt: string;
    firstAccessAt: string | null;
    agreedAt: string | null;
    declinedAt: string | null;
  } | null;
};

export type TestOption = { code: string; name: string };

/** Bentuk hasil pengiriman dari server — lihat src/lib/mailer.ts. */
type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' };

const statusLabel: Record<LamaranItem['status'], { text: string; cls: string }> = {
  NEW: { text: 'Belum discreening', cls: 'bg-sky-100 text-sky-800' },
  LOLOS_CV: { text: 'Lolos CV', cls: 'bg-brand-100 text-brand-700' },
  LINKED: { text: 'Lolos — sudah dibuatkan link', cls: 'bg-brand-100 text-brand-700' },
  ON_HOLD: { text: 'Tunda — masih dipertimbangkan', cls: 'bg-amber-100 text-amber-800' },
  IGNORED: { text: 'Tidak lolos', cls: 'bg-slate-200 text-slate-600' },
};

/**
 * Setelah berapa hari diam satu baris ditandai.
 *
 * Tujuh hari, dan angkanya **sementara** — batas yang bisa diatur HRD sendiri
 * ada di rencana A6c. Sampai itu ada, angkanya ditulis di sini, bukan disebar
 * ke beberapa tempat.
 *
 * Penandanya hanya muncul di tab yang menunggu KANDIDAT. Di tab yang menunggu
 * HRD, yang diam bukan kandidatnya melainkan kita sendiri, dan menandainya
 * sebagai keterlambatan orang lain menyesatkan.
 */
const BATAS_DIAM_HARI = 7;

/**
 * Keadaan satu baris di tab sesudah tes, sebagai satu pil pendek.
 *
 * Tabnya sudah menyatakan tahapnya; yang ini menyatakan hal yang TIDAK
 * terbaca dari tab — terutama di Penjadwalan, tempat "sudah punya jadwal" dan
 * "belum dijadwalkan sama sekali" duduk berdampingan dan menuntut tindakan
 * yang berbeda.
 *
 * Jamnya ditulis dalam WIB terang-terangan. Jam peramban HRD boleh saja
 * disetel ke zona lain, dan jadwal interview yang meleset tujuh jam adalah
 * kesalahan yang baru ketahuan saat kandidatnya sudah datang.
 */
function keadaanSesudahTes(it: LamaranItem): { text: string; cls: string } | null {
  const s = it.sesudahTes;
  if (!s) return null;

  if (it.tab === 'PENJADWALAN') {
    if (!s.interviewAt) {
      return { text: 'belum dijadwalkan', cls: 'bg-amber-100 text-amber-800' };
    }
    const waktu = new Date(s.interviewAt).toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    });
    return { text: `interview ${waktu} WIB`, cls: 'bg-sky-100 text-sky-800' };
  }

  if (it.tab === 'HASIL_INTERVIEW') {
    return s.interviewOutcome === 'PASSED'
      ? { text: 'lolos interview, penawaran belum disiapkan', cls: 'bg-brand-100 text-brand-700' }
      : { text: 'hasil belum dicatat', cls: 'bg-amber-100 text-amber-800' };
  }

  if (it.tab === 'OFFERING') {
    return s.offerStatus === 'SENT'
      ? { text: 'penawaran sudah dikirim', cls: 'bg-sky-100 text-sky-800' }
      : { text: 'penawaran belum dikirim', cls: 'bg-amber-100 text-amber-800' };
  }

  if (it.tab === 'FORM_OFFERING') {
    if (s.onboardingStatus === 'JOINED') {
      return { text: 'sudah masuk kerja', cls: 'bg-brand-100 text-brand-700' };
    }
    return s.onboardingStatus === 'SCHEDULED'
      ? { text: 'tanggal masuk sudah disepakati', cls: 'bg-sky-100 text-sky-800' }
      : { text: 'tanggal masuk belum dicatat', cls: 'bg-amber-100 text-amber-800' };
  }

  return null;
}

function hariSejak(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
}

const keadaanLabel: Record<KeadaanScreening, { text: string; cls: string }> = {
  BELUM_DIKIRIM: { text: 'belum dikirim', cls: 'bg-slate-100 text-slate-600' },
  // Dua keadaan menunggu dibedakan warnanya karena tindakannya berbeda: yang
  // belum dibuka pertanda nomornya salah atau pesannya tidak pernah sampai, yang
  // sudah dibuka cuma orang yang masih ragu.
  TERKIRIM_BELUM_DIBUKA: { text: 'terkirim, belum dibuka', cls: 'bg-amber-100 text-amber-800' },
  DIBUKA_BELUM_DIJAWAB: { text: 'dibuka, belum dijawab', cls: 'bg-sky-100 text-sky-800' },
  SETUJU: { text: 'setuju', cls: 'bg-brand-100 text-brand-700' },
  TIDAK_BERSEDIA: { text: 'tidak bersedia', cls: 'bg-slate-200 text-slate-600' },
  KEDALUWARSA: { text: 'kedaluwarsa', cls: 'bg-slate-200 text-slate-600' },
};

/**
 * Alasan tidak lolos, dipilih dari daftar.
 *
 * Kolom bebas saja tidak cukup: kalau tiap orang menulis dengan kalimatnya
 * sendiri, alasannya tidak bisa dihitung dan tidak bisa dijawab kalau pelamar
 * bertanya. Pilihan "Lainnya" tetap ada supaya tidak ada yang dipaksa masuk
 * kotak yang salah.
 */
const ALASAN = [
  'Kualifikasi tidak sesuai',
  'Pengalaman belum mencukupi',
  'Pendidikan tidak sesuai',
  'Lokasi penempatan tidak cocok',
  'Berkas tidak lengkap / CV tidak terlampir',
  'Bukan lamaran kerja',
  'Duplikat — sudah melamar sebelumnya',
] as const;

/**
 * Tab mengikuti urutan proses, diurutkan dari `tabLamaranLabel`.
 *
 * Diambil dari sana, tidak ditulis ulang di sini: daftar tab dan aturan yang
 * menentukan isinya harus berasal dari satu tempat, atau suatu hari akan ada tab
 * yang tidak pernah terisi karena namanya tidak cocok dengan yang dihitung.
 */
const TABS = (Object.keys(tabLamaranLabel) as TabLamaran[]).sort(
  (a, b) => tabLamaranLabel[a].urut - tabLamaranLabel[b].urut,
);

/**
 * Tindakan apa yang boleh muncul di tab mana. **Satu tab, satu tindakan utama.**
 *
 * Ini bukan soal kerapian. Tombol yang muncul di tempat yang salah DIPAKAI di
 * tempat yang salah: "Kirim form screening" yang masih terpampang di tab "Siap
 * kirim tes" akan menerbitkan tautan screening kedua untuk orang yang sudah
 * lolos screening — dan tautan itu tidak bisa ditarik kembali.
 *
 * Daftar ini dipakai DUA kali, oleh baris kandidat dan oleh bilah tindakan
 * massal. Kalau keduanya menyimpan daftarnya sendiri, suatu hari sebuah tombol
 * hilang dari baris tapi tetap ada di tindakan massal — dan yang massal justru
 * yang lebih berbahaya.
 *
 * Yang ada di sini hanya IZIN dari tabnya. Syarat keadaan lamarannya (misalnya
 * "Tunda cuma untuk yang belum diputuskan") tetap berlaku di tempatnya sendiri;
 * keduanya harus sama-sama terpenuhi.
 */
type Tindakan =
  | 'LOLOS_CV'
  | 'KIRIM_FORM'
  | 'TINJAU_FORM'
  | 'BUAT_LINK'
  | 'TINJAU_HASIL'
  | 'BUKA_SESI'
  | 'TUNDA'
  | 'TIDAK_LOLOS'
  | 'BUKA_LAGI';

const TINDAKAN_TAB: Record<TabLamaran, readonly Tindakan[]> = {
  BELUM_SCREENING: ['LOLOS_CV', 'TIDAK_LOLOS', 'TUNDA'],
  // "Buat link tes" DIHILANGKAN: urutannya form screening dulu. Melewatinya
  // berarti kandidat memegang tes sebelum menyetujui apa pun.
  LOLOS_CV: ['KIRIM_FORM', 'TIDAK_LOLOS', 'BUKA_LAGI'],
  // Semua tombol keputusan hilang di sini. Tautannya sudah di tangan orang dan
  // sedang ditunggu jawabannya; yang masuk akal cuma menagihnya kembali.
  DIKIRIM_WA: ['KIRIM_FORM'],
  FORM_MASUK: ['TINJAU_FORM'],
  SIAP_TES: ['BUAT_LINK'],
  DIKIRIM_TES: ['BUKA_SESI'],
  TES_SELESAI: ['TINJAU_HASIL'],
  PENJADWALAN: ['BUKA_SESI'],
  HASIL_INTERVIEW: ['BUKA_SESI'],
  OFFERING: ['BUKA_SESI'],
  FORM_OFFERING: ['BUKA_SESI'],
  MENGUNDURKAN_DIRI: ['BUKA_SESI'],
  // Cadangan belum tertutup: yang ditahan sebagai pembanding bisa dipanggil
  // kembali, dan itu berarti dibuatkan link tes.
  CADANGAN: ['BUAT_LINK', 'BUKA_SESI', 'TIDAK_LOLOS'],
  TUNDA: ['LOLOS_CV', 'TIDAK_LOLOS', 'BUKA_LAGI'],
  // 'BUKA_SESI' tetap ada walau tab ini sudah tertutup: yang gugur setelah tes
  // tidak punya tombol lain sama sekali, dan pertanyaan "kenapa orang ini
  // tidak dilanjutkan" justru paling sering datang setelah lamarannya ditutup.
  TIDAK_LOLOS: ['BUKA_SESI', 'BUKA_LAGI'],
};

/**
 * Tindakan massal yang boleh dijalankan di tab ini.
 *
 * Sengaja lebih sempit daripada tindakan per baris. Yang TIDAK pernah massal,
 * dan itu keputusan: WhatsApp (yang menekan kirim manusia) dan pembuatan link
 * tes (menuntut memilih tes untuk masing-masing orang; pilihan borongan berarti
 * sebagian mengerjakan tes yang tidak sesuai posisinya).
 */
const MASSAL_TAB: Record<TabLamaran, readonly ('LOLOS_CV' | 'TUNDA' | 'TIDAK_LOLOS')[]> = {
  BELUM_SCREENING: ['LOLOS_CV', 'TUNDA', 'TIDAK_LOLOS'],
  LOLOS_CV: ['TIDAK_LOLOS'],
  DIKIRIM_WA: [],
  FORM_MASUK: [],
  SIAP_TES: [],
  DIKIRIM_TES: [],
  TES_SELESAI: [],
  PENJADWALAN: [],
  HASIL_INTERVIEW: [],
  OFFERING: [],
  FORM_OFFERING: [],
  MENGUNDURKAN_DIRI: [],
  CADANGAN: ['TIDAK_LOLOS'],
  TUNDA: ['LOLOS_CV', 'TIDAK_LOLOS'],
  TIDAK_LOLOS: [],
};

const sumberLabel: Record<LamaranItem['source'], { text: string; cls: string }> = {
  EMAIL: { text: 'Email', cls: 'bg-slate-100 text-slate-600' },
  GLINTS: { text: 'Glints', cls: 'bg-indigo-100 text-indigo-700' },
  MANUAL: { text: 'Diketik manual', cls: 'bg-slate-100 text-slate-600' },
};

export type RiwayatPosisi = Record<string, { codes: string[]; tanggal: string | null }>;

export default function LamaranList({
  items,
  tests,
  posisiTersedia,
  riwayatPosisi,
  paketPosisi,
  penolakanMenyala,
  formScreeningSiap,
  totalLamaran,
  batasDimuat,
  sesiTanpaLamaran,
}: {
  items: LamaranItem[];
  tests: TestOption[];
  /**
   * Nama lowongan yang masih dibuka, untuk usulan pada kotak posisi.
   *
   * Ini bagian yang membereskan "AI Specialist" versus "Ai specialist":
   * ketikannya tetap bebas — lowongan baru memang muncul kapan saja — tapi
   * dengan usulan di depan mata, orang cenderung memilih daripada mengetik
   * ulang. Sisanya diselesaikan pencocokan di server, yang mengabaikan
   * besar-kecil huruf dan spasi berlebih.
   */
  posisiTersedia: string[];
  riwayatPosisi: RiwayatPosisi;
  /**
   * Paket tes yang sudah ditetapkan di halaman lowongan, per nama lowongan.
   *
   * Menang atas riwayatPosisi: paket adalah keputusan yang ditulis orang
   * sekali di awal, sedangkan riwayat cuma tebakan dari apa yang terakhir kali
   * dipakai. Tebakan tidak boleh menimpa keputusan.
   */
  paketPosisi: Record<string, string[]>;
  /**
   * Apakah surat penolakan sedang menyala.
   *
   * Wajib sampai ke layar ini: menandai "tidak lolos" berubah dari tindakan
   * internal jadi tindakan yang mengirim surat ke orang, dan surat tidak bisa
   * ditarik kembali. HRD harus tahu mana yang sedang berlaku SEBELUM menekan,
   * bukan sesudah.
   */
  penolakanMenyala: boolean;
  /**
   * Apakah sudah ada form screening yang terbit.
   *
   * Sampai ke layar ini supaya tombolnya bisa menerangkan keadaannya SEBELUM
   * ditekan. Tanpa itu HRD menekan, menunggu, lalu menerima keterangan dari
   * server bahwa naskahnya belum ada — padahal itu sudah diketahui sejak
   * halaman dibuka.
   */
  formScreeningSiap: boolean;
  /**
   * Jumlah seluruh lamaran di database, dan berapa yang benar-benar dimuat.
   *
   * Keduanya sampai ke layar supaya batasnya bisa **diumumkan**. Angka tab
   * dihitung dari yang termuat; batas yang tidak diumumkan terbaca sebagai
   * "sudah semuanya", dan tab "Tidak lolos (31)" yang sebenarnya 300 tidak
   * memunculkan error apa pun.
   */
  totalLamaran: number;
  batasDimuat: number;
  /**
   * Sesi tes yang tidak punya lamaran sama sekali — dibuat langsung dari halaman
   * Kandidat. Orang-orang itu tidak muncul di halaman ini, dan itu harus
   * dikatakan, bukan dibiarkan sebagai angka yang kurang.
   */
  sesiTanpaLamaran: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [openFor, setOpenFor] = useState<string | null>(null);
  // Sengaja KOSONG di awal, bukan semua tercentang: tidak semua pelamar
  // mengerjakan ketiga test, dan centang bawaan yang salah baru ketahuan setelah
  // link terlanjur dikirim. Isinya ditentukan saat panel dibuka, dari riwayat
  // posisi yang bersangkutan.
  const [selected, setSelected] = useState<string[]>([]);
  const [dariRiwayat, setDariRiwayat] = useState<string | null>(null);
  const [posisi, setPosisi] = useState('');
  // Begitu HRD mencentang sendiri, riwayat tidak boleh menimpanya lagi walau
  // posisinya diketik ulang — pilihan manusia menang atas tebakan otomatis.
  const [centangDisentuh, setCentangDisentuh] = useState(false);

  /** Menerapkan riwayat untuk satu posisi ke catatan dan centang test. */
  function terapkanPosisi(nilai: string, paksa = false) {
    setPosisi(nilai);
    const hasil = cariRiwayat(nilai);
    setDariRiwayat(hasil.catatan);
    if (paksa || !centangDisentuh) setSelected(hasil.codes);
  }

  /**
   * Riwayat test untuk satu posisi.
   *
   * Dipisahkan dari lamarannya supaya bisa dijalankan ulang saat HRD mengetik
   * posisi yang berbeda — bukan hanya sekali saat panel dibuka.
   */
  function cariRiwayat(posisi: string) {
    const kunci = posisi.trim().toLowerCase();

    // Paket lowongan diperiksa lebih dulu — lihat catatan pada prop-nya.
    const paket = kunci ? paketPosisi[kunci] : undefined;
    if (paket && paket.length > 0) {
      return {
        codes: paket,
        catatan:
          `Paket tes lowongan “${posisi.trim()}”. Diatur di halaman Lowongan; ` +
          'masih boleh diubah untuk kandidat ini.',
      };
    }

    const riwayat = kunci ? riwayatPosisi[kunci] : undefined;
    if (!riwayat) return { codes: [] as string[], catatan: null };
    const tanggal = riwayat.tanggal
      ? new Date(riwayat.tanggal).toLocaleDateString('id-ID', { dateStyle: 'medium' })
      : null;
    return {
      codes: riwayat.codes,
      catatan: `Mengikuti pilihan terakhir untuk posisi “${posisi.trim()}”${
        tanggal ? ` (${tanggal})` : ''
      }. Periksa lagi sebelum membuat link.`,
    };
  }
  const [days, setDays] = useState(7);
  const [link, setLink] = useState<{ id: string; url: string } | null>(null);
  const [emailStatus, setEmailStatus] = useState<HasilKirim | null>(null);
  const [tab, setTab] = useState<TabLamaran>('BELUM_SCREENING');
  /** Baris yang tercentang untuk tindakan massal. Dikosongkan tiap ganti tab. */
  const [pilih, setPilih] = useState<string[]>([]);
  const [massalBusy, setMassalBusy] = useState<{ selesai: number; total: number } | null>(null);
  const [massalTolak, setMassalTolak] = useState(false);
  const [tolakFor, setTolakFor] = useState<string | null>(null);
  const [alasan, setAlasan] = useState<string>(ALASAN[0]);
  const [alasanLain, setAlasanLain] = useState('');
  const [tundaFor, setTundaFor] = useState<string | null>(null);
  const [catatanTunda, setCatatanTunda] = useState('');
  const [waFor, setWaFor] = useState<string | null>(null);
  const [waHari, setWaHari] = useState(7);
  /**
   * Hasil penerbitan tautan screening.
   *
   * Tautannya HANYA ada di sini. Di database cuma sidiknya, jadi begitu panel
   * ditutup tautan itu tidak bisa ditampilkan lagi — hanya diterbitkan ulang.
   */
  const [waHasil, setWaHasil] = useState<{
    id: string;
    link: string;
    berlakuSampai: string;
  } | null>(null);
  // Naskahnya boleh disunting sebelum dikirim. Yang menekan kirim manusia, jadi
  // kalimatnya juga harus boleh disesuaikan manusia.
  const [waNaskah, setWaNaskah] = useState('');

  const jumlah = (k: TabLamaran) => items.filter((i) => i.tab === k).length;
  const tampil = items.filter((i) => i.tab === tab);
  const terpilih = tampil.filter((i) => pilih.includes(i.id));

  async function act(id: string, body: Record<string, unknown>) {
    setBusy(id);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/hrd/lamaran/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  /**
   * Menjalankan satu tindakan untuk banyak lamaran sekaligus.
   *
   * **Satu permintaan per lamaran, berurutan, bukan satu permintaan untuk
   * semuanya.** Dua sebabnya:
   *
   *  - Menandai tidak lolos bisa mengirim surat. Dua belas surat lewat SMTP
   *    dalam satu permintaan butuh beberapa menit — jauh melewati batas umur
   *    function di Vercel, dan yang terpotong di tengah meninggalkan sebagian
   *    orang tertandai tanpa surat, sebagian bersurat tanpa tanda.
   *  - Kalau satu baris gagal, sisanya tetap jalan, dan yang gagal disebut
   *    namanya. Satu permintaan borongan hanya bisa berhasil atau gagal
   *    seluruhnya.
   *
   * Kemajuannya ditampilkan karena dua belas pengiriman berurutan memang lambat,
   * dan layar yang diam membuat orang menekan tombolnya dua kali.
   */
  async function massal(ids: string[], body: Record<string, unknown>, kabar: (n: number) => string) {
    setError(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });

    const gagal: string[] = [];
    for (const [i, id] of ids.entries()) {
      const res = await fetch(`/api/hrd/lamaran/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        const nama = items.find((it) => it.id === id);
        gagal.push(`${nama?.applicantName ?? nama?.applicantEmail ?? id}: ${json.message ?? 'gagal'}`);
      }
      setMassalBusy({ selesai: i + 1, total: ids.length });
    }

    setMassalBusy(null);
    setPilih([]);
    setMassalTolak(false);
    router.refresh();

    const berhasil = ids.length - gagal.length;
    if (gagal.length > 0) {
      // Yang gagal disebut satu per satu. "3 dari 12 gagal" tanpa nama berarti
      // HRD harus menebak siapa yang perlu diulang.
      setError(`${gagal.length} gagal — ${gagal.join(' · ')}`);
    }
    if (berhasil > 0) setNotice(kabar(berhasil));
  }

  return (
    <div className="space-y-3">
      {/* Satu daftar usulan untuk seluruh halaman, bukan satu per kartu lamaran.
          Dengan 200 lamaran, menggambarnya berulang berarti ratusan salinan
          daftar yang sama di dalam halaman. */}
      <datalist id="daftar-lowongan-lamaran">
        {posisiTersedia.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      {/* Tab mengikuti urutan proses. Dikurung dalam satu kotak supaya terbaca
          sebagai satu pilihan yang berganti-ganti, bukan sebelas tombol tindakan
          yang berdiri sendiri.

          Titik hijau menandai tab yang menunggu HRD. Tanpa itu, sebelas angka
          berjajar sama-sama terlihat seperti pekerjaan, padahal empat di
          antaranya sedang menunggu orang lain. */}
      <div className="flex flex-wrap gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        {TABS.map((k) => {
          const aktif = tab === k;
          const kosong = jumlah(k) === 0;
          return (
            <button
              key={k}
              onClick={() => {
                setTab(k);
                // Centangan dikosongkan tiap ganti tab: tindakan massal yang
                // masih membawa pilihan dari tab lain akan mengenai orang yang
                // tidak sedang dilihat siapa pun.
                setPilih([]);
                setMassalTolak(false);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${
                aktif
                  ? 'bg-brand-600 font-semibold text-white'
                  : kosong
                    ? 'text-slate-400 hover:bg-slate-100'
                    : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tabMenungguHrd(k) && jumlah(k) > 0 && (
                <span
                  aria-label="menunggu tindakan HRD"
                  title="Menunggu tindakan HRD"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    aktif ? 'bg-white' : 'bg-brand-600'
                  }`}
                />
              )}
              {tabLamaranLabel[k].text}
              <span className={`tabular-nums ${aktif ? 'text-brand-100' : 'text-slate-400'}`}>
                {jumlah(k)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Satu kalimat tentang tab yang sedang dibuka. Dengan lima belas tab,
          judul dua kata saja tidak cukup — "Form masuk" dan "Form offering"
          berjajar di bilah yang sama dan bedanya tidak terbaca dari namanya. */}
      <p className="px-1 text-xs text-slate-500">{tabLamaranLabel[tab].keterangan}</p>

      {/* Batas pemuatan diumumkan, tidak didiamkan. Angka tab dihitung dari yang
          termuat; kalau ada yang belum termuat, angka itu bukan jumlah
          sebenarnya — dan pembaca berhak tahu sebelum memakainya. */}
      {totalLamaran > items.length && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Menampilkan <strong>{items.length}</strong> lamaran terbaru dari{' '}
          <strong>{totalLamaran}</strong> yang tercatat. Angka pada tab dihitung dari yang
          ditampilkan saja, jadi lamaran lama belum ikut terhitung.
        </p>
      )}

      {sesiTanpaLamaran > 0 && (
        <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600 shadow-sm">
          Ada <strong>{sesiTanpaLamaran}</strong> kandidat yang dibuatkan link tes langsung tanpa
          lewat lamaran. Mereka <strong>tidak muncul di halaman ini</strong> — bukanya di{' '}
          <Link href="/hrd" className="font-medium text-brand-700 underline">
            halaman Kandidat
          </Link>
          .
        </p>
      )}

      {/* Bilah tindakan massal. Muncul hanya kalau ada yang tercentang, supaya
          tidak memakan tempat saat tidak dipakai. */}
      {terpilih.length > 0 && (
        <div className="rounded-xl border border-brand-300 bg-brand-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-brand-800">
              {terpilih.length} dipilih
            </span>

            {massalBusy ? (
              <span className="text-sm text-slate-600">
                Mengerjakan… {massalBusy.selesai}/{massalBusy.total}
              </span>
            ) : (
              <>
                {/* Yang belum diputuskan boleh ditandai lolos CV sekaligus.
                    Tidak ada surat yang keluar dari tindakan ini. */}
                {MASSAL_TAB[tab].includes('LOLOS_CV') && (
                  <button
                    onClick={() =>
                      massal(
                        terpilih.map((i) => i.id),
                        { action: 'LOLOS_CV' },
                        (n) => `${n} lamaran ditandai lolos CV. Tidak ada surat yang dikirim.`,
                      )
                    }
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Tandai lolos CV
                  </button>
                )}

                {MASSAL_TAB[tab].includes('TUNDA') && (
                  <button
                    onClick={() =>
                      massal(
                        terpilih.map((i) => i.id),
                        { action: 'TUNDA' },
                        (n) => `${n} lamaran ditandai Tunda.`,
                      )
                    }
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-50"
                  >
                    Tunda
                  </button>
                )}

                {MASSAL_TAB[tab].includes('TIDAK_LOLOS') && (
                  <button
                    onClick={() => setMassalTolak(true)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Tidak lolos…
                  </button>
                )}

                <button
                  onClick={() => setPilih([])}
                  className="rounded-lg px-2 py-1.5 text-xs text-slate-500 underline"
                >
                  Batalkan pilihan
                </button>
              </>
            )}
          </div>

          {/* WhatsApp dan pembuatan link tes sengaja TIDAK ada di sini. Yang
              pertama harus satu per satu karena yang menekan kirim manusia; yang
              kedua menuntut memilih tes untuk masing-masing orang, dan pilihan
              borongan berarti sebagian mengerjakan tes yang tidak sesuai
              posisinya. */}
          {!massalBusy && (
            <p className="mt-2 text-xs text-slate-600">
              Kirim WhatsApp dan buat link tes tetap satu per satu — yang pertama karena Anda
              sendiri yang menekan kirim, yang kedua karena tesnya berbeda tiap posisi.
            </p>
          )}

          {massalTolak && !massalBusy && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Alasan tidak lolos untuk {terpilih.length} pelamar
              </label>
              <select
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:max-w-md"
              >
                {ALASAN.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
                <option value="LAINNYA">Lainnya…</option>
              </select>
              {alasan === 'LAINNYA' && (
                <input
                  value={alasanLain}
                  onChange={(e) => setAlasanLain(e.target.value)}
                  placeholder="Tulis alasannya"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:max-w-md"
                />
              )}

              {/* Surat tidak bisa ditarik kembali, jadi jumlahnya disebut dalam
                  kalimat konfirmasi — bukan hanya di tombol. */}
              <p
                className={`mt-2 rounded-lg p-2 text-xs ${
                  penolakanMenyala
                    ? 'border border-amber-300 bg-amber-50 text-amber-900'
                    : 'text-slate-600'
                }`}
              >
                {penolakanMenyala ? (
                  <>
                    <strong>
                      Surat penolakan akan dikirim ke {terpilih.length} alamat email.
                    </strong>{' '}
                    Surat yang sudah terkirim tidak bisa ditarik kembali. Alasan yang dipilih tidak
                    ikut dikirim.
                  </>
                ) : (
                  <>
                    Surat penolakan sedang dimatikan — ini hanya tercatat di aplikasi, tidak ada
                    email yang keluar.
                  </>
                )}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    const note = alasan === 'LAINNYA' ? alasanLain.trim() : alasan;
                    if (!note) {
                      setError('Alasannya belum diisi.');
                      return;
                    }
                    massal(
                      terpilih.map((i) => i.id),
                      { action: 'ABAIKAN', note },
                      (n) =>
                        penolakanMenyala
                          ? `${n} lamaran ditandai tidak lolos, suratnya dikirim.`
                          : `${n} lamaran ditandai tidak lolos. Tidak ada surat yang dikirim.`,
                    );
                  }}
                  className="rounded-lg bg-slate-700 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  {penolakanMenyala
                    ? `Tandai & kirim surat ke ${terpilih.length} orang`
                    : `Tandai ${terpilih.length} tidak lolos`}
                </button>
                <button
                  onClick={() => setMassalTolak(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Centang semua yang sedang ditampilkan. Sengaja hanya yang ditampilkan,
          bukan seluruh tab: mencentang orang yang tidak terlihat di layar adalah
          cara paling mudah mengirim surat ke orang yang tidak diniatkan.

          Hanya muncul di tab yang PUNYA tindakan massal. Centangan yang tidak
          bisa dipakai apa-apa cuma mengajak orang mencentang lalu menunggu
          bilah tindakan yang tidak akan pernah muncul. */}
      {tampil.length > 0 && MASSAL_TAB[tab].length > 0 && (
        <label className="flex w-fit items-center gap-2 px-1 text-xs text-slate-500">
          <input
            type="checkbox"
            checked={terpilih.length === tampil.length && tampil.length > 0}
            onChange={(e) => setPilih(e.target.checked ? tampil.map((i) => i.id) : [])}
            className="h-4 w-4 accent-brand-600"
          />
          Pilih semua yang ditampilkan ({tampil.length})
        </label>
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-700">
          {notice}
        </p>
      )}

      {items.length === 0 && (
        <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          Belum ada lamaran tercatat. Tekan “Catat lamaran” untuk memasukkan pelamar satu per satu,
          atau “Tarik email sekarang” untuk mengambil lamaran dari mailbox.
        </p>
      )}

      {items.length > 0 && tampil.length === 0 && (
        <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          {/* Kosongnya tab yang menunggu HRD adalah kabar baik, dan kalimatnya
              sebaiknya mengatakan begitu — bukan "tidak ada data", yang terbaca
              seperti sesuatu yang hilang. */}
          {tab === 'BELUM_SCREENING'
            ? 'Tidak ada lamaran yang menunggu discreening. Semua sudah diputuskan.'
            : tabMenungguHrd(tab)
              ? `Tidak ada yang menunggu di “${tabLamaranLabel[tab].text}”. Bagian ini beres.`
              : `Belum ada lamaran di “${tabLamaranLabel[tab].text}”.`}
        </p>
      )}

      {tampil.map((it) => {
        const badge = statusLabel[it.status];
        const sedang = busy === it.id;
        // Izin dari tabnya. Syarat keadaan lamarannya diperiksa terpisah di
        // tiap tombol — keduanya harus sama-sama terpenuhi.
        const bolehDiTab = (t: Tindakan) => TINDAKAN_TAB[it.tab].includes(t);
        // Lamaran dari email tidak membawa posisi; subjeknya ditebak di sini
        // hanya untuk ditampilkan, tidak pernah disimpan tanpa dilihat HRD.
        const usulan = it.positionApplied ? null : usulanPosisi(it.subject);

        /**
         * Bagian mana dari data diri kandidat yang tidak cocok dengan lamarannya.
         *
         * Nama yang di lamaran memang kosong TIDAK dihitung berbeda — banyak
         * akun email tidak memasang nama tampilan, dan menandainya sebagai
         * "berbeda" akan menyalakan peringatan pada hampir semua pelamar sampai
         * peringatannya berhenti berarti apa-apa.
         */
        const beda: string[] = [];
        if (it.kandidat) {
          if (it.applicantName && samakan(it.kandidat.nama) !== samakan(it.applicantName)) {
            beda.push('nama');
          }
          if (samakan(it.kandidat.email) !== samakan(it.applicantEmail)) beda.push('email');
        }

        return (
          <article
            key={it.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-slate-300"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 gap-3">
                {MASSAL_TAB[it.tab].length > 0 && (
                  <input
                    type="checkbox"
                    aria-label={`Pilih ${it.applicantName ?? it.applicantEmail}`}
                    checked={pilih.includes(it.id)}
                    onChange={(e) =>
                      setPilih((lama) =>
                        e.target.checked ? [...lama, it.id] : lama.filter((x) => x !== it.id),
                      )
                    }
                    className="mt-1 h-4 w-4 shrink-0 accent-brand-600"
                  />
                )}
                <Inisial nama={it.applicantName} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                    {it.applicantName ?? it.applicantEmail}
                    <Pil {...badge} />
                    <Pil {...sumberLabel[it.source]} />
                    {/* Penanda diam hanya di tab yang menunggu kandidat — lihat
                        catatan pada BATAS_DIAM_HARI. Hari ke-0 tidak ditandai:
                        yang baru dikirim tadi pagi bukan orang yang menghilang. */}
                    {it.diamSejak &&
                      tabMenungguKandidat(it.tab) &&
                      hariSejak(it.diamSejak) >= 1 && (
                        <Pil
                          text={`diam ${hariSejak(it.diamSejak)} hari`}
                          cls={
                            hariSejak(it.diamSejak) >= BATAS_DIAM_HARI
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-500'
                          }
                        />
                      )}
                    {(() => {
                      const k = keadaanSesudahTes(it);
                      return k ? <Pil {...k} /> : null;
                    })()}
                  </p>

                  {/*
                    Keterangan lamaran disusun memanjang ke kanan, bukan bertumpuk
                    ke bawah. Screening berarti membandingkan banyak pelamar
                    berturut-turut; kalau tiap keterangan menempati barisnya
                    sendiri, satu kartu jadi tinggi dan hanya dua tiga pelamar
                    yang muat di layar.

                    Tiap kolom tetap berlabel walau memakan tempat — tanpa label,
                    dua tanggal atau dua nama yang berdampingan tidak bisa
                    dibedakan artinya.
                  */}
                  <div className="mt-2.5 flex flex-wrap items-start gap-x-3 gap-y-2 text-sm">
                    <Kolom label="Email">
                      <span className="font-semibold text-slate-900">{it.applicantEmail}</span>
                      {it.phone && <span className="ml-1.5 text-slate-400">· {it.phone}</span>}
                    </Kolom>

                    {/* Kolom ini hanya ada setelah link dibuat — sebelum itu
                        konsepnya belum berlaku, dan menampilkan "—" pada semua
                        lamaran yang belum discreening hanya jadi derau. */}
                    {it.testSessionId && (
                      <>
                        <Pemisah />
                        <Kolom label="Data diri kandidat">
                          {it.kandidat ? (
                            <>
                              {it.kandidat.nama}
                              {beda.length > 0 && (
                                <span className="ml-1.5 text-xs font-medium text-amber-700">
                                  ({beda.join(' & ')} berbeda)
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400">belum diisi kandidat</span>
                          )}
                        </Kolom>
                      </>
                    )}

                    {/* Hanya muncul setelah tautan screening pernah
                        diterbitkan. Menampilkan "belum dikirim" pada semua
                        lamaran yang bahkan belum discreening cuma jadi derau. */}
                    {it.screening && (
                      <>
                        <Pemisah />
                        <Kolom label="Screening WA">
                          <Pil
                            {...keadaanLabel[
                              keadaanScreening(
                                {
                                  status: it.screening.status,
                                  expiresAt: new Date(it.screening.expiresAt),
                                  firstAccessAt: it.screening.firstAccessAt
                                    ? new Date(it.screening.firstAccessAt)
                                    : null,
                                },
                                new Date(),
                              )
                            ]}
                          />
                        </Kolom>
                      </>
                    )}

                    <Pemisah />
                    <Kolom label="Posisi">
                      {it.positionApplied ? (
                        it.positionApplied
                      ) : usulan ? (
                        <>
                          {usulan}
                          <span className="ml-1.5 text-xs text-slate-400"></span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </Kolom>

                    <Pemisah />
                    <Kolom label="Diterima">
                      {new Date(it.receivedAt).toLocaleString('id-ID', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </Kolom>

                    <Pemisah />
                    {/* Tiga keadaan yang berbeda artinya, jadi tidak boleh
                        diseragamkan jadi satu tanda hubung. */}
                    <Kolom label="Ditarik oleh">
                      {it.importedBy ? (
                        it.importedBy
                      ) : it.importedAt ? (
                        <span className="text-slate-500">otomatis (terjadwal)</span>
                      ) : (
                        <span className="text-slate-400">tidak tercatat</span>
                      )}
                    </Kolom>

                    <Pemisah />
                    <Kolom label="Subjek" lebar="max-w-[22rem]">
                      {it.subject ?? <span className="text-slate-400">—</span>}
                    </Kolom>

                    <Pemisah />
                    <Kolom label="CV">
                      {it.attachments.length === 0 ? (
                        <span className="text-xs text-slate-400">
                          {it.source === 'EMAIL'
                            ? 'tidak ada lampiran'
                            : 'buka di sumbernya'}
                        </span>
                      ) : (
                        <span className="inline-flex flex-wrap items-center gap-1.5">
                          {it.attachments.map((a) => (
                            <Lampiran key={a.id} lamaranId={it.id} berkas={a} />
                          ))}
                        </span>
                      )}
                    </Kolom>

                    {/* Skema sudah disaring saat disimpan; diperiksa lagi di sini supaya
                        baris lama atau yang masuk lewat jalur lain tetap tidak bisa
                        menanam alamat `javascript:` di halaman HRD. */}
                    {it.sourceUrl && /^https?:\/\//i.test(it.sourceUrl) && (
                      <>
                        <Pemisah />
                        <a
                          href={it.sourceUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="text-xs font-medium text-brand-600 underline"
                        >
                          Buka di {sumberLabel[it.source].text} ↗
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Tindakan utama tab ini. Tulisannya mengikuti tabnya, bukan
                    satu kata "Buka sesinya" untuk tujuh keadaan yang berbeda:
                    tombol yang tidak menyebut apa yang akan dikerjakan bikin
                    orang membukanya sekadar untuk memeriksa, lalu menutupnya
                    lagi. Panel yang dituju memang sudah ada di halaman sesi;
                    memindahkannya ke jendela mengambang di sini pekerjaan
                    tersendiri (nomor 8, 11, dan 13 pada rencana). */}
                {it.testSessionId && bolehDiTab('TINJAU_HASIL') && (
                  <Link
                    href={`/hrd/sessions/${it.testSessionId}/hasil`}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Tinjau hasil
                  </Link>
                )}
                {it.testSessionId && bolehDiTab('BUKA_SESI') && (
                  <Link
                    href={`/hrd/sessions/${it.testSessionId}`}
                    className={
                      it.tab === 'DIKIRIM_TES' || it.tab === 'MENGUNDURKAN_DIRI'
                        ? 'rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700'
                        : 'rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700'
                    }
                  >
                    {it.tab === 'PENJADWALAN'
                      ? it.sesudahTes?.interviewAt
                        ? 'Ubah jadwal'
                        : 'Atur jadwal & kirim'
                      : it.tab === 'HASIL_INTERVIEW'
                        ? it.sesudahTes?.interviewOutcome === 'PASSED'
                          ? 'Lanjutkan offering'
                          : 'Catat hasil interview'
                        : it.tab === 'OFFERING'
                          ? 'Catat jawaban penawaran'
                          : it.tab === 'FORM_OFFERING'
                            ? 'Catat masuk kerja'
                            : 'Buka sesinya'}
                  </Link>
                )}
                {bolehDiTab('TINJAU_FORM') && (
                  <Link
                    href="/hrd/screening/jawaban"
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Tinjau jawabannya
                  </Link>
                )}
                {/* Langkah pertama pada alur sekarang: menandai lolos CV tanpa
                    mengirim apa pun. Dulu "lolos" berarti langsung membuat link
                    tes; sekarang masih ada dua langkah di antaranya, dan
                    melewatinya berarti kandidat memegang tes sebelum menyetujui
                    apa pun. */}
                {bolehDiTab('LOLOS_CV') && (it.status === 'NEW' || it.status === 'ON_HOLD') && (
                  <button
                    onClick={async () => {
                      const out = await act(it.id, { action: 'LOLOS_CV' });
                      if (out) setNotice('Ditandai lolos CV. Belum ada yang dikirim.');
                    }}
                    disabled={sedang}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    Tandai lolos CV
                  </button>
                )}
                {/* Ditawarkan pada lamaran yang belum dibuatkan link tes.
                    Urutan alurnya: form screening dulu, link tes menyusul
                    setelah jawabannya ditinjau — menyetujui perjanjian belum
                    berarti lolos. */}
                {bolehDiTab('KIRIM_FORM') && it.status !== 'LINKED' && it.status !== 'IGNORED' && (
                  <button
                    onClick={() => {
                      const buka = waFor === it.id ? null : it.id;
                      setWaFor(buka);
                      setWaHasil(null);
                      setOpenFor(null);
                      setTolakFor(null);
                      setTundaFor(null);
                    }}
                    disabled={sedang}
                    className="rounded-lg border border-brand-300 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
                  >
                    {it.screening ? 'Kirim form screening lagi' : 'Kirim form screening'}
                  </button>
                )}
                {bolehDiTab('BUAT_LINK') && it.status !== 'LINKED' && (
                  <button
                    onClick={() => {
                      const buka = openFor === it.id ? null : it.id;
                      setOpenFor(buka);
                      setLink(null);
                      setTolakFor(null);
                      setWaFor(null);
                      if (buka) {
                        setCentangDisentuh(false);
                        // Posisi yang sudah tercatat (CSV/manual) dipakai apa
                        // adanya; lamaran dari email diberi usulan dari subjek.
                        terapkanPosisi(it.positionApplied ?? usulanPosisi(it.subject), true);
                      }
                    }}
                    disabled={sedang}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    Buat link tes
                  </button>
                )}
                {/* Tunda hanya ditawarkan pada lamaran yang belum diputuskan.
                    Menawarkannya lagi pada yang SUDAH ditunda tidak berarti apa-
                    apa, dan pada yang sudah tidak lolos justru membingungkan. */}
                {bolehDiTab('TUNDA') && it.status === 'NEW' && (
                  <button
                    onClick={() => {
                      setTundaFor(tundaFor === it.id ? null : it.id);
                      setCatatanTunda('');
                      setOpenFor(null);
                      setTolakFor(null);
                    }}
                    disabled={sedang}
                    className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-50 disabled:opacity-50"
                  >
                    Tunda
                  </button>
                )}
                {bolehDiTab('TIDAK_LOLOS') && (it.status === 'NEW' || it.status === 'ON_HOLD') ? (
                  <button
                    onClick={() => {
                      setTolakFor(tolakFor === it.id ? null : it.id);
                      setAlasan(ALASAN[0]);
                      setAlasanLain('');
                      setOpenFor(null);
                      setTundaFor(null);
                    }}
                    disabled={sedang}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 disabled:opacity-50"
                  >
                    Tidak lolos
                  </button>
                ) : null}
                {bolehDiTab('BUKA_LAGI') &&
                (it.status === 'IGNORED' || it.status === 'ON_HOLD' || it.status === 'LOLOS_CV') ? (
                  <button
                    onClick={() => act(it.id, { action: 'BUKA_LAGI' })}
                    disabled={sedang}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-50"
                  >
                    {it.status === 'ON_HOLD'
                      ? 'Batalkan tunda'
                      : it.status === 'LOLOS_CV'
                        ? 'Batalkan lolos CV'
                        : 'Buka lagi'}
                  </button>
                ) : null}
              </div>
            </div>


            {it.bodyText && (
              <details className="mt-3">
                <summary className="cursor-pointer text-xs text-slate-500">Isi email</summary>
                <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                  {it.bodyText}
                </pre>
              </details>
            )}

            {tundaFor === it.id && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <label
                  className="mb-1 block text-sm font-medium text-amber-900"
                  htmlFor={`tunda-${it.id}`}
                >
                  Kenapa ditunda? <span className="font-normal text-amber-700">(boleh kosong)</span>
                </label>
                <input
                  id={`tunda-${it.id}`}
                  value={catatanTunda}
                  onChange={(e) => setCatatanTunda(e.target.value)}
                  placeholder="mis. menunggu pembanding, atau menunggu konfirmasi user"
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 sm:max-w-md"
                />
                <p className="mt-2 text-xs text-amber-800">
                  Pelamar <strong>tidak</strong> menerima surat apa pun. Lamarannya pindah ke
                  saringan <strong>Tunda</strong> dan tetap terhitung sebagai pekerjaan yang belum
                  selesai, jadi tidak hilang dari perhatian.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={async () => {
                      const out = await act(it.id, {
                        action: 'TUNDA',
                        note: catatanTunda.trim() || undefined,
                      });
                      if (!out) return;
                      setTundaFor(null);
                      setNotice('Lamaran ditandai Tunda. Tidak ada surat yang dikirim.');
                    }}
                    disabled={sedang}
                    className="rounded-lg bg-amber-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
                  >
                    {sedang ? 'Menyimpan…' : 'Tandai tunda'}
                  </button>
                  <button
                    onClick={() => setTundaFor(null)}
                    className="rounded-lg border border-amber-300 px-4 py-1.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {tolakFor === it.id && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor={`alasan-${it.id}`}>
                  Alasan tidak lolos screening
                </label>
                <select
                  id={`alasan-${it.id}`}
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 sm:max-w-md"
                >
                  {ALASAN.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                  <option value="LAINNYA">Lainnya…</option>
                </select>

                {alasan === 'LAINNYA' && (
                  <input
                    value={alasanLain}
                    onChange={(e) => setAlasanLain(e.target.value)}
                    placeholder="Tulis alasannya"
                    className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 sm:max-w-md"
                  />
                )}

                {penolakanMenyala ? (
                  <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <strong>Pelamar akan menerima surat pemberitahuan.</strong> Menekan tombol di
                    bawah mengirim surat ke <strong>{it.applicantEmail}</strong>, dan surat yang
                    sudah terkirim tidak bisa ditarik kembali. Alasan yang Anda pilih{' '}
                    <strong>tidak</strong> ikut dikirim — itu catatan internal.
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    Alasannya tersimpan di aplikasi sebagai catatan internal. Aplikasi tidak mengirim
                    pemberitahuan apa pun ke pelamar.
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={async () => {
                      const teks = alasan === 'LAINNYA' ? alasanLain.trim() : alasan;
                      const out = await act(it.id, { action: 'ABAIKAN', note: teks || undefined });
                      if (!out) return;
                      setTolakFor(null);

                      // Hasil kirim TIDAK boleh dibuang diam-diam. Kalau
                      // suratnya gagal, HRD perlu tahu supaya bisa mengabari
                      // sendiri — penandaannya sendiri sudah tersimpan.
                      const kirim = out.email as HasilKirim | undefined;
                      if (kirim?.terkirim) {
                        setNotice(`Ditandai tidak lolos. Surat pemberitahuan dikirim ke ${it.applicantEmail}.`);
                      } else if (kirim && kirim.sebab !== 'DIMATIKAN') {
                        setError(
                          `Ditandai tidak lolos, tetapi surat ke ${it.applicantEmail} gagal terkirim — ${kirim.alasan}`,
                        );
                      }
                    }}
                    disabled={sedang || (alasan === 'LAINNYA' && alasanLain.trim() === '')}
                    className="rounded-lg bg-slate-700 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    {sedang ? 'Menyimpan…' : 'Tandai tidak lolos'}
                  </button>
                  <button
                    onClick={() => setTolakFor(null)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {waFor === it.id && (
              <PanelWa
                it={it}
                hari={waHari}
                setHari={setWaHari}
                hasil={waHasil?.id === it.id ? waHasil : null}
                naskah={waNaskah}
                setNaskah={setWaNaskah}
                sedang={sedang}
                formSiap={formScreeningSiap}
                tutup={() => {
                  setWaFor(null);
                  setWaHasil(null);
                }}
                terbitkan={async () => {
                  setBusy(it.id);
                  setError(null);
                  setNotice(null);
                  try {
                    const res = await fetch('/api/hrd/screening/tautan', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ applicationId: it.id, validForDays: waHari }),
                    });
                    const out = await res.json().catch(() => null);
                    if (!res.ok) {
                      setError(out?.message ?? 'Tautan gagal diterbitkan.');
                      return;
                    }
                    const berlakuSampai = new Intl.DateTimeFormat('id-ID', {
                      dateStyle: 'long',
                      timeZone: 'Asia/Jakarta',
                    }).format(new Date(String(out.expiresAt)));
                    setWaHasil({ id: it.id, link: String(out.link), berlakuSampai });
                    setWaNaskah(
                      naskahScreeningWa({
                        nama: it.applicantName,
                        posisi: it.positionApplied,
                        tautan: String(out.link),
                        berlakuSampai,
                      }),
                    );
                    // Kolom keadaan di kartu ikut berubah. Dimuat ulang supaya
                    // kartu tidak tetap menunjukkan keadaan sebelum tautan ini
                    // ada — HRD yang membaca layar basi akan menerbitkan dua kali.
                    router.refresh();
                  } catch {
                    setError(
                      'Sambungan terputus. Tautannya belum tentu gagal — muat ulang halaman dan periksa dulu sebelum menerbitkan lagi.',
                    );
                  } finally {
                    setBusy(null);
                  }
                }}
                salin={async (teks: string) => {
                  try {
                    await navigator.clipboard.writeText(teks);
                    setNotice('Tersalin.');
                  } catch {
                    setError('Browser menolak menyalin — blok teksnya lalu salin manual.');
                  }
                }}
              />
            )}

            {openFor === it.id && !link && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                {it.linkSebelumnya > 0 && (
                  <p className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    Email <strong>{it.applicantEmail}</strong> sudah pernah dibuatkan link test{' '}
                    {it.linkSebelumnya}× sebelumnya. Kalau ini lamaran ulang untuk posisi lain,
                    silakan lanjut. Kalau maksudnya mengirim ulang link yang sama, lebih baik buka
                    sesi lamanya dan terbitkan link baru dari sana.
                  </p>
                )}

                {/* Posisi diketik di sini, bukan diambil dari subjek diam-diam.
                    Lamaran dari email tidak membawa posisi sama sekali; tanpa
                    kotak ini, pencocokan riwayat tidak akan pernah bekerja untuk
                    lamaran yang masuk lewat email. */}
                <div className="mb-3">
                  <label
                    className="mb-1 block text-sm font-medium text-slate-700"
                    htmlFor={`posisi-${it.id}`}
                  >
                    Posisi dilamar
                  </label>
                  <input
                    id={`posisi-${it.id}`}
                    list="daftar-lowongan-lamaran"
                    value={posisi}
                    onChange={(e) => terapkanPosisi(e.target.value)}
                    placeholder="mis. Data Analyst"
                    maxLength={120}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 sm:max-w-md"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {it.positionApplied
                      ? 'Tercatat dari data lamaran. Boleh diperbaiki.'
                      : it.subject
                        ? `Usulan dari subjek email: “${it.subject}”. Periksa dan perbaiki kalau tidak sesuai.`
                        : 'Lamaran ini tidak membawa keterangan posisi.'}{' '}
                    Yang Anda tulis di sini dipakai mencocokkan test untuk pelamar berikutnya di
                    posisi yang sama, dan menentukan lowongan mana yang menghitung pelamar ini.
                    {posisiTersedia.length > 0 && ' Pilih dari daftar usulan kalau ada.'}
                  </p>
                </div>

                {dariRiwayat ? (
                  <p className="mb-3 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
                    {dariRiwayat}
                  </p>
                ) : (
                  <p className="mb-3 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
                    {posisi.trim()
                      ? `Belum ada riwayat test untuk posisi “${posisi.trim()}”, jadi belum ada yang tercentang. Pilih sendiri test yang sesuai.`
                      : 'Posisi belum diisi, jadi riwayat test belum bisa dicocokkan. Pilih sendiri test yang sesuai.'}
                  </p>
                )}

                <fieldset className="mb-3">
                  <legend className="mb-1 text-sm font-medium text-slate-700">
                    Test yang dikerjakan
                  </legend>
                  {tests.map((t) => (
                    <label key={t.code} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selected.includes(t.code)}
                        onChange={() => {
                          setCentangDisentuh(true);
                          setSelected((prev) =>
                            prev.includes(t.code)
                              ? prev.filter((c) => c !== t.code)
                              : [...prev, t.code],
                          );
                        }}
                        className="h-4 w-4 accent-brand-600"
                      />
                      {t.name}
                    </label>
                  ))}
                </fieldset>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    aria-label="Masa berlaku link"
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
                  >
                    <option value={3}>3 hari</option>
                    <option value={7}>7 hari</option>
                    <option value={14}>14 hari</option>
                    <option value={30}>30 hari</option>
                  </select>
                  <button
                    onClick={async () => {
                      const out = await act(it.id, {
                        action: 'BUAT_LINK',
                        testCodes: selected,
                        validForDays: days,
                        positionApplied: posisi.trim() || undefined,
                      });
                      if (out?.link) {
                        setLink({ id: it.id, url: String(out.link) });
                        setEmailStatus((out.email as HasilKirim) ?? null);
                        setOpenFor(null);
                      }
                    }}
                    disabled={sedang || selected.length === 0}
                    className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    {sedang ? 'Membuat…' : 'Buat link'}
                  </button>
                  <button
                    onClick={() => setOpenFor(null)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {link?.id === it.id && (
              <div className="mt-3 rounded-xl border border-brand-500 bg-brand-50 p-4">
                {emailStatus?.terkirim ? (
                  <p className="mb-2 text-sm font-medium text-brand-700">
                    Undangan sudah dikirim ke {it.applicantEmail}. Link di bawah ini salinan
                    cadangan — tidak bisa ditampilkan lagi setelah halaman ditutup.
                  </p>
                ) : (
                  <p className="mb-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <strong>Link dibuat, tetapi emailnya belum terkirim.</strong>{' '}
                    {emailStatus?.sebab === 'BELUM_DIATUR'
                      ? 'Pengaturan pengiriman email belum diisi.'
                      : (emailStatus?.alasan ?? '')}{' '}
                    Salin link di bawah dan kirimkan sendiri — link ini{' '}
                    <strong>tidak bisa ditampilkan lagi</strong>.
                  </p>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    readOnly
                    value={link.url}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                  />
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(link.url);
                        setNotice('Link tersalin.');
                      } catch {
                        setError('Browser menolak menyalin — blok teksnya lalu salin manual.');
                      }
                    }}
                    className="shrink-0 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
                  >
                    Salin
                  </button>
                </div>
              </div>
            )}

            {it.note && (
              <p className="mt-2 text-xs text-slate-500">
                {it.status === 'IGNORED' ? 'Alasan tidak lolos' : 'Catatan'}: {it.note}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

/**
 * Menerbitkan tautan screening, lalu menyerahkannya ke WhatsApp milik HRD.
 *
 * **Aplikasi tidak mengirim apa pun dari sini.** Yang disiapkan hanya nomor dan
 * naskahnya; tombol terakhir membuka WhatsApp, dan yang menekan kirim manusia.
 * Cara resmi Meta berbayar per percakapan dan butuh verifikasi bisnis; gateway
 * tidak resmi dilarang Meta, dan nomor yang ketahuan diblokir permanen beserta
 * seluruh riwayat percakapan dengan kandidat.
 *
 * Yang tetap dihemat, dan itu sebagian besar kerepotannya: nomor tidak disalin
 * tangan, naskah tidak diketik ulang, dan tautan tidak mungkin tertukar antar
 * kandidat. Yang terakhir itu yang paling berbahaya sebelum tombol ini ada.
 */
function PanelWa({
  it,
  hari,
  setHari,
  hasil,
  naskah,
  setNaskah,
  sedang,
  formSiap,
  tutup,
  terbitkan,
  salin,
}: {
  it: LamaranItem;
  hari: number;
  setHari: (n: number) => void;
  hasil: { id: string; link: string; berlakuSampai: string } | null;
  naskah: string;
  setNaskah: (t: string) => void;
  sedang: boolean;
  formSiap: boolean;
  tutup: () => void;
  terbitkan: () => void;
  salin: (teks: string) => void;
}) {
  const nomor = bacaNomor(it.phone);

  return (
    <div className="mt-3 rounded-xl border border-brand-300 bg-brand-50/60 p-4">
      {!formSiap ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Belum ada naskah perjanjian yang terbit.</strong> Susun naskahnya di halaman{' '}
          <strong>Dokumen &amp; Form</strong> lalu terbitkan — tautan tanpa naskah tidak menyetujui
          apa pun.
        </p>
      ) : !hasil ? (
        <>
          <p className="text-sm text-slate-700">
            Tautan ini membuka <strong>perjanjian awal + pertanyaan screening</strong>, bukan tes.
            Naskah dan formnya diambil dari <strong>lowongan yang dilamar</strong> orang ini, jadi
            dua pelamar untuk lowongan berbeda menerima isi yang berbeda. Jawabannya ditinjau dulu
            sebelum link tes dikirim.
          </p>

          {/* Keadaan nomornya ditunjukkan SEBELUM tautan diterbitkan. Kalau
              nomornya tidak terbaca, HRD perlu tahu sekarang — bukan setelah
              tautannya jadi dan ternyata tidak ada tempat mengirimnya. */}
          <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3 text-sm">
            <span className="text-xs uppercase tracking-wide text-slate-400">Nomor WhatsApp</span>
            {nomor.ok ? (
              <p className="font-medium text-slate-900">
                {nomor.tampil}
                <span className="ml-2 text-xs font-normal text-slate-500">
                  (tercatat: {it.phone})
                </span>
              </p>
            ) : (
              <>
                <p className="font-medium text-amber-800">{nomor.alasan}</p>
                <p className="mt-1 text-xs text-slate-600">
                  Tautannya tetap bisa diterbitkan — salin lalu kirim sendiri lewat email atau
                  saluran lain. Nomornya <strong>tidak ditebak</strong>: menebak berarti sesekali
                  mengirim data pelamar ini ke nomor orang lain, dan tidak ada tanda apa pun saat
                  itu terjadi.
                </p>
              </>
            )}
          </div>

          {it.screening && (
            <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Pelamar ini <strong>sudah pernah</strong> dikirimi tautan screening. Menerbitkan yang
              baru <strong>mematikan tautan yang lama</strong> — kalau dia sedang mengisinya,
              isiannya hilang.
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select
              value={hari}
              onChange={(e) => setHari(Number(e.target.value))}
              aria-label="Masa berlaku tautan screening"
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            >
              <option value={3}>3 hari</option>
              <option value={7}>7 hari</option>
              <option value={14}>14 hari</option>
              <option value={30}>30 hari</option>
            </select>
            <button
              onClick={terbitkan}
              disabled={sedang}
              className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {sedang ? 'Menerbitkan…' : 'Terbitkan tautan'}
            </button>
            <button
              onClick={tutup}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700"
            >
              Batal
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm font-medium text-brand-800">
            Tautan sudah diterbitkan, berlaku sampai {hasil.berlakuSampai}. Belum ada yang dikirim —
            langkah terakhir ada di WhatsApp Anda.
          </p>

          <label className="mt-3 block text-xs uppercase tracking-wide text-slate-500">
            Naskah pesan (boleh disunting)
          </label>
          <textarea
            value={naskah}
            onChange={(e) => setNaskah(e.target.value)}
            rows={10}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
          />

          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={hasil.link}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
            />
            <button
              onClick={() => salin(hasil.link)}
              className="shrink-0 rounded-lg border border-brand-300 bg-white px-4 py-2 text-sm font-semibold text-brand-700"
            >
              Salin tautan
            </button>
          </div>
          <p className="mt-1 text-xs text-amber-800">
            Tautan ini <strong>tidak bisa ditampilkan lagi</strong> setelah panel ditutup — yang
            tersimpan hanya sidiknya. Kalau hilang, terbitkan yang baru.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {nomor.ok ? (
              // Tautan sungguhan, bukan window.open: pemblokir jendela sembulan
              // menghentikan yang kedua tanpa pemberitahuan, dan yang tampak
              // rusak adalah tombolnya.
              <a
                href={tautanWa(nomor.e164, naskah)}
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
              >
                Buka WhatsApp ke {nomor.tampil} ↗
              </a>
            ) : (
              <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                Nomornya tidak bisa dipakai membuka WhatsApp ({nomor.alasan}) — salin tautan di atas
                lalu kirim lewat email. Tidak ada nomor telepon <strong>bukan penghalang</strong>.
              </p>
            )}
            <button
              onClick={() => salin(naskah)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
            >
              Salin naskah
            </button>
            <button
              onClick={tutup}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
            >
              Tutup
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Satu keterangan dalam barisan memanjang: label kecil di atas, isi di bawahnya.
 *
 * Label tetap ditulis walau memakan tempat. Tanpa label, dua tanggal atau dua
 * nama yang berdampingan tidak bisa dibedakan artinya — pembaca harus menebak
 * mana "diterima" dan mana "ditinjau".
 */
function Kolom({
  label,
  lebar = '',
  children,
}: {
  label: string;
  /** Batas lebar, untuk isi yang bisa sangat panjang seperti subjek email. */
  lebar?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={`flex min-w-0 flex-col ${lebar}`}>
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      <span className="truncate text-slate-700">{children}</span>
    </span>
  );
}

/** Garis tipis pemisah antar keterangan. */
function Pemisah() {
  return (
    <span className="hidden h-7 w-px shrink-0 self-center bg-slate-200 sm:block" aria-hidden />
  );
}

/**
 * Satu lampiran: nama berkas yang bisa diklik, plus tombol unduh terpisah.
 *
 * PDF dibuka di tab baru; sisanya langsung turun sebagai unduhan. Tab baru,
 * bukan jendela mengambang di halaman ini — berkas kiriman orang luar tidak
 * pernah digambar di dalam halaman aplikasi.
 */
function Lampiran({
  lamaranId,
  berkas,
}: {
  lamaranId: string;
  berkas: LamaranItem['attachments'][number];
}) {
  // Hanya lampiran email yang bisa diambil aplikasi. Berkas di sumber lain butuh
  // login ke sana, jadi tidak ditawarkan.
  if (!berkas.dariEmail) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-500">
        {berkas.filename} · buka di sumbernya
      </span>
    );
  }

  const alamat = `/api/hrd/lamaran/${lamaranId}/lampiran/${berkas.id}`;
  return (
    <span className="inline-flex max-w-full items-stretch overflow-hidden rounded-lg border border-slate-200">
      <a
        href={berkas.bisaDilihat ? `${alamat}?tampil=1` : alamat}
        target={berkas.bisaDilihat ? '_blank' : undefined}
        rel={berkas.bisaDilihat ? 'noreferrer noopener' : undefined}
        title={berkas.bisaDilihat ? 'Buka di tab baru' : 'Unduh berkas'}
        className="inline-flex min-w-0 items-center gap-1.5 px-2 py-1 text-xs text-slate-700 transition hover:bg-brand-50/60 hover:text-brand-700"
      >
        <span className="truncate">{berkas.filename}</span>
        <span className="shrink-0 text-slate-400">{ukuran(berkas.sizeBytes)}</span>
      </a>
      {berkas.bisaDilihat && (
        <a
          href={alamat}
          title="Unduh berkas"
          aria-label={`Unduh ${berkas.filename}`}
          className="flex shrink-0 items-center border-l border-slate-200 px-1.5 text-slate-400 transition hover:bg-brand-50/60 hover:text-brand-700"
        >
          <IconUnduh className="h-3.5 w-3.5" />
        </a>
      )}
    </span>
  );
}

/**
 * Menebak posisi dari subjek email — sebagai USULAN, bukan sebagai data.
 *
 * Hasilnya selalu muncul di kotak yang bisa diubah dan harus dilihat HRD sebelum
 * link dibuat. Sengaja tidak pernah disimpan diam-diam: subjek email formatnya
 * bebas, dan tebakan yang meleset akan mengotori riwayat posisi — padahal
 * riwayat itulah yang nanti menentukan test mana yang dikirim ke pelamar
 * berikutnya. Salah di situ berarti orang mengerjakan test yang tidak semestinya.
 *
 * Karena itu tebakannya sengaja dibuat sederhana. Yang tidak cocok dengan pola
 * umum dikembalikan kosong, bukan dipaksakan.
 */
function usulanPosisi(subject: string | null): string {
  let teks = (subject ?? '').trim();
  if (!teks) return '';

  // Buang pembuka yang lazim: "Lamaran Pekerjaan - Data Analyst", "CV - ...".
  teks = teks.replace(
    /^(lamaran(\s+(pekerjaan|kerja))?|melamar(\s+(posisi|sebagai))?|application(\s+for)?|job\s+application|berkas\s+lamaran|cv)\b[\s:–—-]*/i,
    '',
  );

  // Pola paling umum: "Posisi - Nama Pelamar". Ambil bagian sebelum pemisah.
  const potong = teks.split(/\s+[-–—|]\s+/)[0] ?? '';
  const bersih = potong.replace(/\s+/g, ' ').trim();

  // Hanya panjangnya yang diperiksa. Sisa satu kata TIDAK dibuang, karena
  // "Programmer" dan "Akuntan" adalah posisi yang sah — sementara "Ainur" jelas
  // bukan, dan tidak ada cara memisahkan keduanya tanpa menebak. Itu bagian yang
  // sengaja diserahkan ke HRD lewat kotak yang bisa diubah.
  if (bersih.length < 3 || bersih.length > 120) return '';
  return bersih;
}

/**
 * Menyeragamkan teks sebelum dibandingkan.
 *
 * Beda huruf besar-kecil dan spasi ganda bukan perbedaan yang perlu diributkan —
 * "Bunga  Lestari" dan "bunga lestari" adalah orang yang sama.
 */
function samakan(teks: string) {
  return teks.trim().toLowerCase().replace(/\s+/g, ' ');
}

function ukuran(bytes: number | null) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
