'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Inisial, Pil } from '../_ui/Panel';
import { IconUnduh } from '../_ui/Icons';
import Modal from '../_ui/Modal';
import TinjauJawaban from '../_ui/TinjauJawaban';
import TinjauHasilTes, { type HasilSesi } from '../_ui/TinjauHasilTes';
import JadwalInterview, { type JadwalSesi } from '../_ui/JadwalInterview';
import type { BarisJawaban } from '@/lib/screening-tampil';
import { keadaanScreening, type KeadaanScreening } from '@/lib/screening';
import {
  keadaanMenungguHrd,
  urutanKeadaan,
  TAB_TERTUTUP,
  type KeadaanBaris,
  type TabLamaran,
} from '@/lib/tahap';
import { periksaAlasanBuka, periksaTanggalBuka } from '@/lib/sesi-buka';
import { keadaanBarisLabel, tabLamaranLabel } from '@/lib/labels';
import { BilahTab } from '../_ui/Tab';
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
  /** Apa yang sedang ditunggu dari orang ini — dihitung server, per baris. */
  keadaan: KeadaanBaris;
  /**
   * Sejak kapan bolanya di tangan kandidat, kalau memang sedang di tangannya.
   * null berarti yang ditunggu bukan kandidat — jadi tidak ada yang perlu
   * ditagih.
   */
  diamSejak: string | null;
  testSessionId: string | null;
  /** Lowongan yang sudah ditetapkan HRD untuk lamaran ini, kalau ada. */
  positionId: string | null;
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
    /** Dipakai membuka jendela tinjauan jawabannya. */
    id: string;
    status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
    expiresAt: string;
    firstAccessAt: string | null;
    agreedAt: string | null;
    declinedAt: string | null;
  } | null;
};

export type TestOption = { code: string; name: string };

/**
 * Apa yang akan diterima orang kalau ditetapkan pada satu lowongan.
 *
 * Bentuknya sama persis dengan `RingkasLowongan` di `screening-paket.ts`,
 * ditulis ulang di sini karena berkas ini komponen layar dan tidak boleh
 * mengimpor apa pun yang menyentuh database.
 */
export type LowonganPilihan = {
  id: string;
  name: string;
  jabatan: string | null;
  posisi: string | null;
  isActive: boolean;
  naskah: string | null;
  forms: string[];
  dilewati: string[];
  halangan: string[];
  tes: string[];
  tesMati: string[];
};

/** Dipakai dropdown jenjang untuk lowongan yang belum dirinci HRD. */
const TANPA_JENJANG = '(belum dirinci)';

/** Bentuk hasil pengiriman dari server — lihat src/lib/mailer.ts. */
type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' };

const statusLabel: Record<LamaranItem['status'], { text: string; cls: string }> = {
  NEW: { text: 'Belum screening', cls: 'bg-sky-100 text-sky-800' },
  LOLOS_CV: { text: 'Lolos CV', cls: 'bg-brand-100 text-brand-700' },
  LINKED: { text: 'Lolos — sudah dibuatkan link', cls: 'bg-brand-100 text-brand-700' },
  // Nilai enum di database tetap ON_HOLD; yang diganti tulisan di layarnya
  // (29 Agustus 2026). Mengganti nilai enum Postgres butuh migrasi dan memutus
  // baris lama yang sudah tercatat — dan tidak ada yang didapat dari itu.
  ON_HOLD: { text: 'Dipertimbangkan', cls: 'bg-amber-100 text-amber-800' },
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

  if (it.tab === 'INTERVIEW') {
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

  if (it.tab === 'BERGABUNG') {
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
 * Tab yang prosesnya sudah berhenti disembunyikan di belakang satu tombol
 * (29 Agustus 2026, keputusan HRD).
 *
 * Yang dikerjakan tiap hari cuma delapan tab perjalanan. Keempat tab tertutup
 * dibuka waktu ada yang bertanya "dulu orang ini kenapa" — dan menjajarkannya di
 * bilah yang sama membuat delapan yang utama menyempit demi empat yang jarang
 * dibuka.
 *
 * Disembunyikan, bukan DIHAPUS: tiap lamaran wajib punya tepat satu tab, dan
 * tab yang tidak ada di layar berarti orangnya hilang tanpa satu pun tanda.
 */
const TERTUTUP: ReadonlySet<TabLamaran> = new Set(TAB_TERTUTUP);

/**
 * Jumlah kolom tabel lamaran — dipakai `colSpan` pada baris rincian.
 *
 * Ditulis sebagai tetapan, bukan angka yang diketik ulang di tempatnya:
 * `colSpan` yang tertinggal saat ada kolom ditambah tidak memunculkan error,
 * ia cuma membuat baris rincian berhenti sebelum ujung tabel — dan yang
 * melihatnya mengira ada kolom yang gagal tergambar.
 */
const KOLOM_TABEL = 7;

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
  | 'KIRIM_UJIAN'
  | 'TINJAU_FORM'
  | 'BUAT_LINK'
  | 'KIRIM_TES'
  | 'TINJAU_HASIL'
  | 'ATUR_JADWAL'
  | 'BUKA_SESI'
  | 'BUKA_KEMBALI'
  | 'TUNDA'
  | 'TIDAK_LOLOS'
  | 'BUKA_LAGI';

const TINDAKAN_TAB: Record<TabLamaran, readonly Tindakan[]> = {
  BELUM_SCREENING: ['LOLOS_CV', 'TIDAK_LOLOS', 'TUNDA'],
  /**
   * "Kirim link tes" KEMBALI ke sini (29 Agustus 2026), dan larangan lama
   * hilang bukan karena diabaikan.
   *
   * Aturan lamanya: "urutannya form screening dulu — melewatinya berarti
   * kandidat memegang tes sebelum menyetujui apa pun." Sejak urutannya
   * berubah, tidak ada lagi yang harus disetujui lebih dulu: naskah ketentuan
   * jadi opsional (28 Agustus 2026), dan form kandidat pindah ke belakang,
   * dikirim bersama undangan interview.
   *
   * Satu tombol, tanpa memilih tes: paketnya dibaca dari lowongan orang itu.
   * Pertanyaan yang muncul seratus kali dengan jawaban yang sama seratus kali
   * bukan kehati-hatian — tiap kemunculannya menambah satu kemungkinan salah
   * centang yang baru ketahuan setelah kandidat mengerjakan tes yang keliru.
   */
  LOLOS_CV: ['KIRIM_TES', 'TIDAK_LOLOS', 'BUKA_LAGI'],
  /**
   * Tab PSIKOTES memuat yang sedang mengerjakan DAN yang hasilnya menunggu
   * dibaca — dua keadaan, satu tab (29 Agustus 2026).
   *
   * Keduanya boleh berdampingan karena masing-masing sudah menjaga syarat
   * keadaannya sendiri: "Tinjau hasil" hanya muncul untuk yang hasilnya
   * benar-benar ada, dan "Buka kembali" hanya untuk sesi yang kedaluwarsa.
   * Izin dari tab dan syarat keadaan lamaran harus sama-sama terpenuhi.
   *
   * **'BUKA_SESI' sengaja DIBUANG dari sini** (29 Agustus 2026). Ia membawa
   * HRD keluar dari daftar, dan seluruh yang dikerjakan di halaman sesi pada
   * tahap ini sudah bisa dikerjakan dari jendela "Tinjau hasil". Dua tombol
   * yang mengarah ke hal yang sama — satu ke jendela, satu ke halaman lain —
   * membuat orang menekan yang mana saja lalu kehilangan antrean yang sedang
   * dikerjakannya.
   */
  PSIKOTES: ['TINJAU_HASIL', 'BUKA_KEMBALI'],
  /**
   * Tab TES TEKNIS — TOMBOL KIRIM & TINJAUNYA MENYUSUL di langkah 2 & 3.
   *
   * Dibiarkan tanpa tombol pengiriman dengan sengaja, bukan diisi tombol yang
   * paling mirip: "Kirim form screening" di sini akan menerbitkan tautan form
   * kandidat, bukan tautan ujian — dan tautan yang salah tidak bisa ditarik
   * kembali setelah dikirim.
   *
   * Tabnya sendiri belum bisa dicapai siapa pun selama `adaUjian` masih
   * `false` di `lamaran/page.tsx`.
   */
  // Tautan ujian diterbitkan DI SINI, bukan ikut paket form.
  TES_TEKNIS: ['KIRIM_UJIAN', 'TINJAU_FORM', 'BUKA_SESI'],
  // 'BUKA_SESI' tetap ikut, tapi bukan tombol utamanya: menjadwalkan dikerjakan
  // di jendela, mencatat hasil interviewnya masih di halaman sesi.
  // Form kandidat menyusul undangan interview — dua-duanya di tab ini.
  INTERVIEW: ['ATUR_JADWAL', 'KIRIM_FORM', 'BUKA_SESI'],
  HASIL_INTERVIEW: ['BUKA_SESI'],
  OFFERING: ['BUKA_SESI'],
  BERGABUNG: ['BUKA_SESI'],
  MENGUNDURKAN_DIRI: ['BUKA_SESI'],
  /**
   * Cadangan belum tertutup: yang ditahan bisa dipanggil kembali.
   *
   * Sejak tab "Tunda" dibuang (29 Agustus 2026), tab ini memuat DUA rombongan
   * yang ditahan di tahap berbeda — yang ditunda di screening CV, dan yang
   * disimpan sebagai pembanding sesudah tes. Tombolnya gabungan keduanya, dan
   * itu aman karena tiap tombol memeriksa syarat keadaan lamarannya sendiri:
   * "Tandai lolos CV" cuma muncul untuk yang berstatus NEW/ON_HOLD, dan
   * "Buat link tes" tidak pernah muncul untuk yang belum lolos CV.
   */
  CADANGAN: ['LOLOS_CV', 'BUAT_LINK', 'BUKA_SESI', 'TIDAK_LOLOS', 'BUKA_LAGI'],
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
const MASSAL_TAB: Record<
  TabLamaran,
  readonly ('LOLOS_CV' | 'TUNDA' | 'TIDAK_LOLOS' | 'KIRIM_TES' | 'KIRIM_FORM')[]
> = {
  BELUM_SCREENING: ['LOLOS_CV', 'TUNDA', 'TIDAK_LOLOS'],
  // Kirim form screening massal — lewat EMAIL. WhatsApp tetap satu per satu,
  // karena tombol kirim terakhirnya ditekan manusia.
  /**
   * Kirim link PSIKOTES boleh massal, dan sekarang di sinilah tempatnya —
   * pindah dari tab "Siap kirim tes" yang sudah tidak ada (29 Agustus 2026).
   *
   * Ini membalik aturan lama "pembuatan link tes tidak bisa massal", dan
   * sebabnya hilang bukan diabaikan: keberatannya dulu adalah pilihan
   * borongan membuat sebagian orang mengerjakan tes yang tidak sesuai
   * posisinya. Sekarang tidak ada pilihan borongan — tiap kandidat memakai
   * paket lowongannya sendiri, jadi dua belas orang bisa menerima dua belas
   * susunan tes yang berbeda dalam satu tindakan.
   */
  LOLOS_CV: ['KIRIM_TES', 'TIDAK_LOLOS'],
  PSIKOTES: [],
  // Menyusul bersama tombolnya di langkah 2 — lihat catatan di TINDAKAN_TAB.
  TES_TEKNIS: [],
  INTERVIEW: [],
  HASIL_INTERVIEW: [],
  OFFERING: [],
  BERGABUNG: [],
  MENGUNDURKAN_DIRI: [],
  // Gabungan tindakan massal tab Cadangan dan Tunda yang lama — "Tandai lolos
  // CV" ikut karena tab ini sekarang juga memuat yang ditunda di tahap CV.
  CADANGAN: ['LOLOS_CV', 'TIDAK_LOLOS'],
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
  lowongan,
  penolakanMenyala,
  totalLamaran,
  prosesTerpotong,
  sesiTanpaLamaran,
  tabAwal,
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
   * Seluruh lowongan beserta naskah, form, dan paket tesnya.
   *
   * Sampai ke layar utuh, bukan dibaca per permintaan, supaya jendela
   * "Tandai lolos CV" bisa menampilkan akibat pilihannya **sebelum**
   * tombolnya ditekan. Menetapkan lowongan yang salah tidak memunculkan
   * error — yang terjadi adalah orangnya menerima form yang bukan untuk
   * posisinya, dan itu baru ketahuan kalau ada yang membandingkan.
   */
  lowongan: LowonganPilihan[];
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
   * Jumlah seluruh lamaran di database, dan berapa yang benar-benar dimuat.
   *
   * Keduanya sampai ke layar supaya batasnya bisa **diumumkan**. Angka tab
   * dihitung dari yang termuat; batas yang tidak diumumkan terbaca sebagai
   * "sudah semuanya", dan tab "Tidak lolos (31)" yang sebenarnya 300 tidak
   * memunculkan error apa pun.
   */
  totalLamaran: number;
  /**
   * Apakah jaring pengaman kueri kedua kena.
   *
   * Kalau `true`, ada lamaran yang **sudah masuk corong** tapi tidak termuat —
   * dan itu keadaan yang berbeda jauh dari sekadar "email lama belum termuat".
   * Yang pertama bisa berarti orang yang sedang menunggu tindakan hilang dari
   * layar; yang kedua tidak.
   */
  prosesTerpotong: boolean;
  /**
   * Sesi tes yang tidak punya lamaran sama sekali — dibuat langsung dari halaman
   * Kandidat. Orang-orang itu tidak muncul di halaman ini, dan itu harus
   * dikatakan, bukan dibiarkan sebagai angka yang kurang.
   */
  sesiTanpaLamaran: number;
  /** Tab yang dibuka pertama, dari `?tab=` pada alamat halaman. */
  tabAwal?: TabLamaran;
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
  // Tab pembuka boleh ditentukan dari luar lewat alamat halaman (?tab=...),
  // supaya corong di halaman Kandidat bisa mengantar langsung ke tahap yang
  // ditekan. Tanpa itu, angka di corong cuma bisa dibaca, dan yang membacanya
  // harus mencari sendiri tabnya di halaman ini.
  const [tab, setTab] = useState<TabLamaran>(tabAwal ?? 'BELUM_SCREENING');
  /** Baris yang tercentang untuk tindakan massal. Dikosongkan tiap ganti tab. */
  const [pilih, setPilih] = useState<string[]>([]);
  const [massalBusy, setMassalBusy] = useState<{ selesai: number; total: number } | null>(null);
  const [massalTolak, setMassalTolak] = useState(false);
  /** Keempat tab yang prosesnya sudah berhenti sedang ditampilkan atau tidak. */
  const [bukaTertutup, setBukaTertutup] = useState(false);

  /**
   * Menu tindakan yang sedang terbuka, beserta letak tombolnya di layar.
   *
   * Letaknya ikut disimpan karena menunya digambar `position: fixed` di luar
   * tabel. Pembungkus tabel bergulir mendatar, dan wadah yang bergulir memotong
   * apa pun yang keluar dari batasnya — menu yang digambar di dalam sel akan
   * terpotong begitu isinya lebih tinggi daripada barisnya.
   */
  const [menuFor, setMenuFor] = useState<{ id: string; x: number; y: number } | null>(null);
  /** Menu yang sedang tergambar & tombol yang membukanya — lihat `tutup()`. */
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pemicuRef = useRef<HTMLButtonElement | null>(null);

  /**
   * Menu ditutup saat menekan di luar, menekan Esc, atau menggulir.
   *
   * Menggulir ikut menutup karena letaknya dicatat SEKALI saat dibuka: kalau
   * halamannya digulir sementara menunya terbuka, menu itu tinggal menggantung
   * di tempat lamanya, jauh dari baris yang dimaksudnya — dan yang menekannya
   * mengira sedang menindak orang yang salah.
   */
  useEffect(() => {
    if (!menuFor) return;

    /**
     * Penekanan DI DALAM menu tidak boleh menutupnya.
     *
     * Diperiksa lewat `contains`, bukan `stopPropagation` di komponennya.
     * Sebabnya bukan selera — ini bug yang sempat terjadi (29 Agustus 2026) dan
     * membuat SELURUH tombol di menu tidak bekerja sama sekali:
     *
     * Penutup ini dipasang di `window` pada fase CAPTURE, sedangkan React
     * memasang penanganannya di akar dokumen. Jadi penutup ini selalu berjalan
     * LEBIH DULU daripada `onMouseDown` mana pun di dalam menu —
     * `stopPropagation` di sana tidak akan pernah sempat menahannya. Menunya
     * lenyap saat tombolnya baru ditekan, tombolnya hilang dari halaman, dan
     * peristiwa `click`-nya tidak pernah sampai ke mana-mana.
     *
     * Tombol pembuka menu ikut dikecualikan supaya penekanan keduanya kembali
     * menutup menu, bukan menutup lalu membukanya lagi seketika.
     */
    const tutup = (e?: Event) => {
      const t = e?.target;
      if (t instanceof Node && (menuRef.current?.contains(t) || pemicuRef.current?.contains(t))) {
        return;
      }
      setMenuFor(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuFor(null);
    };

    window.addEventListener('mousedown', tutup, true);
    window.addEventListener('keydown', esc);
    window.addEventListener('scroll', tutup, true);
    window.addEventListener('resize', tutup);
    return () => {
      window.removeEventListener('mousedown', tutup, true);
      window.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', tutup, true);
      window.removeEventListener('resize', tutup);
    };
  }, [menuFor]);
  const [tolakFor, setTolakFor] = useState<string | null>(null);
  const [alasan, setAlasan] = useState<string>(ALASAN[0]);
  const [alasanLain, setAlasanLain] = useState('');
  const [tundaFor, setTundaFor] = useState<string | null>(null);
  /**
   * Jendela "Rincian lamaran": lamaran mana yang sedang dibuka.
   *
   * Isinya sudah ikut termuat bersama daftarnya — subjek, isi email, dan
   * keterangan penariknya semua ada di `LamaranItem`. Jadi jendela ini TIDAK
   * memanggil apa pun ke server, berbeda dari jendela tinjauan jawaban
   * screening yang isinya memang belum ada.
   */
  const [rincianFor, setRincianFor] = useState<string | null>(null);
  // Jendela "Tandai lolos CV": lamaran mana yang sedang dibuka, dan lowongan
  // apa yang sedang dipilih di dalamnya.
  const [lolosFor, setLolosFor] = useState<string | null>(null);
  const [lolosPosisi, setLolosPosisi] = useState<string>('');
  /**
   * Nomor WhatsApp yang diketik HRD di jendela "Tandai lolos CV".
   *
   * Ditanyakan di sini karena sumbernya sama dengan lowongannya: CV yang baru
   * saja dibaca. Nomor pada lamaran email sering tidak terbaca — pengirimnya
   * menaruhnya di badan surat atau di lampiran — dan sebelum ini satu-satunya
   * jalan adalah menyalinnya tangan ke WhatsApp.
   */
  const [lolosTelepon, setLolosTelepon] = useState<string>('');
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

  /**
   * Berapa orang di tab ini yang benar-benar menunggu HRD.
   *
   * Inilah yang menggantikan titik hijau tingkat tab. Pada tab gabungan,
   * angka utuhnya tidak lagi memberi tahu apa pun — "Psikotes 12" bisa berarti
   * dua belas orang masih mengerjakan (tidak ada kerjaan) atau dua belas hasil
   * menunggu dibaca (setengah hari kerja). Angka kedua ini yang membedakannya.
   */
  const perluTinjau = (k: TabLamaran) =>
    items.filter((i) => i.tab === k && keadaanMenungguHrd(i.keadaan)).length;

  /**
   * Yang menuntut tindakan naik ke atas.
   *
   * Tanpa ini, penggabungan tab menyembunyikan pekerjaan: hasil yang sudah
   * masuk tenggelam di antara orang-orang yang tesnya masih berjalan, dan HRD
   * harus menggulir mencarinya. Urutan di dalam satu keadaan dibiarkan seperti
   * datangnya — sudah terurut tanggal dari server.
   */
  const tampil = items
    .filter((i) => i.tab === tab)
    .slice()
    .sort((a, b) => urutanKeadaan(a.keadaan) - urutanKeadaan(b.keadaan));
  const terpilih = tampil.filter((i) => pilih.includes(i.id));

  /**
   * Isi menu tindakan satu baris.
   *
   * Dipisah jadi fungsi karena menunya digambar DI LUAR tabel — kalau digambar
   * di dalam selnya, ia terpotong pembungkus tabel yang bergulir mendatar.
   * Isinya sama persis dengan tombol-tombol yang dulu berjajar di sel terakhir;
   * yang berubah cuma tempatnya berdiri.
   *
   * Aturan lamanya tetap: izin dari TAB diperiksa `bolehDiTab`, dan syarat
   * keadaan lamarannya diperiksa terpisah di tiap tombol. Keduanya harus
   * sama-sama terpenuhi — tombol yang muncul di tempat yang salah DIPAKAI di
   * tempat yang salah.
   */
  function isiMenuTindakan(it: LamaranItem) {
    const sedang = busy === it.id;
    const bolehDiTab = (t: Tindakan) => TINDAKAN_TAB[it.tab].includes(t);

    return (
      <>
                {/* Tindakan utama tab ini. Tulisannya mengikuti tabnya, bukan
                    satu kata "Buka sesinya" untuk tujuh keadaan yang berbeda:
                    tombol yang tidak menyebut apa yang akan dikerjakan bikin
                    orang membukanya sekadar untuk memeriksa, lalu menutupnya
                    lagi. Panel yang dituju memang sudah ada di halaman sesi;
                    memindahkannya ke jendela mengambang di sini pekerjaan
                    tersendiri (nomor 8, 11, dan 13 pada rencana). */}
                {it.testSessionId && bolehDiTab('TINJAU_HASIL') && (
                  <button
                    onClick={() => bukaHasil(it.testSessionId!)}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Tinjau hasil
                  </button>
                )}
                {it.testSessionId && bolehDiTab('ATUR_JADWAL') && (
                  <button
                    onClick={() => bukaJadwal(it.testSessionId!)}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    {it.sesudahTes?.interviewAt ? 'Ubah jadwal' : 'Atur jadwal & kirim'}
                  </button>
                )}
                {it.testSessionId && bolehDiTab('BUKA_SESI') && (
                  <Link
                    href={`/hrd/sessions/${it.testSessionId}`}
                    className={
                      // PENJADWALAN ikut jadi tombol sekunder sejak tab itu
                      // punya tombol utamanya sendiri.
                      it.tab === 'MENGUNDURKAN_DIRI' || it.tab === 'INTERVIEW'
                        ? 'rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700'
                        : 'rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700'
                    }
                  >
                    {/* Penjadwalan sudah punya tombol utamanya sendiri (jendela
                        di atas), jadi tautan ini tinggal jadi jalan ke halaman
                        sesi. Dua tombol bertuliskan sama persis di satu baris
                        membuat orang menekan yang mana saja lalu menemukan
                        layar yang tidak diharapkannya. */}
                    {it.tab === 'INTERVIEW'
                      ? 'Buka sesinya'
                      : it.tab === 'HASIL_INTERVIEW'
                        ? it.sesudahTes?.interviewOutcome === 'PASSED'
                          ? 'Lanjutkan offering'
                          : 'Catat hasil interview'
                        : it.tab === 'OFFERING'
                          ? // Tab Offering memuat penawaran yang masih ditunggu
                            // jawabannya DAN yang sudah diterima. Tulisannya
                            // mengikuti mana yang sedang dilihat — tombol yang
                            // menyuruh "catat jawaban" pada orang yang sudah
                            // menjawab membuat orang mengira ada yang terlewat.
                            it.sesudahTes?.offerStatus === 'ACCEPTED'
                            ? 'Catat masuk kerja'
                            : 'Catat jawaban penawaran'
                          : 'Buka sesinya'}
                  </Link>
                )}
                {/* Tombolnya TIDAK disembunyikan walau nanti ditolak. Alasan
                    penolakannya — tes mana yang sudah dikerjakan, sesi yang
                    ternyata dibatalkan — justru yang perlu dibaca HRD, dan
                    menyembunyikan tombolnya hanya menyembunyikan keterangan itu.
                    Yang menjaga tetap server. */}
                {it.testSessionId && bolehDiTab('BUKA_KEMBALI') && (
                  <button
                    onClick={() => bukaJendelaBuka(it)}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Buka kembali
                  </button>
                )}
                {bolehDiTab('TINJAU_FORM') && it.screening && (
                  <button
                    onClick={() => bukaTinjauan(it.screening!.id)}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Tinjau jawabannya
                  </button>
                )}
                {/* Langkah pertama pada alur sekarang: menandai lolos CV tanpa
                    mengirim apa pun. Dulu "lolos" berarti langsung membuat link
                    tes; sekarang masih ada dua langkah di antaranya, dan
                    melewatinya berarti kandidat memegang tes sebelum menyetujui
                    apa pun. */}
                {bolehDiTab('LOLOS_CV') && (it.status === 'NEW' || it.status === 'ON_HOLD') && (
                  <button
                    onClick={() => {
                      // Lowongan yang sudah tercatat dipilihkan lebih dulu;
                      // kalau belum ada, ditebak dari ketikan lamarannya —
                      // tebakan yang tetap harus disetujui orang sebelum
                      // tombolnya ditekan.
                      const tebakan =
                        it.positionId ??
                        cocokLowongan(it.positionApplied ?? usulanPosisi(it.subject))?.id ??
                        '';
                      setLolosFor(it.id);
                      setLolosPosisi(tebakan);
                      // Diisi dari yang sudah tercatat, bukan dikosongkan: kalau
                      // kosong, HRD yang cuma mau membetulkan lowongannya akan
                      // menghapus nomor yang sudah benar tanpa menyadarinya.
                      setLolosTelepon(it.phone ?? '');
                      // Dikosongkan kalau tidak ada tebakan: kalau tidak, jenjang
                      // dari lamaran yang dibuka sebelumnya ikut terbawa ke sini,
                      // dan kotak posisinya menampilkan daftar yang bukan miliknya.
                      if (!tebakan) setLolosJenjang('');
                      setOpenFor(null);
                      setTolakFor(null);
                      setTundaFor(null);
                      setWaFor(null);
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
                {/**
                 * SATU tombol untuk dua tautan (29 Agustus 2026).
                 *
                 * Isinya ditentukan tab tempat orangnya berada: di "Tes teknis"
                 * yang terbit tautan UJIAN, di "Interview & form" yang terbit
                 * tautan FORM. Satu tombol, bukan dua yang saling menyembunyikan
                 * — panel penyusun pesannya sama persis, dan menyalinnya jadi
                 * dua berarti dua panel yang suatu hari berbeda isinya.
                 *
                 * Syarat `status !== 'LINKED'` yang dulu ada DIBUANG: kedua tab
                 * ini justru datang sesudah link tes dibuat, jadi statusnya
                 * memang selalu LINKED di sana.
                 */}
                {(bolehDiTab('KIRIM_FORM') || bolehDiTab('KIRIM_UJIAN')) &&
                  it.status !== 'IGNORED' && (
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
                      {bolehDiTab('KIRIM_UJIAN')
                        ? it.keadaan === 'BELUM_DIKIRIM'
                          ? 'Kirim tautan ujian'
                          : 'Kirim tautan ujian lagi'
                        : it.screening
                          ? 'Kirim form kandidat lagi'
                          : 'Kirim form kandidat'}
                    </button>
                  )}
                {bolehDiTab('KIRIM_TES') && it.status !== 'LINKED' && (
                  <button
                    onClick={() => {
                      setKirimTesFor([it.id]);
                      setOpenFor(null);
                      setTolakFor(null);
                      setTundaFor(null);
                      setWaFor(null);
                    }}
                    disabled={sedang}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    Kirim link tes
                  </button>
                )}
                {/* `ON_HOLD` ikut ditahan sejak tab Tunda dilebur ke Cadangan
                    (29 Agustus 2026). Orang yang ditunda di tahap CV belum
                    punya lowongan yang ditetapkan HRD, dan paket tesnya dibaca
                    dari sana — membuatkan link untuknya berarti mengirim tes
                    yang tidak pernah dipilih siapa pun. Yang benar: tandai
                    lolos CV dulu. */}
                {bolehDiTab('BUAT_LINK') && it.status !== 'LINKED' && it.status !== 'ON_HOLD' && (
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
                    Pertimbangkan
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
                      ? 'Batalkan pertimbangkan'
                      : it.status === 'LOLOS_CV'
                        ? 'Batalkan lolos CV'
                        : 'Buka lagi'}
                  </button>
                ) : null}
      </>
    );
  }

  // --- Keadaan turunan jendela "Tandai lolos CV" ---
  //
  // Dua dropdown yang MENYARING SATU DAFTAR, bukan dua daftar yang berdiri
  // sendiri. Kalau berdiri sendiri, HRD bisa memilih pasangan jenjang+posisi
  // yang tidak ada barisnya di daftar lowongan — dan yang tersimpan jadi
  // lowongan karangan, atau tidak tersimpan sama sekali.
  const lolosLamaran = items.find((i) => i.id === lolosFor) ?? null;
  const rincianLamaran = items.find((i) => i.id === rincianFor) ?? null;

  // --- Jendela tinjauan jawaban screening ---
  //
  // Isinya dibaca saat jendelanya DIBUKA, bukan ikut dimuat bersama daftar
  // lamaran: satu jawaban memuat seluruh pertanyaan beserta isiannya, dan
  // memuat itu untuk 300 lamaran berarti mengirim ratusan jawaban ke browser
  // yang hampir semuanya tidak akan dibuka siapa pun.
  const [tinjauFor, setTinjauFor] = useState<string | null>(null);
  const [tinjauBaris, setTinjauBaris] = useState<BarisJawaban | null>(null);
  const [tinjauError, setTinjauError] = useState<string | null>(null);

  async function bukaTinjauan(screeningId: string) {
    setTinjauFor(screeningId);
    setTinjauBaris(null);
    setTinjauError(null);
    const res = await fetch(`/api/hrd/screening/jawaban/${screeningId}`);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setTinjauError(json.message ?? 'Gagal membaca jawabannya.');
      return;
    }
    const json = await res.json();
    setTinjauBaris(json.baris as BarisJawaban);
  }

  // --- Jendela tinjauan HASIL PSIKOTES ---
  //
  // Menggantikan tautan yang MEMBAWA HRD KELUAR ke halaman sesi. Meninjau
  // setumpuk hasil adalah pekerjaan berturut-turut: begitu halamannya
  // berpindah, antrean yang sedang dikerjakan hilang dan orang berikutnya harus
  // dicari lagi dari awal. Alasan memuatnya saat dibuka sama dengan di atas.
  const [hasilFor, setHasilFor] = useState<string | null>(null);
  const [hasilSesi, setHasilSesi] = useState<HasilSesi | null>(null);
  const [hasilError, setHasilError] = useState<string | null>(null);

  async function bukaHasil(sessionId: string) {
    setHasilFor(sessionId);
    setHasilSesi(null);
    setHasilError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}/hasil`);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setHasilError(json.message ?? 'Gagal membaca hasil testnya.');
      return;
    }
    const json = await res.json();
    setHasilSesi(json.hasil as HasilSesi);
  }

  // --- Jendela penjadwalan interview ---
  const [jadwalFor, setJadwalFor] = useState<string | null>(null);
  const [jadwalSesi, setJadwalSesi] = useState<JadwalSesi | null>(null);
  const [jadwalError, setJadwalError] = useState<string | null>(null);

  async function bukaJadwal(sessionId: string) {
    setJadwalFor(sessionId);
    setJadwalSesi(null);
    setJadwalError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}/jadwal`);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setJadwalError(json.message ?? 'Gagal membaca jadwalnya.');
      return;
    }
    const json = await res.json();
    setJadwalSesi(json.jadwal as JadwalSesi);
  }

  // --- Jendela "Buka kembali sesi tes" ---
  //
  // Keadaannya dibaca saat jendelanya DIBUKA, bukan ikut dimuat bersama daftar
  // lamaran. Alasan pertamanya sama dengan tinjauan jawaban di atas; yang kedua
  // lebih penting — isinya bergantung pada JAM. Sesi yang masih hidup saat
  // halaman dimuat bisa sudah mati saat tombolnya ditekan, dan angka yang ikut
  // dimuat di awal akan menampilkan keadaan yang sudah tidak berlaku.
  const [bukaFor, setBukaFor] = useState<string | null>(null);
  const [bukaKeadaan, setBukaKeadaan] = useState<KeadaanBuka | null>(null);
  const [bukaError, setBukaError] = useState<string | null>(null);
  const [bukaTanggal, setBukaTanggal] = useState('');
  const [bukaAlasan, setBukaAlasan] = useState('');

  const bukaLamaran = items.find((i) => i.id === bukaFor) ?? null;
  // Aturan yang SAMA dengan server (`sesi-buka.ts`, murni, diuji `cek:sesi`).
  // Kalau layar memakai aturannya sendiri, keduanya pasti menyimpang — dan
  // penyimpangannya muncul sebagai "tombolnya ada kok ditolak" dari orang yang
  // tidak bisa memperbaiki apa pun.
  const bukaMasalahAlasan = bukaAlasan === '' ? null : periksaAlasanBuka(bukaAlasan);
  const bukaMasalahTanggal =
    bukaTanggal === '' ? null : ambilPesanTanggal(periksaTanggalBuka(bukaTanggal, new Date()));

  async function bukaJendelaBuka(it: LamaranItem) {
    setBukaFor(it.id);
    setBukaKeadaan(null);
    setBukaError(null);
    setBukaAlasan('');
    // Bawaannya tujuh hari dari sekarang, dalam WIB — angka yang sama dengan
    // masa berlaku link baru. Terisi lebih dulu supaya HRD tinggal menggesernya,
    // bukan mengetik tanggal dari nol setiap kali.
    setBukaTanggal(tanggalWibPlus(7));

    if (!it.testSessionId) {
      setBukaError('Lamaran ini belum punya sesi tes.');
      return;
    }
    const res = await fetch(`/api/hrd/sessions/${it.testSessionId}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBukaError(json.message ?? 'Gagal membaca sesinya.');
      return;
    }
    setBukaKeadaan(json as KeadaanBuka);
  }

  async function kirimBukaKembali() {
    if (!bukaLamaran?.testSessionId) return;
    setBusy(`buka-${bukaLamaran.id}`);
    setBukaError(null);

    const res = await fetch(`/api/hrd/sessions/${bukaLamaran.testSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'REOPEN', tanggal: bukaTanggal, alasan: bukaAlasan }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);

    if (!res.ok) {
      setBukaError(json.message ?? 'Gagal membuka kembali sesinya.');
      return;
    }

    const terbuka = Array.isArray(json.akanTerbuka) ? (json.akanTerbuka as string[]) : [];
    const tertutup = Array.isArray(json.tetapTertutup) ? (json.tetapTertutup as string[]) : [];
    setBukaFor(null);
    setNotice(
      `Sesi ${bukaLamaran.applicantName ?? bukaLamaran.applicantEmail} dibuka kembali sampai ` +
        `${waktuTampil(json.expiresAt as string)}. Link yang sudah dipegang kandidat berlaku lagi — ` +
        'tidak ada surat baru yang dikirim, jadi kabari sendiri kalau perlu. ' +
        `Yang bisa dikerjakan: ${terbuka.join(', ')}.` +
        (tertutup.length > 0 ? ` Tetap tertutup: ${tertutup.join(', ')}.` : ''),
    );
    router.refresh();
  }

  // --- Jendela "Kirim link tes" ---
  //
  // Satu jendela untuk satu orang MAUPUN untuk banyak orang sekaligus: yang
  // ditanyakan sama persis, dan dua jendela yang menanyakan hal yang sama pasti
  // berselisih isinya suatu hari.
  const [kirimTesFor, setKirimTesFor] = useState<string[] | null>(null);
  const [formMassalFor, setFormMassalFor] = useState<string[] | null>(null);
  const [formMassalHari, setFormMassalHari] = useState(7);
  const [kirimTesHari, setKirimTesHari] = useState(7);

  const kirimTesOrang = kirimTesFor
    ? items.filter((i) => kirimTesFor.includes(i.id))
    : [];

  /**
   * Dikelompokkan menurut lowongan, beserta tesnya.
   *
   * Inilah yang harus terbaca sebelum tombolnya ditekan. Konsekuensi memakai
   * paket lowongan diterima terang-terangan: **kalau paketnya salah, seluruh
   * kandidat lowongan itu menerima tes yang salah**, dan tidak ada layar lain
   * yang menanyakan ulang. Jadi layar ini yang menyebutkannya.
   */
  const kirimTesKelompok = (() => {
    const per = new Map<string, { judul: string; tes: string[]; orang: string[]; sebab: string | null }>();
    for (const o of kirimTesOrang) {
      const low = o.positionId ? (lowongan.find((l) => l.id === o.positionId) ?? null) : null;
      const nama = o.applicantName ?? o.applicantEmail;

      // Yang tidak bisa dikirim dikelompokkan menurut SEBABNYA, bukan disembunyikan.
      const sebab = !low
        ? 'belum terhubung ke lowongan mana pun'
        : low.tes.length === 0
          ? 'paket tes lowongannya masih kosong'
          : null;

      const kunci = low ? low.id : '(tanpa lowongan)';
      const baris = per.get(kunci) ?? {
        judul: low?.name ?? 'Tanpa lowongan',
        tes: low?.tes ?? [],
        orang: [],
        sebab,
      };
      baris.orang.push(nama);
      per.set(kunci, baris);
    }
    return [...per.values()].sort((a, b) => a.judul.localeCompare(b.judul, 'id-ID'));
  })();

  const kirimTesBisa = kirimTesOrang.filter((o) => {
    const low = o.positionId ? lowongan.find((l) => l.id === o.positionId) : null;
    return Boolean(low && low.tes.length > 0);
  });
  const lolosDipilih = lowongan.find((l) => l.id === lolosPosisi) ?? null;

  // Lowongan yang belum dirinci HRD tetap bisa dipilih, di bawah satu nama
  // yang mengatakannya apa adanya. Menyembunyikannya berarti sebagian besar
  // daftar lama hilang dari layar tanpa ada yang menyebutkan ke mana.
  const daftarJenjang = [...new Set(lowongan.map((l) => l.jabatan ?? TANPA_JENJANG))].sort(
    (a, b) => a.localeCompare(b, 'id-ID'),
  );

  // Jenjang mengikuti lowongan yang sedang terpilih, bukan disimpan sendiri:
  // dua keadaan untuk satu hal pasti berselisih suatu hari, dan yang terlihat
  // adalah kotak jenjang yang tidak cocok dengan posisi di sebelahnya.
  const [lolosJenjangDipilih, setLolosJenjang] = useState<string>('');
  const lolosJenjang = lolosDipilih ? (lolosDipilih.jabatan ?? TANPA_JENJANG) : lolosJenjangDipilih;

  const lowonganSejenjang = lowongan.filter(
    (l) => (l.jabatan ?? TANPA_JENJANG) === lolosJenjang,
  );

  /**
   * Mencocokkan ketikan bebas ke satu lowongan, untuk memilihkan lebih dulu.
   *
   * Hanya menyamakan besar-kecil huruf dan spasi berlebih — persis seperti
   * `slugPosisi()` di server. Perbedaan yang lebih jauh ("Staff IT" versus "IT
   * Support") sengaja TIDAK disatukan mesin: hanya orang yang tahu keduanya
   * sama, dan tebakan yang salah di sini menetapkan naskah serta paket tes yang
   * keliru untuk orang itu.
   */
  function cocokLowongan(nama: string | null): LowonganPilihan | null {
    if (!nama) return null;
    const kunci = samakan(nama);
    if (!kunci) return null;
    return (
      lowongan.find((l) => samakan(l.name) === kunci) ??
      lowongan.find((l) => l.posisi !== null && samakan(l.posisi) === kunci) ??
      null
    );
  }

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


  /**
   * Kirim tautan form screening lewat EMAIL, massal.
   *
   * Massalnya lewat email, bukan WhatsApp, dan itu bukan kemalasan: aplikasi ini
   * tidak pernah mengirim WhatsApp sendiri — tombol kirim terakhirnya ditekan
   * manusia. "Massal" untuk WhatsApp cuma berarti membuka tiga puluh jendela
   * sekaligus, dan itu cara paling mudah mengirim tautan ke orang yang salah.
   *
   * **Naskah & form dibaca dari lowongan masing-masing.** Satu tindakan boleh
   * mengirim dua belas tautan yang isinya berbeda-beda; yang tidak boleh adalah
   * satu naskah dipilih di layar lalu dikenakan ke dua belas orang yang
   * lowongannya berbeda.
   *
   * Satu permintaan per kandidat, berurutan — dua belas surat lewat SMTP dalam
   * satu permintaan melewati batas umur function di Vercel, dan yang terpotong
   * di tengah meninggalkan sebagian orang bertautan tanpa catatan dan sebagian
   * bercatatan tanpa tautan.
   */
  async function kirimFormMassal(ids: string[], hari: number) {
    setError(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });

    const gagal: string[] = [];
    let terkirim = 0;
    let terbitTanpaEmail = 0;

    for (const [i, id] of ids.entries()) {
      const orang = items.find((it) => it.id === id);
      const nama = orang?.applicantName ?? orang?.applicantEmail ?? id;

      const res = await fetch('/api/hrd/screening/tautan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId: id, validForDays: hari, kirimEmail: true }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        gagal.push(`${nama}: ${json.message ?? 'gagal'}`);
      } else {
        const json = await res.json();
        // Tautannya terbit walau suratnya gagal — dan bedanya harus terbaca.
        // "12 terkirim" yang sebenarnya 9 membuat tiga orang menunggu kabar
        // yang tidak pernah dikirim.
        if (json.email?.terkirim) terkirim += 1;
        else {
          terbitTanpaEmail += 1;
          gagal.push(`${nama}: tautan terbit, suratnya gagal — ${json.email?.alasan ?? 'sebab tidak diketahui'}`);
        }
      }
      setMassalBusy({ selesai: i + 1, total: ids.length });
    }

    setMassalBusy(null);
    setPilih([]);
    router.refresh();

    if (gagal.length > 0) setError(`${gagal.length} perlu diperiksa — ${gagal.join(' · ')}`);
    if (terkirim > 0) {
      setNotice(
        `${terkirim} tautan form screening dikirim lewat email.` +
          (terbitTanpaEmail > 0
            ? ` ${terbitTanpaEmail} tautan terbit tapi suratnya gagal — ada di "Surat belum terkirim".`
            : ''),
      );
    }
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

      {/**
       * Bilah tab BERGARIS BAWAH, sama dengan halaman Dokumen & Form
       * (29 Agustus 2026). Sebelumnya tombol berlatar penuh di dalam kotak
       * putih — bentuk itu memakan tinggi dua kali lipat dan membungkus jadi
       * beberapa baris, persis masalah yang sudah dijawab `BilahTab`.
       *
       * Titik hijau + angka amber dihitung PER BARIS, bukan per tab: sejak tab
       * digabung, satu tab memuat orang yang sedang mengerjakan tesnya dan orang
       * yang hasilnya menunggu dibaca. Angka amber itulah yang membedakannya.
       */}
      <div className="flex items-end justify-between gap-3 border-b border-slate-200">
        <div className="min-w-0 flex-1">
          <BilahTab<TabLamaran>
            label="Tahap rekrutmen"
            aktif={tab}
            onPilih={(k) => {
              setTab(k);
              // Centangan dikosongkan tiap ganti tab: tindakan massal yang
              // masih membawa pilihan dari tab lain akan mengenai orang yang
              // tidak sedang dilihat siapa pun.
              setPilih([]);
              setMassalTolak(false);
            }}
            butir={TABS.filter((k) => !TERTUTUP.has(k) || bukaTertutup || tab === k).map((k) => ({
              kunci: k,
              teks: tabLamaranLabel[k].text,
              jumlah: jumlah(k),
              menunggu: perluTinjau(k) > 0,
              // Latar amber pada angkanya hanya kalau SEBAGIAN isinya menunggu
              // dikerjakan. Kalau seluruhnya menunggu, angka utuhnya sudah
              // mengatakan itu — dan menandai semuanya membuat penandanya
              // berhenti berarti apa-apa.
              perhatian: perluTinjau(k) > 0 && perluTinjau(k) !== jumlah(k),
            }))}
          />
        </div>

        {/* Satu tombol untuk keempat tab yang prosesnya sudah berhenti.
            Di luar `BilahTab` supaya ia tidak terbaca sebagai tab kesembilan. */}
        <button
          onClick={() => setBukaTertutup((v) => !v)}
          className="mb-2 shrink-0 rounded-lg px-3 py-1.5 text-xs text-slate-500 transition hover:bg-slate-100"
          title="Cadangan, Mengundurkan diri, Tidak lolos"
        >
          {bukaTertutup ? 'Sembunyikan yang tertutup' : 'Sudah tertutup'}
          <span className="ml-1.5 tabular-nums text-slate-400">
            {TAB_TERTUTUP.reduce((n, k) => n + jumlah(k), 0)}
          </span>
        </button>
      </div>

      {/* Satu kalimat tentang tab yang sedang dibuka. Dengan lima belas tab,
          judul dua kata saja tidak cukup — "Form masuk" dan "Form offering"
          berjajar di bilah yang sama dan bedanya tidak terbaca dari namanya. */}
      <p className="px-1 text-xs text-slate-500">{tabLamaranLabel[tab].keterangan}</p>

      {/* Batas pemuatan diumumkan, tidak didiamkan. Angka tab dihitung dari yang
          termuat; kalau ada yang belum termuat, angka itu bukan jumlah
          sebenarnya — dan pembaca berhak tahu sebelum memakainya.

          DUA KEADAAN, dan bedanya besar. Yang biasa: email lama yang belum
          disentuh siapa pun tidak ikut termuat — tidak apa-apa, tidak ada yang
          menunggu di sana. Yang genting: jaring pengaman corong sampai kena,
          yang berarti orang yang SEDANG menunggu tindakan bisa hilang dari
          layar. Menyatukan keduanya dalam satu kalimat membuat yang genting
          terbaca seperti yang biasa. */}
      {prosesTerpotong ? (
        <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          <strong>Ada lamaran yang sudah diproses tapi belum termuat.</strong> Angka pada tab
          kurang dari yang sebenarnya, dan bisa saja ada orang yang sedang menunggu tindakan tidak
          muncul di sini. Ini batas yang dipasang untuk menjaga halaman tetap ringan — sebutkan ke
          pengembang supaya dinaikkan.
        </p>
      ) : (
        totalLamaran > items.length && (
          <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600 shadow-sm">
            Menampilkan <strong>{items.length}</strong> dari <strong>{totalLamaran}</strong> lamaran
            yang tercatat. Yang belum termuat adalah <strong>email lama</strong> yang belum
            disentuh atau yang <strong>digugurkan di screening CV</strong> tanpa pernah dikirimi
            apa pun — semua yang sudah masuk corong ikut termuat, berapa pun umurnya.
          </p>
        )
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
                {MASSAL_TAB[tab].includes('KIRIM_FORM') && (
                  <button
                    onClick={() => setFormMassalFor(terpilih.map((i) => i.id))}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Kirim form screening lewat email…
                  </button>
                )}

                {MASSAL_TAB[tab].includes('KIRIM_TES') && (
                  <button
                    onClick={() => setKirimTesFor(terpilih.map((i) => i.id))}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Kirim link tes…
                  </button>
                )}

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
                        (n) => `${n} lamaran ditandai Pertimbangkan.`,
                      )
                    }
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-50"
                  >
                    Pertimbangkan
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

      {/**
       * Daftar lamaran berbentuk TABEL (29 Agustus 2026).
       *
       * Sebelumnya tiap lamaran satu kartu setinggi ±140px: nama beserta
       * lencananya di baris pertama, lalu delapan keterangan berlabel yang
       * mengalir memanjang, lalu tombolnya. Bentuk itu terbaca enak untuk SATU
       * orang — dan screening justru berarti membandingkan banyak orang
       * berturut-turut. Pada kartu, tiap keterangan berhenti di tempat yang
       * berbeda-beda tergantung panjang nama dan posisinya, jadi mata harus
       * mencari kolomnya lagi di tiap baris.
       *
       * Yang TIDAK muat jadi kolom tidak dibuang, melainkan pindah ke baris
       * rincian di bawah tiap baris: subjek email, siapa yang menarik, isi
       * emailnya, dan tautan ke sumbernya.
       *
       * Bergulir mendatar di layar sempit (`overflow-x-auto`) — bukan
       * membungkus. Kolom yang membungkus ke baris berikutnya berhenti jadi
       * kolom, dan tabel yang setengah membungkus lebih sulit dibaca daripada
       * kartu yang tidak pernah berpura-pura jadi tabel.
       *
       * **Tabelnya TETAP tergambar walau tabnya kosong** (29 Agustus 2026).
       * Sebelumnya seluruh tabel diganti satu kalimat di tengah kotak putih,
       * dan akibatnya tiap berpindah ke tab yang kosong, kepala kolomnya ikut
       * hilang — lalu muncul lagi di tab berikutnya. Bilah tab yang isinya
       * berganti-ganti bentuk membuat orang ragu apakah ia sedang melihat
       * layar yang sama.
       */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* `table-fixed` + colgroup: lebar kolom ditentukan DI SINI, bukan oleh
          isinya. Tanpa itu, tiap tab menghitung lebarnya sendiri dari isi yang
          kebetulan ada — nama panjang di satu tab menggeser seluruh kolom, dan
          berpindah tab terasa seperti berpindah tabel. */}
      <table className="w-full min-w-[68rem] table-fixed border-collapse text-sm">
        <colgroup>
          <col className="w-10" />
          <col className="w-[24%]" />
          <col className="w-[17%]" />
          <col className="w-[16%]" />
          <col className="w-[13%]" />
          <col className="w-[17%]" />
          <col className="w-[13%]" />
        </colgroup>
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wide text-slate-500">
            <th scope="col" className="py-2.5 pl-4">
              <span className="sr-only">Pilih</span>
            </th>
            <th scope="col" className="py-2.5 pr-3">Pelamar</th>
            <th scope="col" className="py-2.5 pr-3">Status</th>
            <th scope="col" className="py-2.5 pr-3">Posisi</th>
            <th scope="col" className="py-2.5 pr-3">Diterima</th>
            <th scope="col" className="py-2.5 pr-3">CV</th>
            <th scope="col" className="py-2.5 pr-4 text-right">Tindakan</th>
          </tr>
        </thead>
        <tbody>
      {/* Kosongnya tab yang menunggu HRD adalah KABAR BAIK, dan kalimatnya
          sebaiknya mengatakan begitu — bukan "tidak ada data", yang terbaca
          seperti sesuatu yang hilang. */}
      {tampil.length === 0 && (
        <tr>
          <td colSpan={KOLOM_TABEL} className="px-4 py-12 text-center text-sm text-slate-500">
            {items.length === 0
              ? 'Belum ada lamaran tercatat.'
              : tab === 'BELUM_SCREENING'
                ? 'Tidak ada lamaran yang menunggu discreening. Semua sudah diputuskan.'
                : `Belum ada lamaran di “${tabLamaranLabel[tab].text}”.`}
          </td>
        </tr>
      )}

      {tampil.map((it) => {
        const badge = statusLabel[it.status];
        const sedang = busy === it.id;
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

        /**
         * Apakah baris kedua di bawah lamaran ini perlu digambar sama sekali.
         *
         * Baris itu hanya wadah untuk panel yang terbuka dari menu Tindakan —
         * kotak alasan, naskah WhatsApp, tautan yang baru terbit — beserta
         * catatan yang sudah tersimpan. Sejak "Rincian lamaran" pindah jadi
         * jendela mengambang, isinya kosong pada hampir semua baris, dan sel
         * kosong yang tetap digambar tetap memakan tinggi `pb-3`-nya: tiga
         * ratus lamaran berarti separuh daftar tergeser keluar layar tanpa satu
         * pun keterangan tambahan yang didapat.
         */
        const adaPanel =
          tundaFor === it.id ||
          tolakFor === it.id ||
          waFor === it.id ||
          // Syaratnya disalin PERSIS dari kedua panelnya, termasuk `!link`.
          // Kalau disederhanakan jadi `openFor === it.id` saja, baris ini
          // tergambar kosong selama tautan milik lamaran LAIN sedang terbuka.
          (openFor === it.id && !link) ||
          link?.id === it.id ||
          Boolean(it.note);

        return (
          <Fragment key={it.id}>
            <tr className="border-t border-slate-100 align-top transition-colors hover:bg-slate-50/70">
              {/* Kolom centang selalu ada walau tabnya tidak punya tindakan
                  massal — kolom yang muncul-hilang membuat lebar seluruh tabel
                  bergeser tiap ganti tab, dan mata kehilangan tempat membaca. */}
              <td className="py-3 pl-4 align-top">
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
                    className="mt-0.5 h-4 w-4 accent-brand-600"
                  />
                )}
              </td>

              {/* PELAMAR — nama, alamat, nomor. Ketiganya satu kolom karena
                  ketiganya menjawab satu pertanyaan: ini siapa. */}
              <td className="py-3 pr-3 align-top">
                <div className="flex gap-2.5">
                  <Inisial nama={it.applicantName} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {it.applicantName ?? it.applicantEmail}
                    </p>
                    <p className="truncate text-xs text-slate-500">{it.applicantEmail}</p>
                    {it.phone && <p className="truncate text-xs text-slate-400">{it.phone}</p>}
                  </div>
                </div>
              </td>

              {/* KEADAAN — seluruh penanda dikumpulkan di satu kolom. Sebelum
                  jadi tabel, lencana-lencana ini berbaris di samping nama dan
                  mendorong panjang barisnya berbeda-beda tiap orang. */}
              <td className="py-3 pr-3 align-top">
                <div className="flex flex-wrap items-center gap-1.5">
                  {/**
                   * SATU lencana status per baris (29 Agustus 2026).
                   *
                   * Sebelumnya dua: keadaan baris ("Perlu ditindaklanjuti") dan
                   * status lamaran ("Belum screening"). Keduanya menjawab
                   * pertanyaan yang sama dengan kata yang berbeda, dan yang
                   * membacanya berhenti untuk menebak bedanya apa — padahal
                   * tidak ada bedanya.
                   *
                   * Yang dipertahankan status lamarannya, karena itu yang
                   * menyebut DI MANA orangnya. Keadaan baris tetap dihitung dan
                   * tetap dipakai untuk dua hal yang tidak bisa dikatakan
                   * lencana: mengurutkan baris (yang selesai naik ke atas) dan
                   * angka amber di nama tab.
                   *
                   * **"Selesai" MENGGANTIKAN, bukan menemani** (29 Agustus
                   * 2026). Yang sudah mengerjakan tesnya tetap berstatus
                   * `LINKED` di database — status itu menjawab "sudah dibuatkan
                   * link", dan jawabannya tidak berubah setelah tesnya dikirim.
                   * Menampilkan keduanya berdampingan berarti satu baris
                   * berbunyi "Lolos — sudah dibuatkan link · Selesai", dan yang
                   * membacanya berhenti untuk menebak mana yang berlaku
                   * sekarang. Yang dicari HRD di tab Psikotes cuma satu:
                   * hasilnya sudah bisa dibaca atau belum.
                   */}
                  <Pil {...(it.keadaan === 'SIAP_DITINJAU' ? keadaanBarisLabel.SIAP_DITINJAU! : badge)} />
                  {/* Penanda diam hanya muncul di baris yang menunggu kandidat —
                      lihat catatan pada BATAS_DIAM_HARI. Hari ke-0 tidak
                      ditandai: yang baru dikirim tadi pagi bukan orang yang
                      menghilang. */}
                  {it.diamSejak && hariSejak(it.diamSejak) >= 1 && (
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
                  {/* Data diri kandidat yang berbeda dari lamarannya BUKAN
                      kesalahan — itu temuan yang perlu diperiksa orang, dan
                      karena itu tetap tampil di baris, bukan disembunyikan di
                      dalam rincian. */}
                  {beda.length > 0 && (
                    <Pil
                      text={`${beda.join(' & ')} berbeda`}
                      cls="bg-amber-100 text-amber-800"
                    />
                  )}
                </div>
              </td>

              <td className="truncate py-3 pr-3 align-top text-slate-700">
                {it.positionApplied ? (
                  it.positionApplied
                ) : usulan ? (
                  usulan
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </td>

              <td className="py-3 pr-3 align-top text-xs text-slate-500">
                {new Date(it.receivedAt).toLocaleString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}

                {/**
                 * SATU tombol menggantikan dua panah, dan letaknya DI DALAM sel
                 * tanggal (29 Agustus 2026).
                 *
                 * Sebelumnya ada dua `<details>` bertumpuk di baris tersendiri
                 * di bawah tiap lamaran: "Rincian lamaran" dan "Isi email".
                 * Keduanya menjawab satu pertanyaan yang sama — *lamaran ini
                 * isinya apa* — dan membukanya MENDORONG seluruh baris di
                 * bawahnya, memindahkan baris yang sedang dibaca orang.
                 *
                 * Ditaruh di bawah tanggal, bukan di baris sendiri, karena
                 * baris tersendiri menambah tinggi pada SETIAP lamaran hanya
                 * untuk satu tombol kecil — pada tiga ratus baris itu berarti
                 * separuh daftar tergeser keluar layar. Sel tanggal isinya cuma
                 * satu baris pendek dan ruang di bawahnya memang kosong.
                 */}
                <button
                  onClick={() => setRincianFor(it.id)}
                  className="mt-1.5 block rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-500 transition hover:border-brand-300 hover:text-brand-700"
                >
                  Rincian
                </button>
              </td>

              <td className="py-3 pr-3 align-top">
                {it.attachments.length === 0 ? (
                  <span className="text-xs text-slate-400">
                    {it.source === 'EMAIL' ? 'tidak ada lampiran' : 'buka di sumbernya'}
                  </span>
                ) : (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    {it.attachments.map((a) => (
                      <Lampiran key={a.id} lamaranId={it.id} berkas={a} />
                    ))}
                  </span>
                )}
              </td>

              <td className="py-3 pr-4 text-right align-top">
                {/**
                 * Seluruh tindakan dikumpulkan jadi SATU menu (29 Agustus 2026).
                 *
                 * Sebelumnya tombolnya berjajar di sel ini — sampai empat pada
                 * sebagian tab. Di dalam tabel, deretan tombol yang panjangnya
                 * berbeda-beda tiap baris membuat kolom terakhir berhenti di
                 * tempat yang berlainan, dan itu persis hal yang hendak
                 * dihilangkan waktu kartu diganti tabel.
                 *
                 * Tindakan UTAMA tab ini tetap yang paling atas di menu dan
                 * tetap berlatar penuh — "satu tab, satu tindakan utama" tidak
                 * berubah, yang berubah cuma tempat tombolnya berdiri.
                 */}
                <button
                  ref={menuFor?.id === it.id ? pemicuRef : null}
                  aria-haspopup="menu"
                  aria-expanded={menuFor?.id === it.id}
                  onClick={(e) => {
                    if (menuFor?.id === it.id) {
                      setMenuFor(null);
                      return;
                    }
                    // Letaknya dicatat dari tombolnya, dan menunya digambar
                    // `fixed` di luar tabel. Menu yang digambar di dalam sel
                    // akan TERPOTONG — pembungkus tabel ini bergulir mendatar,
                    // dan wadah yang bergulir memotong apa pun yang keluar dari
                    // batasnya, termasuk ke bawah.
                    const r = e.currentTarget.getBoundingClientRect();
                    setMenuFor({ id: it.id, x: r.right, y: r.bottom + 4 });
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                >
                  Tindakan ▾
                </button>
              </td>
            </tr>

            {/* BARIS PANEL — selebar tabel, dan hanya digambar kalau memang
                ada isinya.

                Panel yang digambar di dalam satu sel akan menyempit seukuran
                kolomnya, dan kotak alasan selebar empat sentimeter tidak bisa
                diisi siapa pun. Karena itu ia baris tersendiri, bukan menumpang
                sel Tindakan. */}
            {adaPanel && (
            <tr>
              <td colSpan={KOLOM_TABEL} className="px-4 pb-3">

            {tundaFor === it.id && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <label
                  className="mb-1 block text-sm font-medium text-amber-900"
                  htmlFor={`tunda-${it.id}`}
                >
                  Kenapa dipertimbangkan dulu?{' '}
                  <span className="font-normal text-amber-700">(boleh kosong)</span>
                </label>
                <input
                  id={`tunda-${it.id}`}
                  value={catatanTunda}
                  onChange={(e) => setCatatanTunda(e.target.value)}
                  placeholder="mis. menunggu pembanding, atau menunggu konfirmasi user"
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 sm:max-w-md"
                />
                <p className="mt-2 text-xs text-amber-800">
                  Pelamar <strong>tidak</strong> menerima surat apa pun. Lamarannya pindah ke tab{' '}
                  <strong>Cadangan</strong> dan tetap bisa dilanjutkan kapan pun, jadi tidak
                  hilang dari perhatian.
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
                      setNotice('Lamaran ditandai Pertimbangkan. Tidak ada surat yang dikirim.');
                    }}
                    disabled={sedang}
                    className="rounded-lg bg-amber-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
                  >
                    {sedang ? 'Menyimpan…' : 'Tandai pertimbangkan'}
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
                      // Jenis tautan ditentukan TAB tempat orangnya berada — bukan
                      // pilihan di layar. Di tab Tes teknis yang terbit ujian,
                      // di tab Interview & form yang terbit form kandidat.
                      body: JSON.stringify({
                        applicationId: it.id,
                        validForDays: waHari,
                        jenis: it.tab === 'TES_TEKNIS' ? 'UJIAN' : 'FORM',
                      }),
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
                        // Dari jawaban server, bukan tebakan layar: yang tahu
                        // naskah mana yang benar-benar ikut adalah yang
                        // membekukannya saat tautan diterbitkan.
                        adaNaskah: out.naskahJudul !== null,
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
              </td>
            </tr>
            )}
          </Fragment>
        );
      })}
        </tbody>
      </table>
      </div>

      {/**
       * MENU TINDAKAN — digambar di luar tabel, `position: fixed`.
       *
       * Bukan di dalam selnya: pembungkus tabel bergulir mendatar, dan wadah
       * yang bergulir memotong apa pun yang keluar dari batasnya. Menu yang
       * digambar di dalam sel akan terpotong begitu isinya lebih tinggi
       * daripada barisnya — dan yang terpotong justru tindakan paling bawah,
       * yang di sebagian tab adalah "Tidak lolos".
       *
       * Digambar SEKALI untuk baris yang sedang dipilih, bukan satu menu per
       * baris yang disembunyikan. Dengan tiga ratus lamaran, tiga ratus menu
       * tersembunyi berarti tiga ratus kali tombol yang tidak pernah dilihat
       * siapa pun ikut digambar.
       */}
      {menuFor && (() => {
        const it = tampil.find((i) => i.id === menuFor.id);
        if (!it) return null;
        return (
          <div
            role="menu"
            // Dipakai `tutup()` untuk mengenali penekanan DI DALAM menu.
            // JANGAN diganti `onMouseDown` + `stopPropagation`: penutupnya
            // dipasang di window pada fase capture, jadi ia selalu berjalan
            // lebih dulu daripada penangan React mana pun di sini — dan
            // akibatnya seluruh tombol menu berhenti bekerja.
            ref={menuRef}
            // Menu ditutup SESUDAH tombolnya bekerja — `onClick` di wadah
            // berjalan setelah `onClick` tombol di dalamnya. Tanpa ini, menu
            // tetap menggantung di atas panel yang baru saja dibukanya (kotak
            // alasan tunda, naskah WhatsApp), menutupi persis hal yang harus
            // diisi berikutnya.
            onClick={() => setMenuFor(null)}
            style={{
              position: 'fixed',
              top: menuFor.y,
              // Ditarik dari tepi KANAN tombolnya supaya menu tidak menjorok
              // keluar layar pada kolom terakhir.
              left: Math.max(8, menuFor.x - 224),
              width: 216,
              zIndex: 50,
            }}
            className="flex flex-col items-stretch gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg [&_a]:w-full [&_a]:text-left [&_button]:w-full [&_button]:text-left"
          >
            {isiMenuTindakan(it)}
          </div>
        );
      })()}

      {/**
       * Jendela "Rincian lamaran" — menggantikan dua panah `<details>` yang
       * dulu menempel di bawah tiap baris (29 Agustus 2026).
       *
       * Digambar SEKALI di sini untuk baris yang sedang dibuka, bukan satu
       * jendela per baris yang disembunyikan: dengan 300 lamaran, itu berarti
       * 300 salinan isi email yang tidak pernah dilihat siapa pun ikut
       * digambar.
       *
       * Isinya tidak memanggil server sama sekali — semuanya sudah ikut
       * termuat bersama daftarnya.
       */}
      {rincianLamaran && (
        <Modal
          tutup={() => setRincianFor(null)}
          label={`Rincian lamaran — ${rincianLamaran.applicantName ?? rincianLamaran.applicantEmail}`}
        >
          <div className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold text-slate-900">Rincian lamaran</h2>
                <p className="mt-0.5 truncate text-sm text-slate-600">
                  {rincianLamaran.applicantName ?? rincianLamaran.applicantEmail}
                </p>
              </div>
              {/* Tombol silang: Esc dan latar gelap memang sudah menutup, tapi
                  keduanya tidak terlihat — dan jendela yang jalan keluarnya
                  harus ditebak ditutup dengan menutup seluruh tab. */}
              <button
                onClick={() => setRincianFor(null)}
                aria-label="Tutup"
                className="shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <Baris label="Alamat email">{rincianLamaran.applicantEmail}</Baris>
              <Baris label="Nomor telepon">
                {rincianLamaran.phone ?? <span className="text-slate-400">tidak tercatat</span>}
              </Baris>

              {/* Hanya ada setelah link dibuat — sebelum itu konsepnya belum
                  berlaku, dan "—" pada semua lamaran yang belum discreening
                  cuma jadi derau. */}
              {rincianLamaran.testSessionId && (
                <Baris label="Data diri kandidat">
                  {rincianLamaran.kandidat ? (
                    rincianLamaran.kandidat.nama
                  ) : (
                    <span className="text-slate-400">belum diisi kandidat</span>
                  )}
                </Baris>
              )}

              {rincianLamaran.screening && (
                <Baris label="Screening WA">
                  <Pil
                    {...keadaanLabel[
                      keadaanScreening(
                        {
                          status: rincianLamaran.screening.status,
                          expiresAt: new Date(rincianLamaran.screening.expiresAt),
                          firstAccessAt: rincianLamaran.screening.firstAccessAt
                            ? new Date(rincianLamaran.screening.firstAccessAt)
                            : null,
                        },
                        new Date(),
                      )
                    ]}
                  />
                </Baris>
              )}

              {/* Tiga keadaan yang berbeda artinya, jadi tidak boleh
                  diseragamkan jadi satu tanda hubung. */}
              <Baris label="Ditarik oleh">
                {rincianLamaran.importedBy ? (
                  rincianLamaran.importedBy
                ) : rincianLamaran.importedAt ? (
                  <span className="text-slate-500">otomatis (terjadwal)</span>
                ) : (
                  <span className="text-slate-400">tidak tercatat</span>
                )}
              </Baris>

              {/* Subjek ditulis UTUH di sini, tidak dipotong. Itu gunanya
                  pindah ke jendela: di dalam sel tabel ia terpotong seukuran
                  kolomnya, padahal dari subjek itulah posisi yang dilamar
                  dibaca kalau lowongannya belum dipetakan. */}
              <Baris label="Subjek" penuh>
                {rincianLamaran.subject ?? <span className="text-slate-400">—</span>}
              </Baris>
            </dl>

            {/* Skema sudah disaring saat disimpan; diperiksa lagi di sini
                supaya baris lama atau yang masuk lewat jalur lain tetap tidak
                bisa menanam alamat `javascript:` di halaman HRD. */}
            {rincianLamaran.sourceUrl && /^https?:\/\//i.test(rincianLamaran.sourceUrl) && (
              <a
                href={rincianLamaran.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-block text-xs font-medium text-brand-600 underline"
              >
                Buka di {sumberLabel[rincianLamaran.source].text} ↗
              </a>
            )}

            {rincianLamaran.bodyText ? (
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Isi email
                </p>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                  {rincianLamaran.bodyText}
                </pre>
              </div>
            ) : (
              // Dikatakan, bukan dihilangkan: baris yang hilang tidak bisa
              // membedakan "suratnya memang tanpa isi" dari "isinya belum
              // termuat".
              <p className="text-xs text-slate-400">Surat ini tidak punya isi yang tersimpan.</p>
            )}
          </div>
        </Modal>
      )}

      {/* Jendela "Tandai lolos CV".

          Digambar sekali di sini, bukan di dalam tiap baris: dengan 300 lamaran,
          menggambarnya per baris berarti 300 salinan dropdown yang isinya sama.

          Yang ditanyakan cuma satu hal — lowongan mana — tapi dari jawabannya
          naskah, form screening, dan paket tes orang itu ditentukan. Menanyakannya
          nanti saat link tes dibuat berarti kandidat sudah menerima form yang salah,
          dan tidak ada cara memperbaikinya selain menerbitkan tautan baru. */}
      {lolosLamaran && (
        <Modal
          tutup={() => setLolosFor(null)}
          label={`Tandai lolos CV — ${lolosLamaran.applicantName ?? lolosLamaran.applicantEmail}`}
        >
          <div className="space-y-4 p-5">
            <div>
              <h2 className="font-semibold text-slate-900">Tandai lolos CV</h2>
              <p className="mt-0.5 text-sm text-slate-600">
                {lolosLamaran.applicantName ?? lolosLamaran.applicantEmail}
              </p>
              {/* Ketikan aslinya tetap ditampilkan walau lowongannya sudah dipilih:
                  kalau pemetaannya keliru, inilah satu-satunya jejak yang bisa
                  ditelusuri. */}
              {(lolosLamaran.positionApplied ?? usulanPosisi(lolosLamaran.subject)) && (
                <p className="mt-1 text-xs text-slate-500">
                  melamar:{' '}
                  <span className="font-medium text-slate-700">
                    “{lolosLamaran.positionApplied ?? usulanPosisi(lolosLamaran.subject)}”
                  </span>
                  {!lolosLamaran.positionApplied && ' (dibaca dari subjek email)'}
                </p>
              )}
            </div>

            {lowongan.length === 0 ? (
              /* Tidak ada satu pun lowongan: tombolnya tetap jalan, tanpa lowongan.
                 Menutupnya berarti seluruh proses berhenti sampai daftar lowongan
                 disusun — dan yang bisa menyusunnya cuma HRD juga. */
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Belum ada lowongan yang tercatat. Lamaran ini tetap bisa ditandai lolos CV,
                tapi tautan form screening-nya belum bisa dikirim sampai lowongannya dibuat
                di halaman{' '}
                <Link href="/hrd/lowongan" className="font-medium underline">
                  Lowongan
                </Link>
                .
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Jenjang jabatan</span>
                  <select
                    value={lolosJenjang}
                    onChange={(e) => {
                      const jenjangBaru = e.target.value;
                      // Lowongan yang sedang dipilih ikut dilepas kalau jenjangnya
                      // berganti — kalau dibiarkan, kotak posisi menampilkan daftar
                      // baru sementara yang tersimpan masih yang lama.
                      const masih = lowongan.find(
                        (l) => l.id === lolosPosisi && (l.jabatan ?? TANPA_JENJANG) === jenjangBaru,
                      );
                      setLolosJenjang(jenjangBaru);
                      if (!masih) setLolosPosisi('');
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">— pilih —</option>
                    {daftarJenjang.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Posisi</span>
                  <select
                    value={lolosPosisi}
                    onChange={(e) => setLolosPosisi(e.target.value)}
                    disabled={!lolosJenjang}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="">— pilih —</option>
                    {lowonganSejenjang.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.posisi?.trim() || l.name}
                        {l.isActive ? '' : ' (ditutup)'}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {/*
              Nomor WhatsApp — ditanyakan bersama lowongannya (27 Agu 2026).

              Sumbernya sama: CV yang baru saja dibaca. Nomor pada lamaran email
              sering tidak terbaca sama sekali, dan sebelum ini satu-satunya
              jalan adalah menyalinnya tangan ke WhatsApp — cara paling mudah
              mengirim tautan ke orang yang salah.

              BOLEH KOSONG, dan bentuk yang meragukan TIDAK menghalangi
              penyimpanan: yang menilai bentuknya `bacaNomor()` saat tombol
              WhatsApp hendak dipakai. Nomor aneh yang tersimpan masih bisa
              dibaca dan diperbaiki orang; nomor yang ditolak kotak isian hilang
              begitu saja.
            */}
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">
                Nomor WhatsApp <span className="font-normal text-slate-400">— boleh kosong</span>
              </span>
              <input
                value={lolosTelepon}
                onChange={(e) => setLolosTelepon(e.target.value)}
                placeholder="08xxxxxxxxxx"
                maxLength={60}
                inputMode="tel"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-brand-600"
              />
              <PetunjukNomor
                diketik={lolosTelepon}
                tercatat={lolosLamaran.phone}
              />
            </label>

            {/* Akibat pilihannya, terbaca SEBELUM tombolnya ditekan. */}
            {lolosDipilih && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="font-medium text-slate-700">Yang akan diterima orang ini</p>

                <dl className="mt-2 space-y-1.5 text-slate-600">
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-xs uppercase tracking-wide text-slate-400">Naskah</dt>
                    <dd>
                      {lolosDipilih.naskah ?? (
                        /* Tanpa naskah SAH sejak 28 Agustus 2026 — abu, bukan
                           amber. Warna peringatan pada keadaan yang disengaja
                           membuat orang berhenti memercayai warnanya. */
                        <span className="text-slate-500">tidak dipakai lowongan ini</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-xs uppercase tracking-wide text-slate-400">Form</dt>
                    <dd>
                      {lolosDipilih.forms.length > 0 ? (
                        lolosDipilih.forms.join(' · ')
                      ) : (
                        /* Paket form yang kosong SAH — empat isian baku selalu ikut. */
                        <span className="text-slate-500">
                          tidak ada tambahan (empat isian baku tetap ikut)
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-xs uppercase tracking-wide text-slate-400">Tes</dt>
                    <dd>
                      {lolosDipilih.tes.length > 0 ? (
                        lolosDipilih.tes.join(' · ')
                      ) : (
                        <span className="text-amber-700">paket tesnya belum diisi</span>
                      )}
                    </dd>
                  </div>
                </dl>

                {/* Yang dilewati TIDAK menghalangi, tapi disebutkan namanya —
                    "satu form dilewati" tanpa nama tidak bisa ditindaklanjuti. */}
                {lolosDipilih.dilewati.length > 0 && (
                  <p className="mt-2 text-xs text-slate-500">
                    Dilewati karena belum terbit: {lolosDipilih.dilewati.join(' · ')}
                  </p>
                )}
                {lolosDipilih.tesMati.length > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    Ada di paket tapi sedang dimatikan: {lolosDipilih.tesMati.join(' · ')}
                  </p>
                )}
              </div>
            )}

            {/* Halangan ditampilkan, tapi TIDAK menutup tombolnya: menandai lolos CV
                bukan mengirim apa pun, dan menahannya di sini cuma memindahkan
                pekerjaan HRD ke tempat yang tidak menerangkan sebabnya. Yang benar-
                benar tertahan adalah pengiriman tautannya nanti. */}
            {lolosDipilih && lolosDipilih.halangan.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-medium">Tautan form belum bisa dikirim ke lowongan ini:</p>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {lolosDipilih.halangan.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <p className="mt-2">
                  Menandai lolos CV tetap boleh — orangnya menunggu di tab “Lolos CV” sampai
                  ini dibereskan.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setLolosFor(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  const id = lolosLamaran.id;
                  const out = await act(id, {
                    action: 'LOLOS_CV',
                    // null = lepaskan lowongannya. Dibedakan dari tidak mengirim
                    // kolomnya sama sekali, yang berarti "jangan disentuh".
                    positionId: lolosPosisi || null,
                    telepon: lolosTelepon.trim() || null,
                  });
                  if (out) {
                    setLolosFor(null);
                    setNotice(
                      lolosDipilih
                        ? `Ditandai lolos CV sebagai “${lolosDipilih.name}”. Belum ada yang dikirim.`
                        : 'Ditandai lolos CV. Belum ada yang dikirim.',
                    );
                  }
                }}
                disabled={busy === lolosLamaran.id}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                {busy === lolosLamaran.id ? 'Menyimpan…' : 'Simpan'}
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Tidak ada surat yang dikirim dari sini. Kandidat tetap boleh memilih jenjang &
              posisi yang berbeda saat mengisi form screening, dan perbedaannya ditandai
              di layar — bukan dianggap kesalahan.
            </p>
          </div>
        </Modal>
      )}

      {/* Jendela "Kirim link tes". Tesnya TIDAK ditanyakan — dibaca dari paket
          lowongan masing-masing orang. Yang ditanyakan tinggal masa berlakunya. */}
      {kirimTesFor && (
        <Modal tutup={() => setKirimTesFor(null)} label="Kirim link tes">
          <div className="space-y-4 p-5">
            <h2 className="font-semibold text-slate-900">
              Kirim link tes ke {kirimTesOrang.length} kandidat?
            </h2>

            <div className="space-y-2">
              {kirimTesKelompok.map((k) => (
                <div
                  key={k.judul}
                  className={`rounded-xl border p-3 text-sm ${
                    k.sebab
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <p className="font-medium">
                    {k.judul} <span className="font-normal">({k.orang.length} orang)</span>
                  </p>
                  <p className="mt-0.5">
                    {k.sebab ? `Tidak bisa dikirim — ${k.sebab}.` : k.tes.join(' · ')}
                  </p>
                  {/* Nama disebutkan, tidak cuma jumlahnya: "3 tidak bisa dikirim"
                      tanpa nama berarti HRD menebak siapa yang perlu dibereskan. */}
                  {k.sebab && <p className="mt-1 text-xs">{k.orang.join(' · ')}</p>}
                </div>
              ))}
            </div>

            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Link berlaku berapa hari</span>
              <input
                type="number"
                min={1}
                max={90}
                value={kirimTesHari}
                onChange={(e) => setKirimTesHari(Number(e.target.value))}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <p className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600">
              Link dikirim lewat <strong>email</strong>, tidak pernah lewat WhatsApp — link tes
              itu semacam kunci, dan alamat emailnya sudah terverifikasi sejak melamar. Surat
              yang gagal masuk ke{' '}
              <Link href="/hrd/surat" className="font-medium text-brand-700 underline">
                Surat belum terkirim
              </Link>{' '}
              dan bisa dikirim ulang dari sana.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setKirimTesFor(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                disabled={kirimTesBisa.length === 0 || massalBusy !== null}
                onClick={() => {
                  const ids = kirimTesBisa.map((o) => o.id);
                  setKirimTesFor(null);
                  massal(
                    ids,
                    { action: 'BUAT_LINK', validForDays: kirimTesHari },
                    (jml) => `${jml} link tes dibuat dan undangannya dikirim.`,
                  );
                }}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                Kirim ke {kirimTesBisa.length} kandidat
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Jendela tinjauan jawaban screening.

          Menggantikan halaman `/hrd/screening/jawaban` yang dihapus: halaman itu
          menampilkan daftar yang sama dengan yang sudah ada di tab "Form masuk",
          dan dua daftar yang menjawab pertanyaan yang sama pasti berselisih
          angkanya suatu hari. */}
      {tinjauFor && (
        // `tinggiTetap` hanya saat isinya sudah ada: kepala dan tombol keputusan
        // tidak boleh ikut bergulir, tapi jendela yang isinya baru satu kalimat
        // ("Membaca jawabannya…") akan jadi kotak setinggi layar yang kosong.
        <Modal
          tutup={() => setTinjauFor(null)}
          label="Jawaban screening"
          tinggiTetap={Boolean(tinjauBaris) && !tinjauError}
        >
          {tinjauError ? (
            <p className="m-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {tinjauError}
            </p>
          ) : tinjauBaris ? (
            <TinjauJawaban
              baris={tinjauBaris}
              tutup={() => setTinjauFor(null)}
              selesai={(kabar) => {
                setTinjauFor(null);
                setNotice(kabar);
                router.refresh();
              }}
            />
          ) : (
            <p className="m-5 text-sm text-slate-500">Membaca jawabannya…</p>
          )}
        </Modal>
      )}

      {/* ------------------------------------ Jendela "Tinjau hasil psikotes" */}
      {hasilFor && (
        <Modal
          tutup={() => setHasilFor(null)}
          label="Hasil psikotes"
          lebar
          tinggiTetap={Boolean(hasilSesi) && !hasilError}
        >
          {hasilError ? (
            <p className="m-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {hasilError}
            </p>
          ) : hasilSesi ? (
            <TinjauHasilTes
              hasil={hasilSesi}
              tutup={() => setHasilFor(null)}
              selesai={(kabar) => {
                setHasilFor(null);
                setNotice(kabar);
                router.refresh();
              }}
            />
          ) : (
            <p className="m-5 text-sm text-slate-500">Membaca hasil testnya…</p>
          )}
        </Modal>
      )}

      {/* --------------------------------- Jendela "Atur jadwal interview" */}
      {jadwalFor && (
        <Modal
          tutup={() => setJadwalFor(null)}
          label="Jadwal interview"
          tinggiTetap={Boolean(jadwalSesi) && !jadwalError}
        >
          {jadwalError ? (
            <p className="m-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {jadwalError}
            </p>
          ) : jadwalSesi ? (
            <JadwalInterview
              jadwal={jadwalSesi}
              tutup={() => setJadwalFor(null)}
              selesai={(kabar) => {
                setJadwalFor(null);
                setNotice(kabar);
                router.refresh();
              }}
            />
          ) : (
            <p className="m-5 text-sm text-slate-500">Membaca jadwalnya…</p>
          )}
        </Modal>
      )}

      {/* --------------------------------- Jendela "Buka kembali sesi tes" */}
      {bukaLamaran && (
        <Modal tutup={() => setBukaFor(null)} label="Buka kembali sesi tes">
          <div className="space-y-4 p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Buka kembali sesi — {bukaLamaran.applicantName ?? bukaLamaran.applicantEmail}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Link yang <strong>sudah dipegang kandidat</strong> berlaku lagi. Tidak ada link
                baru, dan tidak ada surat yang dikirim aplikasi — kabari sendiri lewat WhatsApp
                atau email.
              </p>
            </div>

            {bukaError && (
              <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {bukaError}
              </p>
            )}

            {!bukaKeadaan && !bukaError && (
              <p className="text-sm text-slate-500">Membaca keadaan sesinya…</p>
            )}

            {bukaKeadaan && (
              <>
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  {bukaKeadaan.kedaluwarsa ? (
                    <>
                      Kedaluwarsa <strong>{waktuTampil(bukaKeadaan.expiresAt)}</strong>.
                    </>
                  ) : (
                    <>
                      Masih berlaku sampai <strong>{waktuTampil(bukaKeadaan.expiresAt)}</strong> —
                      yang ini memajukan batasnya, bukan menghidupkan yang mati.
                    </>
                  )}
                </p>

                {!bukaKeadaan.bisa ? (
                  <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    {bukaKeadaan.pesan}
                  </p>
                ) : (
                  <>
                    <div className="space-y-1.5 text-sm">
                      <p className="text-slate-700">
                        Bisa dikerjakan lagi:{' '}
                        <strong>{bukaKeadaan.akanTerbuka.join(', ')}</strong>
                      </p>
                      {/* Yang TETAP tertutup disebutkan terang-terangan. Tanpa
                          ini HRD mengira seluruh tesnya terbuka lagi, lalu
                          menjanjikannya ke kandidat — dan yang menemukan
                          selisihnya adalah orang yang sedang dinilai. */}
                      {bukaKeadaan.tetapTertutup.length > 0 && (
                        <p className="rounded-xl border border-slate-200 bg-white p-3 text-slate-600">
                          <strong>Tetap tertutup:</strong>{' '}
                          {bukaKeadaan.tetapTertutup.join(', ')} — sudah dikerjakan atau waktunya
                          habis. Ini tidak bisa dilonggarkan: skor CFIT dan Kraepelin
                          dibandingkan antar kandidat, dan waktu tambahan mengubah angkanya tanpa
                          memunculkan apa pun. Kalau perlu diulang dari awal, buatkan{' '}
                          <strong>sesi baru</strong> — hasil lamanya tetap tersimpan.
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="buka-tanggal"
                        className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                      >
                        Berlaku sampai
                      </label>
                      <input
                        id="buka-tanggal"
                        type="date"
                        value={bukaTanggal}
                        onChange={(e) => setBukaTanggal(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        Berlaku sampai <strong>akhir hari itu</strong>, waktu Jakarta.
                      </p>
                      {bukaMasalahTanggal && (
                        <p className="mt-1 text-xs text-red-600">{bukaMasalahTanggal}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="buka-alasan"
                        className="text-[11px] font-bold uppercase tracking-wider text-slate-500"
                      >
                        Alasan <span className="text-red-600">wajib</span>
                      </label>
                      <textarea
                        id="buka-alasan"
                        rows={3}
                        value={bukaAlasan}
                        onChange={(e) => setBukaAlasan(e.target.value)}
                        placeholder="mis. Kandidat sakit, minta perpanjangan lewat WA"
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
                      />
                      {/* Kenapa wajib, dikatakan di layar dan bukan cuma di
                          kode: membuka kembali sesi berarti memberi satu orang
                          kesempatan yang tidak diberikan kepada yang lain. */}
                      <p className="mt-1 text-xs text-slate-500">
                        Tercatat beserta nama Anda. Pertanyaan “kenapa dia boleh” datang
                        berbulan-bulan kemudian, dan catatan ini satu-satunya yang menjawabnya.
                      </p>
                      {bukaMasalahAlasan && (
                        <p className="mt-1 text-xs text-red-600">{bukaMasalahAlasan}</p>
                      )}
                    </div>
                  </>
                )}
              </>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setBukaFor(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={kirimBukaKembali}
                disabled={
                  busy !== null ||
                  !bukaKeadaan?.bisa ||
                  bukaTanggal === '' ||
                  bukaAlasan.trim() === '' ||
                  bukaMasalahTanggal !== null ||
                  bukaMasalahAlasan !== null
                }
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                {busy?.startsWith('buka-') ? 'Membuka…' : 'Buka kembali'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Jendela "Kirim form screening lewat email", massal. */}
      {formMassalFor && (
        <Modal tutup={() => setFormMassalFor(null)} label="Kirim form screening lewat email">
          <div className="space-y-4 p-5">
            <h2 className="font-semibold text-slate-900">
              Kirim form screening ke {formMassalFor.length} kandidat?
            </h2>

            <p className="text-sm text-slate-600">
              Naskah &amp; form dibaca dari <strong>lowongan masing-masing</strong>, jadi isinya
              boleh berbeda antar orang. Lowongan yang tidak memakai naskah tetap terkirim, hanya
              tanpa halaman perjanjiannya. Yang gagal <strong>disebutkan namanya</strong> — bukan
              didiamkan.
            </p>

            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Tautan berlaku berapa hari</span>
              <input
                type="number"
                min={1}
                max={90}
                value={formMassalHari}
                onChange={(e) => setFormMassalHari(Number(e.target.value))}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              Tautan yang dikirim di sini <strong>sama</strong> dengan yang dibuka lewat tombol
              WhatsApp — bukan tautan kedua. Yang suratnya gagal masuk ke{' '}
              <Link href="/hrd/surat" className="font-medium text-brand-700 underline">
                Surat belum terkirim
              </Link>{' '}
              dan bisa dikirim ulang dari sana.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setFormMassalFor(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                disabled={massalBusy !== null}
                onClick={() => {
                  const ids = formMassalFor;
                  setFormMassalFor(null);
                  kirimFormMassal(ids, formMassalHari);
                }}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                Kirim lewat email
              </button>
            </div>
          </div>
        </Modal>
      )}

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
/**
 * Keterangan di bawah kotak nomor WhatsApp di jendela "Tandai lolos CV".
 *
 * Memakai `bacaNomor()` — pemeriksa yang SAMA dengan tombol WhatsApp. Kalau
 * jendela ini memakai aturannya sendiri, keduanya pasti menyimpang suatu hari,
 * dan penyimpangannya muncul sebagai "sudah saya isi kok tombolnya mati" dari
 * orang yang tidak punya cara mengetahui bedanya.
 *
 * Nada penolakannya sengaja **abu, bukan merah**: menyimpan nomor yang bentuknya
 * aneh tidak merusak apa pun, dan yang benar-benar tertahan adalah tombol
 * WhatsApp nanti — di tempat yang bisa menerangkan sebabnya. Peringatan merah di
 * sini akan terbaca seolah tombol Simpan tidak akan bekerja.
 */
function PetunjukNomor({ diketik, tercatat }: { diketik: string; tercatat: string | null }) {
  const bersih = diketik.trim();

  if (bersih === '') {
    return (
      <span className="mt-1 block text-xs text-slate-400">
        {tercatat
          ? 'Dikosongkan — nomor yang tercatat akan dihapus, dan tombol WhatsApp jadi tidak bisa dipakai.'
          : 'Tanpa nomor, tautannya tetap bisa diterbitkan lalu dikirim lewat email atau disalin sendiri.'}
      </span>
    );
  }

  const nomor = bacaNomor(bersih);
  return nomor.ok ? (
    <span className="mt-1 block text-xs text-brand-700">
      Terbaca sebagai <strong>{nomor.tampil}</strong> — inilah bentuk yang dipakai membuka
      WhatsApp.
    </span>
  ) : (
    <span className="mt-1 block text-xs text-slate-500">
      {nomor.alasan} Tetap boleh disimpan; yang tertahan cuma tombol WhatsApp-nya.
    </span>
  );
}

function PanelWa({
  it,
  hari,
  setHari,
  hasil,
  naskah,
  setNaskah,
  sedang,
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
  tutup: () => void;
  terbitkan: () => void;
  salin: (teks: string) => void;
}) {
  const nomor = bacaNomor(it.phone);

  return (
    <div className="mt-3 rounded-xl border border-brand-300 bg-brand-50/60 p-4">
      {/* Panel ini TIDAK lagi dihalangi ketiadaan naskah (28 Agustus 2026).
          Sebelumnya seluruh isinya diganti peringatan "belum ada naskah
          perjanjian yang terbit", jadi tautan screening tidak bisa dikirim sama
          sekali sampai ada naskah — padahal sebagian lowongan memang tidak
          memakai naskah, dan formnya tetap harus sampai ke orangnya. */}
      {!hasil ? (
        <>
          <p className="text-sm text-slate-700">
            Tautan ini membuka <strong>pertanyaan screening</strong> — beserta perjanjian awal,
            kalau lowongannya memakainya. Isinya diambil dari{' '}
            <strong>lowongan yang dilamar</strong> orang ini, jadi dua pelamar untuk lowongan
            berbeda menerima isi yang berbeda. Jawabannya ditinjau dulu sebelum link tes dikirim.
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
              // Petunjuknya menyebut jalur yang BENAR-BENAR ADA (27 Agu 2026).
              // Sebelumnya berbunyi "salin tautan lalu kirim lewat email", yang
              // sudah keliru sejak pengiriman lewat email masuk 22 Agustus:
              // menyuruh menyalin tangan berarti menyuruh mengerjakan sendiri
              // hal yang sudah bisa dikerjakan aplikasi — dan yang dikirim
              // tangan tidak tercatat di "Surat belum terkirim" kalau gagal.
              <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                Nomornya tidak bisa dipakai membuka WhatsApp ({nomor.alasan}).{' '}
                <strong>Bukan penghalang</strong> — tutup panel ini, centang kotak di baris
                orangnya, lalu pakai <strong>“Kirim form screening lewat email…”</strong> di
                bilah yang muncul. Tautannya dikirim aplikasi, dan kalau gagal ikut tercatat di
                “Surat belum terkirim”. Menyalinnya tangan tidak meninggalkan catatan apa pun.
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
 * Satu keterangan di jendela rincian: label kecil di atas, isi di bawahnya.
 *
 * Label tetap ditulis walau memakan tempat. Tanpa label, dua tanggal atau dua
 * nama yang berdampingan tidak bisa dibedakan artinya — pembaca harus menebak
 * mana "diterima" dan mana "ditinjau".
 *
 * Isinya **tidak dipotong** (`break-words`, bukan `truncate`), berbeda dari
 * bentuk lamanya yang menempel di bawah baris tabel. Di sana pemotongan memang
 * perlu supaya lebar kolom tidak berubah tiap baris; di dalam jendela tidak ada
 * yang bergeser, dan subjek email yang terpotong justru menghilangkan
 * satu-satunya tempat posisi yang dilamar bisa dibaca.
 */
function Baris({
  label,
  penuh = false,
  children,
}: {
  label: string;
  /** Melebar ke seluruh kisi — untuk isi panjang seperti subjek email. */
  penuh?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex min-w-0 flex-col ${penuh ? 'sm:col-span-2' : ''}`}>
      <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="break-words text-slate-700">{children}</dd>
    </div>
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

/**
 * Apa yang dijawab server untuk jendela "Buka kembali".
 *
 * Bentuknya mengikuti `HasilPeriksaBuka` di `sesi-buka.ts` — `bisa` yang
 * membedakan kedua cabangnya, sama seperti di sana.
 */
type KeadaanBuka = {
  nama: string | null;
  expiresAt: string;
  kedaluwarsa: boolean;
} & (
  | { bisa: true; akanTerbuka: string[]; tetapTertutup: string[] }
  | { bisa: false; pesan: string }
);

/**
 * Tanggal `YYYY-MM-DD` sekian hari dari sekarang, menurut WIB.
 *
 * WIB, bukan jam peramban: kotak isiannya diisi HRD di Indonesia, dan tanggal
 * yang muncul harus tanggal yang sama dengan yang dia lihat di kalendernya —
 * bukan tanggal server. Peramban HRD memang berjam WIB, tapi bergantung pada
 * itu berarti tanggalnya meleset satu hari begitu ada yang membukanya dari
 * zona lain.
 */
function tanggalWibPlus(hari: number): string {
  const t = Date.now() + hari * 24 * 60 * 60 * 1000 + 7 * 60 * 60 * 1000;
  return new Date(t).toISOString().slice(0, 10);
}

/** Pesan dari hasil pemeriksaan tanggal, atau null kalau tidak ada masalah. */
function ambilPesanTanggal(hasil: ReturnType<typeof periksaTanggalBuka>): string | null {
  return hasil.ok ? null : hasil.pesan;
}

/** Tanggal & jam yang dibaca HRD. Zona waktunya disebut — server berjam UTC. */
function waktuTampil(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}
