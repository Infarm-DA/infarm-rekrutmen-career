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
import InterviewLangsung from '../_ui/InterviewLangsung';
import PanelWaInterview from '../_ui/PanelWaInterview';
import KonfirmasiKirim, { type PenerimaSurat } from '../_ui/KonfirmasiKirim';
import KirimHasilMassal from '../_ui/KirimHasilMassal';
import { satuLowonganSaja } from '@/lib/hasil-user';
import type { BarisJawaban } from '@/lib/screening-tampil';
import { keadaanScreening, type KeadaanScreening } from '@/lib/screening';
import {
  TAB_TERTUTUP,
  type KeadaanBaris,
  type TabLamaran,
} from '@/lib/tahap';
import { periksaAlasanBuka, periksaTanggalBuka } from '@/lib/sesi-buka';
import { keadaanBarisLabel, tabLamaranLabel } from '@/lib/labels';
import { BilahTab } from '../_ui/Tab';
import { bacaNomor, naskahScreeningWa, naskahTesWa, tautanWa } from '@/lib/whatsapp';
import {
  naskahUndanganTesEmail,
  pasangTautan,
  PENANDA_LINK,
  PERIHAL_UNDANGAN_TES,
} from '@/lib/naskah-undangan';
import { POSISI_BELUM_DIPETAKAN, sebutanLowongan, sebutanPosisi } from '@/lib/lowongan';
import { SuntingLamaran } from './SuntingLamaran';
import { LABEL_SUMBER, sebutanSumber, type SumberLamaran } from '@/lib/sumber-lamaran';
import { sebutanTesHrd } from '@/lib/nama-tes';

export type LamaranItem = {
  id: string;
  source: SumberLamaran;
  /** Keterangan saluran kalau `source` = LAINNYA. */
  sourceLain: string | null;
  applicantEmail: string;
  applicantName: string | null;
  phone: string | null;
  positionApplied: string | null;
  subject: string | null;
  sourceUrl: string | null;
  receivedAt: string;
  bodyText: string | null;
  /**
   * Baris ini datang dari kotak masuk (dimuat per halaman), bukan dari corong.
   *
   * Dipakai membetulkan angka tab "Tidak lolos", yang diisi DUA sumber — lihat
   * `jumlah()`.
   */
  dariKotakMasuk: boolean;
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
  /** Paket tes sesinya sudah tidak cocok dengan lowongannya. */
  tesTidakCocok: boolean;
  /** Undangan tesnya pernah dikirim aplikasi (bukan lewat WhatsApp). */
  undanganPernahDikirim: boolean;
  /** Sesi tanpa tes: langsung dari Lolos CV ke interview (22 September 2026). */
  tanpaTes: boolean;
  /** Boleh "Tidak lolos" di tab Psikotes: formulir belum diisi, tes belum dimulai. */
  bolehTolakSebelumTes: boolean;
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
  screening: TautanBaris | null;
  /**
   * Tautan UJIAN terakhir, kalau ada (29 Agustus 2026).
   *
   * Dipisah dari `screening` — bukan satu bidang yang isinya bergantung tab —
   * karena satu orang bisa memegang keduanya sekaligus: form kandidat yang
   * dikirim bersama undangan interview, dan ujian tulis yang dikirim sebelum
   * itu. Satu bidang berarti salah satunya hilang dari layar, dan yang hilang
   * tidak memunculkan error.
   */
  ujian: TautanBaris | null;
};

/** Keadaan satu tautan screening/ujian, apa adanya dari database. */
type TautanBaris = {
  /** Dipakai membuka jendela tinjauan jawabannya, dan membukanya kembali. */
  id: string;
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
  expiresAt: string;
  firstAccessAt: string | null;
  agreedAt: string | null;
  declinedAt: string | null;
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
  | 'INTERVIEW_LANGSUNG'
  | 'WA_INTERVIEW'
  | 'BUKA_SESI'
  | 'BUKA_KEMBALI'
  | 'LIHAT_LINK'
  | 'KIRIM_ULANG'
  | 'SESUAIKAN_TES'
  | 'TUNDA'
  | 'TIDAK_LOLOS'
  | 'TOLAK_SEBELUM_TES'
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
  /**
   * "Jadwalkan interview" (22 September 2026, keputusan HRD): langsung ke
   * interview TANPA psikotes. Aplikasi sedang dipakai untuk pencatatan dulu,
   * supaya pemakaian paket gratis tidak melonjak. "Kirim link tes" tetap ada
   * untuk kandidat yang memang dites lewat aplikasi.
   */
  LOLOS_CV: ['INTERVIEW_LANGSUNG', 'KIRIM_TES', 'TIDAK_LOLOS', 'BUKA_LAGI'],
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
  /**
   * "Kirim hasil ke user" TIDAK ada di sini sebagai tindakan tersendiri
   * (4 September 2026, permintaan HRD). Ia pindah ke DALAM jendela "Tinjau
   * hasil", karena mengirim hasil adalah hal yang diputuskan sesudah
   * membacanya — bukan sebelum membuka apa pun.
   */
  /**
   * 'LIHAT_LINK' ada DI SINI SAJA, dan itu bukan kelalaian.
   *
   * Inilah satu-satunya tab tempat link tes masih jadi hal yang ditunggu:
   * orangnya sudah dikirimi tautan dan belum selesai mengerjakan. Di tab
   * sesudahnya tesnya sudah lewat, jadi menampilkan linknya cuma memunculkan
   * kunci yang tidak dibutuhkan siapa pun di layar yang bisa terpotret.
   */
  /**
   * 'TOLAK_SEBELUM_TES' (22 September 2026, keputusan HRD): kandidat yang gugur
   * karena hal di luar aplikasi SEBELUM menyentuh linknya. Tombolnya hanya
   * muncul kalau formulir data diri belum diisi dan belum ada tes yang dimulai
   * (`bolehTolakSebelumTes`); yang sudah mulai ditunggu sampai selesai, lalu
   * diputuskan lewat "Tinjau hasil".
   */
  PSIKOTES: ['TINJAU_HASIL', 'BUKA_KEMBALI', 'LIHAT_LINK', 'KIRIM_ULANG', 'SESUAIKAN_TES', 'TOLAK_SEBELUM_TES'],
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
  //
  // 'TINJAU_FORM' DIBUANG (29 Agustus 2026): ia membuka jawaban form kandidat,
  // dan form kandidat sekarang baru berangkat bersama undangan interview — jadi
  // di tab ini tautannya belum ada sama sekali. Yang menggantikannya
  // 'TINJAU_HASIL', yang memang memuat semuanya.
  TES_TEKNIS: ['KIRIM_UJIAN', 'TINJAU_HASIL', 'BUKA_SESI'],
  /**
   * Tab INTERVIEW punya SATU tombol pengiriman, bukan dua (29 Agustus 2026).
   *
   * 'KIRIM_FORM' dibuang dari sini: menerbitkan form kandidat sekarang bagian
   * dari "Atur jadwal & kirim", dan tautannya ikut di undangan yang sama.
   * Sebelumnya dua tindakan terpisah di menu ini, dan urutan antar keduanya
   * tidak dijaga apa pun — yang sering terjadi jadwalnya terkirim, formnya
   * lupa. Kandidat datang wawancara tanpa data dirinya pernah terisi, dan
   * tidak ada layar yang menyebutkan itu sebelum harinya.
   *
   * Membiarkan keduanya berdampingan justru lebih buruk daripada dulu:
   * menerbitkan form dari tombol terpisah SESUDAH undangannya terkirim akan
   * mematikan tautan yang barusan dikirim di dalam undangan itu.
   *
   * 'BUKA_SESI' tetap ikut sebagai tombol sekunder — di situlah jadwal yang
   * sudah berjalan disunting dan hasil interviewnya dicatat.
   */
  INTERVIEW: ['ATUR_JADWAL', 'WA_INTERVIEW', 'TINJAU_HASIL', 'BUKA_SESI'],
  HASIL_INTERVIEW: ['TINJAU_HASIL', 'BUKA_SESI'],
  OFFERING: ['TINJAU_HASIL', 'BUKA_SESI'],
  BERGABUNG: ['TINJAU_HASIL', 'BUKA_SESI'],
  MENGUNDURKAN_DIRI: ['TINJAU_HASIL', 'BUKA_SESI'],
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
  CADANGAN: ['LOLOS_CV', 'BUAT_LINK', 'TINJAU_HASIL', 'BUKA_SESI', 'TIDAK_LOLOS', 'BUKA_LAGI'],
  // 'BUKA_SESI' tetap ada walau tab ini sudah tertutup: yang gugur setelah tes
  // tidak punya tombol lain sama sekali, dan pertanyaan "kenapa orang ini
  // tidak dilanjutkan" justru paling sering datang setelah lamarannya ditutup.
  TIDAK_LOLOS: ['TINJAU_HASIL', 'BUKA_SESI', 'BUKA_LAGI'],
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
  readonly (
    | 'LOLOS_CV'
    | 'TUNDA'
    | 'TIDAK_LOLOS'
    | 'KIRIM_TES'
    | 'KIRIM_FORM'
    | 'KIRIM_UJIAN'
    | 'KIRIM_UNDANGAN'
    | 'KIRIM_HASIL'
    | 'PINDAH_INTERVIEW'
  )[]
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
  /**
   * "Pindahkan ke Interview" massal (23 September 2026, keputusan HRD):
   * memindahkan orangnya saja — TANPA tanggal dan TANPA surat. Jadwal interview
   * berbeda tiap orang, jadi satu tanggal yang dikenakan ke dua belas orang
   * berarti dua belas undangan untuk jam yang sama. Jadwalnya diisi satu per
   * satu di tab Interview, dan di situlah emailnya berangkat.
   */
  LOLOS_CV: ['PINDAH_INTERVIEW', 'KIRIM_TES', 'TIDAK_LOLOS'],
  /**
   * Psikotes TIDAK punya tindakan massal, dan itu keputusan.
   *
   * Yang dikerjakan di tab ini meninjau hasil — dan meninjau borongan bukan
   * meninjau. Kalau tombolnya ada, dua belas orang bisa diputuskan sekaligus
   * tanpa satu pun angkanya dibaca.
   *
   * **`KIRIM_HASIL` adalah pengecualian, dan bukan pelanggaran** (16 September
   * 2026, keputusan HRD). Yang dilarang di atas adalah **memutuskan nasib
   * orang** tanpa membaca hasilnya. Mengirim hasil ke user departemen bukan
   * keputusan atas nasib siapa pun — yang membacanya justru user, dan HRD di
   * situ meneruskan. Keputusan lolos/tidak lolos tetap tidak punya tombol
   * massal di sini.
   *
   * Ikutannya yang diterima terang-terangan: yang tercentang dikirim tanpa satu
   * pun angkanya dibuka, padahal `PanelKirimUser` sengaja ditaruh di dalam
   * jendela "Tinjau hasil" karena mengirim diputuskan sesudah membaca. Panel
   * itu **tetap ada** — di sanalah pengiriman yang menuntut pertimbangan
   * dikerjakan.
   */
  PSIKOTES: ['KIRIM_HASIL'],
  TES_TEKNIS: ['KIRIM_UJIAN'],
  /**
   * Undangan interview boleh dikirim massal — TAPI jadwalnya tidak.
   *
   * Jamnya berbeda-beda tiap orang, jadi menjadwalkan memang satu per satu.
   * Yang bisa diborong pengirimannya: HRD menjadwalkan semua orang dulu
   * (simpan tanpa kirim), lalu mengirimkan undangannya sekaligus dari sini.
   */
  INTERVIEW: ['KIRIM_UNDANGAN'],
  HASIL_INTERVIEW: [],
  OFFERING: [],
  BERGABUNG: [],
  MENGUNDURKAN_DIRI: [],
  // Gabungan tindakan massal tab Cadangan dan Tunda yang lama — "Tandai lolos
  // CV" ikut karena tab ini sekarang juga memuat yang ditunda di tahap CV.
  CADANGAN: ['LOLOS_CV', 'TIDAK_LOLOS'],
  TIDAK_LOLOS: [],
};

/**
 * Warna lencana per sumber. **Tulisannya** dari `LABEL_SUMBER`, bukan disalin
 * ke sini — dua daftar untuk satu hal pasti berselisih begitu ada saluran baru,
 * dan yang menyimpang muncul sebagai lencana bertulisan lama di satu layar saja.
 */
const warnaSumber: Record<SumberLamaran, string> = {
  EMAIL: 'bg-slate-100 text-slate-600',
  REFERENSI: 'bg-brand-100 text-brand-700',
  GLINTS: 'bg-indigo-100 text-indigo-700',
  JOBSTREET: 'bg-sky-100 text-sky-700',
  PINTARNYA: 'bg-amber-100 text-amber-800',
  LINKEDIN: 'bg-blue-100 text-blue-700',
  LAINNYA: 'bg-slate-100 text-slate-600',
  MANUAL: 'bg-slate-100 text-slate-500',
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
  jumlahTab,
  perluTinjauTab,
  tab,
  ukuranHalaman,
  halaman,
  urutKotak,
  posisiDipilih,
  sesiTanpaLamaran,
  dibukaTerakhir,
  urutDibuka,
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
   * Jumlah seluruh lamaran di database.
   *
   * Dipakai PEMERIKSAAN DIRI, bukan lagi untuk mengumumkan batas — batasnya
   * sudah tidak ada. Jumlah seluruh angka tab wajib sama dengan angka ini;
   * kalau meleset, ada lamaran yang tidak terhitung di tab mana pun.
   */
  totalLamaran: number;

  /**
   * Angka tiap tab, dan berapa di tiap tab yang menunggu HRD.
   *
   * KEDUANYA dari server, dan layar tidak menghitung apa pun sendiri lagi
   * (11 September 2026). Sejak barisnya diambil per halaman, yang ada di
   * browser cuma satu halaman satu tab — menghitung dari situ berarti seluruh
   * angka berhenti di 20, dan titik hijau padam untuk pekerjaan yang sebenarnya
   * masih menumpuk di halaman berikutnya.
   *
   * Dihitung  dari kolom ringkas SELURUH lamaran, lewat
   *  yang sama dengan yang menggambar tiap baris. Angkanya
   * tidak bisa lagi kurang karena ada batas yang kena — tidak ada lagi batas
   * yang bisa kena.
   */
  jumlahTab: Record<TabLamaran, number>;
  perluTinjauTab: Record<TabLamaran, number>;

  /**
   * Tab yang sedang dibuka — dari ALAMAT, bukan state browser.
   *
   * Pindahnya (11 September 2026) yang membuat pengambilan per halaman mungkin
   * sama sekali: selama tab cuma diketahui browser, server tidak punya cara tahu
   * baris mana yang perlu diambil, jadi ia terpaksa mengirim semuanya.
   *
   * Yang ditukar disebutkan ke HRD sebelum dikerjakan: berpindah tab jadi
   * berpindah halaman. Tabnya digambar sebagai TAUTAN supaya halaman tujuannya
   * disiapkan lebih dulu begitu tetikus mendekat.
   */
  tab: TabLamaran;
  /** Berapa baris per halaman, dari alamat. Jadi bawaan pemilih 20/50/100. */
  ukuranHalaman: 20 | 50 | 100;
  /** Halaman keberapa yang sedang dibuka, mulai dari 1. */
  halaman: number;
  /** Urutan baris kotak masuk yang sedang berlaku. */
  urutKotak: 'baru' | 'lama';
  /**
   * Saringan posisi yang sedang berlaku, dari alamat `?posisi=` — id lowongan,
   * `POSISI_BELUM_DIPETAKAN`, atau null (semua posisi). Sudah diperiksa server;
   * angka tab dan isi halaman yang diterima layar ini SUDAH tersaring.
   */
  posisiDipilih: string | null;
  /** Kapan akun ini terakhir membuka CV-nya (ISO), per id lamaran di halaman ini. */
  dibukaTerakhir: Record<string, string>;
  /** Urutan menurut CV dibuka yang sedang berlaku — hanya tab Lolos CV; null = bawaan. */
  urutDibuka: 'baru' | 'lama' | null;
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
  /**
   * Penegasan sebelum surat berangkat ke kandidat (8 September 2026, keputusan
   * HRD). SATU state untuk seluruh tombol di halaman ini, bukan satu per
   * tombol: yang ditulis ulang tiap tombol suatu hari ada satu yang tertinggal,
   * dan yang tertinggal itu mengirim surat tanpa bertanya.
   *
   * Isinya termasuk `jalankan` — tindakan yang ditunda sampai HRD menekan "Ya".
   */
  const [tanyaKirim, setTanyaKirim] = useState<{
    judul: string;
    jenisSurat: string;
    penerima: PenerimaSurat[];
    catatan?: React.ReactNode;
    labelLanjut?: string;
    jalankan: () => void;
  } | null>(null);

  /**
   * Satu lamaran jadi satu baris penerima di jendela penegasan.
   *
   * Alamat yang dipakai `applicantEmail` — yang sama dengan yang tampil di
   * tabel. Kalau namanya belum tercatat, alamatnya yang dipakai sebagai nama:
   * baris tanpa keterangan apa pun tidak bisa diperiksa siapa pun.
   */
  const penerimaDari = (it: LamaranItem): PenerimaSurat => ({
    nama: it.applicantName ?? it.applicantEmail,
    email: it.applicantEmail,
  });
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
      ? new Date(riwayat.tanggal).toLocaleDateString('id-ID', {
          dateStyle: 'medium',
          timeZone: 'Asia/Jakarta',
        })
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
  // `tab` sekarang PROP, dibaca server dari alamat halaman (?tab=…) — bukan
  // lagi state di sini. Lihat catatan pada propnya.
  //
  // Tautan dari corong di halaman Kandidat tetap bekerja seperti dulu: ia
  // memang sudah mengantar lewat `?tab=`, dan sekarang alamat itu yang jadi
  // satu-satunya sumbernya alih-alih cuma nilai pembuka.
  /** Baris yang tercentang untuk tindakan massal. Dikosongkan tiap ganti tab. */
  const [pilih, setPilih] = useState<string[]>([]);
  const [massalBusy, setMassalBusy] = useState<{ selesai: number; total: number } | null>(null);
  const [massalTolak, setMassalTolak] = useState(false);

  /**
   * Menahan orang meninggalkan halaman selagi tindakan massal berjalan
   * (22 September 2026, permintaan HRD).
   *
   * Pengulangannya hidup di halaman INI. Pindah tab, muat ulang, atau menutup
   * halaman menghentikannya di tengah: yang sudah dikerjakan tetap beres, sisanya
   * tidak tersentuh — tanpa satu pun kabar.
   *
   * Dua lapis, karena dua jalannya berbeda: `beforeunload` untuk muat ulang &
   * menutup halaman, dan penyadap klik untuk tautan di dalam aplikasi (bilah tab
   * dan menu adalah navigasi Next.js, yang tidak memicu `beforeunload`).
   * Tautan yang membuka tab baru — CV — dan unduhan lampiran DIBIARKAN: membuka
   * CV sambil menunggu memang boleh.
   */
  const massalJalan = massalBusy !== null;
  useEffect(() => {
    if (!massalJalan) return;
    const sebelumKeluar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const saatKlik = (e: MouseEvent) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a') : null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      if (a.getAttribute('href')?.includes('/lampiran/')) return;
      const lanjut = window.confirm(
        'Tindakan massal masih berjalan. Kalau halaman ini ditinggalkan sekarang, sisa kandidat ' +
          'yang belum diproses tidak ikut dikerjakan. Tetap tinggalkan?',
      );
      if (!lanjut) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', sebelumKeluar);
    document.addEventListener('click', saatKlik, true);
    return () => {
      window.removeEventListener('beforeunload', sebelumKeluar);
      document.removeEventListener('click', saatKlik, true);
    };
  }, [massalJalan]);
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
  /**
   * Berapa baris yang ditampilkan per tab (permintaan HRD, 11 September 2026).
   *
   * **Bawaannya 20**, dan itu bukan angka asal: tabel yang membuka dengan dua
   * ratus baris membuat halaman ini berat dibuka setiap pagi, sementara yang
   * dikerjakan orang hampir selalu beberapa baris teratas.
   *
   * Pilihannya ukuran SATU MUATAN, bukan batas keras — tombol "Tampilkan lebih
   * banyak" menambah satu muatan lagi. Tanpa itu, tab "Belum screening" yang
   * isinya 198 baris tidak akan pernah bisa dibaca sampai habis walau 100
   * dipilih, dan yang tertinggal tidak kelihatan dari mana pun. Itu persis
   * kekeliruan yang baru saja dibetulkan pada `BATAS_BARU`.
   */
  const [barisMaks, setBarisMaks] = useState<20 | 50 | 100>(ukuranHalaman);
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
  /** Jendela Rincian sedang menampilkan formulir suntingnya, bukan bacaannya. */
  const [sunting, setSunting] = useState(false);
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
  /**
   * Tindakan massal "Tandai lolos CV": id yang tercentang, dan lowongan yang
   * dipilih untuk mereka semua.
   *
   * Sebelum 10 September 2026 tombolnya langsung menjalankan `massal()` tanpa
   * menyebut lowongan sama sekali — dan itu yang terjadi sungguhan: dua puluh
   * tiga lamaran ditandai lolos CV sekaligus, semuanya tanpa posisi, lalu tiap
   * orangnya harus dibuka satu per satu untuk memetakannya. Dari lowongan itu
   * pula naskah, form screening, dan paket tes orang itu dibaca, jadi yang
   * kosong bukan sekadar kolom yang belum terisi: tautannya tidak bisa
   * dikirim sampai ada yang membetulkannya.
   */
  const [lolosMassalFor, setLolosMassalFor] = useState<string[] | null>(null);
  const [lolosMassalPosisi, setLolosMassalPosisi] = useState<string>('');
  const [catatanTunda, setCatatanTunda] = useState('');
  const [waFor, setWaFor] = useState<string | null>(null);
  const [waHari, setWaHari] = useState(7);
  /**
   * Lewat mana tautan ujian dikirim (29 Agustus 2026).
   *
   * Bawaannya WhatsApp — itulah perilaku panel ini sejak awal, dan pemanggil
   * lama tidak boleh berubah artinya karena pilihannya baru ditambahkan.
   */
  const [waLewat, setWaLewat] = useState<'EMAIL' | 'WA'>('WA');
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
    /** null = memang tidak diminta dikirim lewat email, bukan gagal. */
    email: HasilKirim | null;
  } | null>(null);
  // Naskahnya boleh disunting sebelum dikirim. Yang menekan kirim manusia, jadi
  // kalimatnya juga harus boleh disesuaikan manusia.
  const [waNaskah, setWaNaskah] = useState('');

  /**
   * Angka pada tab — SELURUHNYA dari hitungan server (11 September 2026).
   *
   * Sebelum ini angkanya diturunkan dari baris yang benar-benar DIMUAT halaman,
   * jadi halaman wajib memuat semua orang hanya supaya angkanya benar. Begitu
   * jumlahnya melewati batas pemuatan, yang tidak termuat hilang dari angka
   * **tanpa satu pun error** — 300 sudah kena dan menelan 49 lamaran; 1000 akan
   * kena; 5000 juga. Menaikkannya cuma menunda.
   *
   * Sekarang menghitung dan menampilkan dipisah: `src/lib/hitung-tab.ts`
   * membaca beberapa kolom kecil untuk SELURUH lamaran (tanpa batas, tidak
   * pernah keluar dari server), lalu menjalankan `tahapLamaran()` yang sama
   * dengan yang menggambar tiap baris. Yang dimuat utuh cuma yang digambar.
   *
   * Jadi angka di tab TIDAK LAGI BISA KURANG karena ada batas yang kena. Kalau
   * tabelnya belum menampilkan semuanya, itu keadaan yang berbeda dan ada
   * kotaknya sendiri — lihat `prosesTerpotong`.
   *
   * Dibuktikan sebelum yang lama dilepas: kedua cara dijalankan berdampingan
   * dan dibandingkan per tab di layar ini, dan pada data sungguhan (847 lamaran)
   * keduanya sepakat. Batasnya juga sengaja diturunkan jadi 10 untuk memastikan
   * kotak pembandingnya memang bisa bicara — di situ cara lama kehilangan 28
   * orang, cara baru tidak satu pun.
   */
  const jumlah = (k: TabLamaran) => jumlahTab[k];

  /**
   * PEMERIKSAAN DIRI: jumlah seluruh tab harus sama dengan jumlah lamaran.
   *
   * Ditambahkan 11 September 2026 atas kekhawatiran HRD — "jaga-jaga kalau tab
   * lain mengalami hal yang sama". Ini jawabannya, dan ia menjaga SELURUH tab
   * sekaligus, termasuk tab yang belum ada hari ini.
   *
   * Dasarnya satu hal yang sudah dikunci `npm run cek:tahap`: **setiap lamaran
   * jatuh ke TEPAT SATU tab.** Kalau itu benar, maka jumlah seluruh angka tab
   * pasti sama dengan jumlah lamaran yang tercatat. Kalau tidak sama, ada yang
   * tidak terhitung di mana pun — dan itulah bentuk kekeliruan yang selama ini
   * tidak pernah memunculkan error:
   *
   *   - batas pemuatan corong kena, barisnya tidak ikut dimuat
   *   - satu tab menghitung dari sumber yang tidak lengkap (persis yang terjadi
   *     pada "Tidak lolos", yang diisi kotak masuk DAN corong)
   *   - tab baru ditambahkan, dan angkanya lupa disambungkan
   *
   * Ketiganya muncul sebagai selisih di sini, tanpa perlu ada yang curiga lebih
   * dulu. Inilah yang tidak ada waktu batas 300 menyembunyikan 49 orang.
   */
  const jumlahSeluruhTab = TABS.reduce((n, k) => n + jumlah(k), 0);
  const selisihHitungan = totalLamaran - jumlahSeluruhTab;

  /**
   * Berapa orang di tab ini yang benar-benar menunggu HRD.
   *
   * Inilah yang menggantikan titik hijau tingkat tab. Pada tab gabungan,
   * angka utuhnya tidak lagi memberi tahu apa pun — "Psikotes 12" bisa berarti
   * dua belas orang masih mengerjakan (tidak ada kerjaan) atau dua belas hasil
   * menunggu dibaca (setengah hari kerja). Angka kedua ini yang membedakannya.
   */
  const perluTinjau = (k: TabLamaran) => perluTinjauTab[k];

  /**
   * Yang menuntut tindakan naik ke atas.
   *
   * Tanpa ini, penggabungan tab menyembunyikan pekerjaan: hasil yang sudah
   * masuk tenggelam di antara orang-orang yang tesnya masih berjalan, dan HRD
   * harus menggulir mencarinya. Urutan di dalam satu keadaan dibiarkan seperti
   * datangnya — sudah terurut tanggal dari server.
   */
  /**
   * Baris yang digambar — SUDAH satu halaman satu tab, dari server.
   *
   * Browser tidak lagi menyaring per tab, tidak mengurutkan, dan tidak memotong
   * halaman (11 September 2026). Ketiganya pindah ke server begitu tab tinggal
   * di alamat, dan itulah yang menghapus batas pemuatan terakhir: yang dikirim
   * ke browser tidak lagi bergantung pada berapa banyak kandidat yang ada.
   *
   * Memotongnya sekali lagi di sini persis kekeliruan yang dulu membuat tombol
   * "tampilkan lebih banyak" harus ditekan dua kali: server sudah mengirim
   * barisnya, browser masih menahannya.
   */
  const tampil = items;

  /**
   * Tab ini isinya KOTAK MASUK.
   *
   * Bedanya sekarang tinggal satu, dan cuma soal cara memotongnya: dua tab ini
   * dipotong SQL (bisa, karena tabnya ditentukan status saja — dikunci
   * `cek:tahap`), tab lain dipotong daftar id hasil `tahapLamaran()`. Keduanya
   * sama-sama satu halaman, sama-sama dari server.
   */
  const tabKotakMasuk = tab === 'BELUM_SCREENING' || tab === 'TIDAK_LOLOS';

  /** Menyusun alamat halaman dengan satu nilai diganti. */
  const alamatDengan = (ubah: {
    tab?: TabLamaran;
    hal?: number;
    ukuran?: 20 | 50 | 100;
    urut?: 'baru' | 'lama';
    /** `null` = hapus saringan (semua posisi). */
    posisi?: string | null;
    /** Urutan menurut CV dibuka, tab Lolos CV saja. `null` = urutan bawaan. */
    dibuka?: 'baru' | 'lama' | null;
  }) => {
    const q = new URLSearchParams();
    /**
     * Saringan posisi IKUT TERBAWA saat berpindah tab — berbeda dari nomor
     * halaman. HRD yang sedang mengerjakan satu lowongan menelusurinya dari tab
     * ke tab; saringan yang lepas tiap pindah tab membuatnya memilih ulang di
     * setiap tab, dan sekali lupa, tindakan massal mengenai lowongan lain.
     */
    const posisiTujuan = ubah.posisi === undefined ? posisiDipilih : ubah.posisi;
    if (posisiTujuan) q.set('posisi', posisiTujuan);
    /**
     * Berpindah tab SELALU kembali ke halaman satu.
     *
     * Kalau nomor halamannya ikut terbawa, menekan tab yang isinya tiga baris
     * dari halaman lima mendarat di daftar kosong — dan yang melihatnya mengira
     * tab itu memang kosong.
     */
    const tabTujuan = ubah.tab ?? tab;
    const hal = ubah.tab && ubah.tab !== tab ? 1 : (ubah.hal ?? halaman);
    const ukuran = ubah.ukuran ?? barisMaks;
    const urut = ubah.urut ?? urutKotak;
    if (tabTujuan !== 'BELUM_SCREENING') q.set('tab', tabTujuan);
    if (hal > 1) q.set('hal', String(hal));
    if (ukuran !== 20) q.set('ukuran', String(ukuran));
    if (urut === 'lama') q.set('urut', 'lama');
    // Hanya berarti di tab Lolos CV, jadi tidak ikut terbawa ke tab lain.
    const dibuka = ubah.dibuka === undefined ? urutDibuka : ubah.dibuka;
    if (tabTujuan === 'LOLOS_CV' && dibuka) q.set('dibuka', dibuka);
    const teks = q.toString();
    return teks ? `/hrd/lamaran?${teks}` : '/hrd/lamaran';
  };

  /**
   * Berapa halaman seluruhnya — dari ANGKA TAB, dan sekarang itu benar.
   *
   * Sebelum baris tiap tab diambil per halaman, angka tab dan panjang daftar
   * bisa berbeda (angka dari database, daftar dari yang termuat), jadi jumlah
   * halaman terpaksa diturunkan dari panjang daftar. Sekarang keduanya memakai
   * daftar yang sama persis, jadi angka tab yang benar.
   *
   * Baris "sudah diproses" yang kebetulan jatuh ke dua tab kotak masuk ikut di
   * halaman PERTAMA saja dan sengaja tidak menambah jumlah halaman — jumlahnya
   * sedikit, dan kalau ikut dihitung halaman terakhir bisa kosong.
   */
  const totalHalaman = Math.max(1, Math.ceil(jumlah(tab) / barisMaks));

  /**
   * `tampil` yang dipakai SELURUH layar sesudah ini, termasuk "Pilih semua yang
   * ditampilkan" dan tindakan massalnya.
   *
   * Sengaja begitu: centangan yang ikut mengenai baris yang sedang tidak
   * terlihat adalah cara paling mudah mengirim surat ke orang yang tidak
   * diniatkan — aturan yang sama sudah lama berlaku untuk "Pilih semua".
   */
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
                {/**
                 * "Tinjau" ADA DI SETIAP TAHAP sejak psikotes (29 Agustus
                 * 2026), bukan cuma di tab Psikotes.
                 *
                 * Jendela yang dibukanya memang menumpuk sendiri: tabnya
                 * bertambah mengikuti sejauh mana orangnya sudah berjalan —
                 * Hasil form, Ujian tulis, lalu satu tab per test. Jadi
                 * menjadwalkan interview, mencatat hasilnya, dan menyiapkan
                 * penawaran semuanya bisa dikerjakan sambil membaca apa yang
                 * sudah dikumpulkan orang itu.
                 *
                 * Sebelum ini tombolnya cuma ada di tab Psikotes: setelah
                 * lewat dari sana, satu-satunya jalan membaca hasilnya adalah
                 * membuka halaman sesi — yang membawa HRD keluar dari
                 * antreannya, persis hal yang hendak dihilangkan waktu jendela
                 * ini dibuat.
                 *
                 * Berlatar penuh HANYA di tab Psikotes, tempat meninjau memang
                 * tindakan utamanya. Di tab lain ia tombol pendamping — dua
                 * tombol berlatar penuh di satu menu membuat orang menekan
                 * yang mana saja.
                 */}
                {it.testSessionId && !it.tanpaTes && bolehDiTab('TINJAU_HASIL') && (
                  <button
                    onClick={() => bukaHasil(it.testSessionId!, it.tab)}
                    className={
                      it.tab === 'PSIKOTES'
                        ? 'rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700'
                        : 'rounded-lg border border-brand-300 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50'
                    }
                  >
                    {it.tab === 'PSIKOTES' ? 'Tinjau hasil' : 'Tinjau hasil sebelumnya'}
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
                {/* WhatsApp undangan interview ke kandidat, lewat template HRD
                    (22 September 2026). Untuk kirim ulang atau sesudah jadwal
                    diubah — tombol ini tidak mengubah jadwal apa pun. */}
                {it.testSessionId && it.sesudahTes?.interviewAt && bolehDiTab('WA_INTERVIEW') && (
                  <button
                    onClick={() => setWaInterviewFor(it.testSessionId!)}
                    className="rounded-lg border border-brand-300 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
                  >
                    Kirim WA undangan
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
                {/**
                 * "Lihat link tes" — MENAMPILKAN ULANG yang sudah ada, tidak
                 * menerbitkan yang baru (7 September 2026).
                 *
                 * Tombol SEKUNDER (bergaris tepi), bukan hijau penuh: yang
                 * dikerjakan di tab ini meninjau hasil dan membuka sesi;
                 * menyalin link cuma dibutuhkan saat kandidat kehilangan
                 * pesannya. Kalau ia sehijau tombol di sebelahnya, ia ikut
                 * tertekan tanpa alasan — dan link tes tidak perlu muncul di
                 * layar lebih sering daripada yang benar-benar dibutuhkan.
                 */}
                {it.testSessionId && bolehDiTab('LIHAT_LINK') && (
                  <button
                    onClick={() => bukaJendelaLink(it)}
                    className="rounded-lg border border-brand-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
                  >
                    Lihat link tes
                  </button>
                )}
                {/**
                 * "Kirim ulang undangan" — link yang SAMA, alamat yang terkini.
                 *
                 * Tombol sekunder seperti tetangganya: yang dikerjakan di tab
                 * ini meninjau hasil, dan mengirim ulang cuma perlu saat
                 * suratnya tidak sampai. Yang membuatnya perlu ada: alamat
                 * salah ketik yang domainnya benar diterima server email, jadi
                 * kegagalannya tidak pernah muncul di "Surat belum terkirim".
                 */}
                {it.testSessionId && it.tesTidakCocok && bolehDiTab('SESUAIKAN_TES') && (
                  <button
                    onClick={() => sesuaikanTes(it)}
                    disabled={busy === `tes-${it.id}`}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {busy === `tes-${it.id}` ? 'Menyesuaikan…' : 'Sesuaikan tes'}
                  </button>
                )}
                {it.testSessionId && it.undanganPernahDikirim && bolehDiTab('KIRIM_ULANG') && (
                  <button
                    onClick={() =>
                      setTanyaKirim({
                        judul: 'Kirim ulang undangan tes?',
                        jenisSurat: 'undangan psikotes',
                        penerima: [penerimaDari(it)],
                        catatan: (
                          <>
                            <strong>Link tesnya tidak berubah</strong> — yang lama tetap berlaku,
                            tidak ada yang diterbitkan dan tidak ada yang dimatikan. Alamatnya
                            dibaca ulang, jadi kalau baru dibetulkan lewat “Ubah data”, surat ini
                            yang berangkat ke alamat barunya.
                          </>
                        ),
                        jalankan: () => void kirimUlangUndangan(it),
                      })
                    }
                    disabled={busy === `ulang-${it.id}`}
                    className="rounded-lg border border-brand-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
                  >
                    {busy === `ulang-${it.id}` ? 'Mengirim…' : 'Kirim ulang undangan'}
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
                 * Menerbitkan tautan UJIAN, di tab Tes teknis.
                 *
                 * Dulu tombol ini juga melayani tautan FORM; sejak form
                 * kandidat berangkat bersama undangan interview (29 Agustus
                 * 2026), 'KIRIM_FORM' tidak lagi ada di tab mana pun — lihat
                 * catatan pada `TINDAKAN_TAB.INTERVIEW`. Panelnya tetap satu
                 * (`PanelWa`) supaya kalau nanti ada tautan jenis ketiga, ia
                 * tidak disalin jadi panel kedua yang suatu hari beda isinya.
                 *
                 * Syarat `status !== 'LINKED'` yang dulu ada DIBUANG: tab ini
                 * justru datang sesudah link tes dibuat, jadi statusnya memang
                 * selalu LINKED di sana.
                 */}
                {bolehDiTab('KIRIM_UJIAN') && it.status !== 'IGNORED' && (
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
                    {it.keadaan === 'BELUM_DIKIRIM'
                      ? 'Kirim tautan ujian'
                      : 'Kirim tautan ujian lagi'}
                  </button>
                )}
                {bolehDiTab('INTERVIEW_LANGSUNG') && it.status === 'LOLOS_CV' && !it.testSessionId && (
                  <button
                    onClick={() => {
                      setInterviewLangsungFor(it.id);
                      setOpenFor(null);
                      setTolakFor(null);
                      setTundaFor(null);
                      setWaFor(null);
                    }}
                    disabled={sedang}
                    className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    Jadwalkan interview
                  </button>
                )}
                {bolehDiTab('KIRIM_TES') && it.status !== 'LINKED' && (
                  <button
                    onClick={() => {
                      setKirimTesFor([it.id]);
                      // Isian jendelanya dikosongkan tiap kali dibuka: naskah
                      // suntingan menyebut nama dan posisi pelamar sebelumnya, dan
                      // yang tertinggal untuk orang berikutnya adalah surat yang
                      // menyapa orang lain.
                      setKirimTesNomor('');
                      setKirimTesPesan('');
                      setKirimTesPerihal('');
                      setKirimTesLewat('EMAIL');
                      setOpenFor(null);
                      setTolakFor(null);
                      setTundaFor(null);
                      setWaFor(null);
                    }}
                    disabled={sedang}
                    // Tombol SEKUNDER sejak 22 September 2026: jalur utamanya
                    // sekarang "Jadwalkan interview" (aplikasi dipakai untuk
                    // pencatatan dulu). Dua tombol utama berdampingan membuat
                    // orang menekan yang mana saja.
                    className="rounded-lg border border-brand-300 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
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
                {/* Lolos CV ikut (22 September 2026): HRD bisa menggugurkan orang yang
                    diseleksi di luar aplikasi sebelum psikotes. Yang di tab
                    Psikotes lewat jalurnya sendiri — link tesnya ikut dibatalkan. */}
                {(bolehDiTab('TIDAK_LOLOS') &&
                  !it.testSessionId &&
                  (it.status === 'NEW' || it.status === 'ON_HOLD' || it.status === 'LOLOS_CV')) ||
                (bolehDiTab('TOLAK_SEBELUM_TES') && it.bolehTolakSebelumTes) ? (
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
  /**
   * Tab tempat jendela hasil dibuka — yang menentukan tombol keputusannya
   * hidup atau tidak (29 Agustus 2026).
   *
   * Dicatat saat tombolnya ditekan, bukan disimpulkan ulang dari isi hasilnya:
   * yang tahu orang ini sedang di tahap mana `tahapLamaran()`, dan aturan yang
   * ditulis dua kali pasti menyimpang.
   */
  const [hasilTab, setHasilTab] = useState<TabLamaran | null>(null);

  async function bukaHasil(sessionId: string, dariTab: TabLamaran) {
    setHasilFor(sessionId);
    setHasilTab(dariTab);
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
  /** Lamaran yang sedang dijadwalkan langsung ke interview (22 September 2026). */
  const [interviewLangsungFor, setInterviewLangsungFor] = useState<string | null>(null);
  /** Lamaran yang akan dipindah massal ke tab Interview, tanpa jadwal. */
  const [pindahInterviewFor, setPindahInterviewFor] = useState<string[] | null>(null);
  /** Sesi yang sedang dikirimi WA undangan interview. */
  const [waInterviewFor, setWaInterviewFor] = useState<string | null>(null);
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

  /**
   * Jendela "Lihat link tes" — MENAMPILKAN ULANG yang sudah ada.
   *
   * Isinya dibaca saat tombolnya ditekan, bukan ikut dimuat bersama daftar.
   * Bukan soal ukuran data: link tes semacam kunci, dan yang tidak pernah
   * dikirim ke browser tidak bisa terbaca dari sumber halaman oleh siapa pun
   * yang kebetulan membukanya.
   */
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [linkIsi, setLinkIsi] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkTersalin, setLinkTersalin] = useState(false);

  const linkLamaran = items.find((i) => i.id === linkFor) ?? null;

  /**
   * Mengirim ulang undangan tes ke alamat yang TERKINI.
   *
   * **Sejak 8 September 2026 ada jendela penegasannya**, sama seperti seluruh
   * tombol yang mengirim surat — keputusan HRD. Catatan lama di sini ("tanpa
   * jendela penegasan: tindakannya tidak bisa merusak apa pun") masih benar
   * soal LINK-nya: yang lama dipakai lagi, tidak ada yang diterbitkan dan tidak
   * ada yang dimatikan. Yang tidak dijawabnya adalah alamatnya — dan tombol ini
   * dipakai justru karena alamatnya pernah salah. Jendelanya menyebut alamat
   * tujuan sebelum suratnya berangkat; itu satu-satunya tempat salah ketik yang
   * domainnya benar masih bisa ketahuan.
   *
   * Hasilnya DISEBUTKAN beserta alamat tujuannya. Itu bagian yang penting:
   * tombol ini dipakai justru karena alamatnya pernah salah, jadi yang perlu
   * dibaca HRD bukan "berhasil" melainkan *ke mana* perginya.
   */
  async function kirimUlangUndangan(it: LamaranItem) {
    if (!it.testSessionId) return;
    setBusy(`ulang-${it.id}`);
    setError(null);
    setNotice(null);

    const res = await fetch(`/api/hrd/sessions/${it.testSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'KIRIM_ULANG_UNDANGAN' }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);

    if (!res.ok) {
      setError(json.message ?? 'Gagal mengirim ulang undangannya.');
      return;
    }
    if (json.terkirim) {
      setNotice(
        `Undangan tes dikirim ulang ke ${json.tujuan}. Link yang dipakai tetap yang lama — ` +
          'kalau kandidat sudah menerima yang pertama, keduanya membuka tes yang sama.',
      );
    } else {
      setError(
        `Undangannya tetap tidak terkirim ke ${json.tujuan}. ${json.alasan ?? ''} ` +
          'Kegagalan ini tercatat di “Surat belum terkirim”.',
      );
    }
    router.refresh();
  }

  /**
   * Menyesuaikan tes sesi dengan paket lowongannya.
   *
   * Dipakai setelah lowongan dibetulkan lewat "Ubah data": paket tes dibekukan
   * saat link dibuat, jadi membetulkan lowongannya saja tidak mengubah tes yang
   * akan dikerjakan kandidat — dan tidak ada satu pun tanda bahwa keduanya
   * berselisih.
   */
  async function sesuaikanTes(it: LamaranItem) {
    if (!it.testSessionId) return;
    setBusy(`tes-${it.id}`);
    setError(null);
    setNotice(null);

    const res = await fetch(`/api/hrd/sessions/${it.testSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SESUAIKAN_TES' }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);

    if (!res.ok) {
      setError(json.message ?? 'Gagal menyesuaikan tesnya.');
      return;
    }
    if (json.sudahCocok) {
      setNotice('Paket tesnya sudah sesuai dengan lowongan orang ini — tidak ada yang diubah.');
    } else {
      const bagian = [
        json.ditambah?.length ? `ditambahkan ${json.ditambah.join(', ')}` : null,
        json.dibuang?.length ? `dikeluarkan ${json.dibuang.join(', ')}` : null,
      ].filter(Boolean);
      setNotice(
        `Tes disesuaikan dengan lowongannya: ${bagian.join('; ')}. Tautannya tidak berubah — ` +
          'kirim ulang undangannya kalau daftar tes yang sudah diterima kandidat perlu diperbarui.',
      );
    }
    router.refresh();
  }

  async function bukaJendelaLink(it: LamaranItem) {
    setLinkFor(it.id);
    setLinkIsi(null);
    setLinkError(null);
    setLinkTersalin(false);

    if (!it.testSessionId) {
      setLinkError('Lamaran ini belum punya sesi tes.');
      return;
    }
    // POST, bukan GET: pembukaannya DICATAT di `review_logs`. Link tes bisa
    // dipakai mengerjakan tes atas nama orang lain, jadi pertanyaan "siapa yang
    // pernah membukanya" harus tetap bisa dijawab berbulan-bulan kemudian.
    const res = await fetch(`/api/hrd/sessions/${it.testSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'LIHAT_LINK' }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLinkError(json.message ?? 'Gagal membaca linknya.');
      return;
    }
    setLinkIsi(String(json.link));
  }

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
  /** Kirim tautan ujian massal, dari tab Tes teknis. Lewat email saja. */
  const [ujianMassalFor, setUjianMassalFor] = useState<string[] | null>(null);
  /**
   * Sesi yang hasilnya akan dikirim ke user, massal. Berisi `testSessionId` —
   * bukan id lamaran seperti tindakan massal lain, karena yang dikirimi hasil
   * adalah SESI TES-nya.
   */
  const [hasilMassalFor, setHasilMassalFor] = useState<string[] | null>(null);
  const [ujianMassalHari, setUjianMassalHari] = useState(7);
  /** Kirim undangan interview massal, dari tab Interview. Lewat email saja. */
  const [undanganMassalFor, setUndanganMassalFor] = useState<string[] | null>(null);
  const [undanganMassalHari, setUndanganMassalHari] = useState(14);
  const [formMassalHari, setFormMassalHari] = useState(7);
  const [kirimTesHari, setKirimTesHari] = useState(7);
  /**
   * Lewat mana link psikotesnya dikirim (29 Agustus 2026).
   *
   * Bawaannya **email**, dan itu bukan sekadar kebiasaan: hanya email yang
   * punya catatan pengiriman — terkirim, gagal, kapan — sehingga kandidat yang
   * tautannya tidak sampai muncul di daftar "Surat belum terkirim". WhatsApp
   * tidak punya itu sama sekali, karena yang menekan kirim manusia.
   *
   * **WhatsApp hanya untuk SATU kandidat.** Bukan pembatasan yang dibuat-buat:
   * tombol kirim terakhirnya memang ditekan orang, jadi "massal" di sana cuma
   * berarti membuka tiga puluh jendela sekaligus — cara paling mudah mengirim
   * tautan ke orang yang salah.
   */
  const [kirimTesLewat, setKirimTesLewat] = useState<'EMAIL' | 'WA'>('EMAIL');
  /**
   * Nomor WhatsApp yang diketik di jendela "Kirim link tes" (10 September 2026).
   *
   * Kotak nomor di "Tandai lolos CV" boleh dikosongkan — dan yang dikosongkan
   * di sana baru ketahuan DI SINI, tepat saat jalur WhatsApp hendak dipakai.
   * Sebelum ada kotak ini, pilihan WhatsApp-nya tetap bisa ditekan lalu
   * layar sesudahnya tidak punya tombol "Buka WhatsApp" sama sekali; dan karena
   * link tes hanya muncul sekali, satu-satunya jalan keluar adalah menerbitkan
   * link baru yang mematikan link yang barusan dibuat.
   *
   * Kosong berarti "pakai yang sudah tercatat pada lamarannya".
   */
  const [kirimTesNomor, setKirimTesNomor] = useState('');
  /**
   * Naskah undangan yang sedang ditinjau HRD, dan perihalnya.
   *
   * String kosong berarti **belum disentuh** — dan selama begitu, naskahnya
   * dihitung ulang tiap kali masa berlaku atau salurannya berubah. Begitu HRD
   * mengetik satu huruf, suntingannya berhenti ditimpa: naskah yang berubah
   * sendiri saat orang mengganti kotak lain adalah pekerjaan yang hilang tanpa
   * peringatan. Aturan yang sama dengan formulir Input lamaran.
   */
  const [kirimTesPesan, setKirimTesPesan] = useState('');
  const [kirimTesPerihal, setKirimTesPerihal] = useState('');
  /**
   * Link psikotes yang baru terbit, untuk disalin ke WhatsApp.
   *
   * Ditahan di state karena inilah **satu-satunya kali** tautan itu bisa
   * dibaca: yang tersimpan di database cuma sidiknya. Begitu jendelanya
   * ditutup, tautannya hilang selamanya dan yang tersisa cuma menerbitkan
   * ulang.
   */
  const [tesHasil, setTesHasil] = useState<{
    id: string;
    link: string;
    berlakuSampai: string;
    naskah: string;
    /**
     * Nama & nomor DISALIN saat link dibuat (15 September 2026), bukan dicari
     * lagi dari baris tabel.
     *
     * Sejak baris diambil per tab, membuat link tes MEMINDAHKAN kandidatnya dari
     * tab Lolos CV ke tab Psikotes — dan `router.refresh()` sesudahnya membuang
     * barisnya dari daftar yang sedang dimuat. Jendela yang mencari dari daftar
     * itu kehilangan jejaknya: namanya tampil "—", dan tombol "Buka WhatsApp"
     * hilang dengan kabar "nomor tidak tercatat" padahal nomornya barusan
     * disimpan.
     */
    nama: string | null;
    telepon: string;
  } | null>(null);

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
  /**
   * Kandidat tunggal pada jendela "Kirim link tes", atau `null` kalau massal.
   *
   * Naskah dan nomor cuma berarti untuk SATU orang: naskahnya menyebut nama dan
   * posisinya, jadi satu naskah yang disunting lalu dikenakan ke dua belas orang
   * mengirimkan nama yang salah kepada sebelas di antaranya.
   */
  const kirimTesSatu = kirimTesBisa.length === 1 ? (kirimTesBisa[0] ?? null) : null;

  /** Nomor yang berlaku: yang baru diketik menang atas yang sudah tercatat. */
  const kirimTesNomorDipakai = kirimTesNomor.trim() || (kirimTesSatu?.phone ?? '');
  const kirimTesNomorBaca = bacaNomor(kirimTesNomorDipakai);

  /**
   * WhatsApp hidup hanya kalau nomornya benar-benar terbaca.
   *
   * Dua syarat, dan keduanya sebab yang berbeda: satu kandidat (tombol kirim
   * terakhirnya ditekan orang), DAN nomornya ada. Yang kedua ditambahkan
   * 10 September 2026 — sebelum itu pilihannya bisa ditekan tanpa nomor, lalu
   * kegagalannya baru terlihat di layar sesudah linknya terbit.
   */
  const kirimTesWaBisa = kirimTesSatu !== null && kirimTesNomorBaca.ok;

  /**
   * Saluran yang BENAR-BENAR berlaku.
   *
   * Dihitung, tidak dibaca mentah dari state: HRD bisa memilih WhatsApp saat
   * nomornya masih terbaca lalu menghapus nomornya lagi, dan yang tertinggal
   * adalah pilihan yang radionya sudah mati tapi tombolnya masih bertuliskan
   * "siapkan pesan WhatsApp". Yang dipulangkan ke email adalah bacaannya, bukan
   * state-nya — mengubah state dari dalam render berarti pilihan HRD terhapus
   * diam-diam begitu ia salah ketik satu huruf di kotak nomor.
   */
  const kirimTesJalur: 'EMAIL' | 'WA' = kirimTesWaBisa ? kirimTesLewat : 'EMAIL';

  /**
   * Naskah bawaannya, dan keduanya dari sumber yang SUDAH ADA — bukan disalin
   * ke sini: email dari `naskahUndanganTesEmail()` (dipakai juga oleh
   * pengirimnya di `mailer.ts`), WhatsApp dari `naskahTesWa()` (dikunci
   * `cek:whatsapp`, termasuk kalimat "mohon tidak diteruskan"). Kalau layar
   * menyusun naskahnya sendiri, yang ditinjau HRD berbeda dari yang dikirim,
   * dan selisihnya baru ketahuan dari kandidat.
   */
  const kirimTesPesanBawaan = kirimTesSatu
    ? kirimTesJalur === 'EMAIL'
      ? naskahUndanganTesEmail({
          nama: kirimTesSatu.applicantName,
          posisi: sebutanUntuk(kirimTesSatu),
          tautan: PENANDA_LINK,
        })
      : naskahTesWa({
          nama: kirimTesSatu.applicantName,
          posisi: sebutanUntuk(kirimTesSatu),
          tautan: PENANDA_LINK,
        })
    : '';
  const kirimTesPesanDipakai = kirimTesPesan || kirimTesPesanBawaan;
  const kirimTesPerihalDipakai = kirimTesPerihal || PERIHAL_UNDANGAN_TES;

  const lolosDipilih = lowongan.find((l) => l.id === lolosPosisi) ?? null;

  // Tindakan massal "Tandai lolos CV" — orang yang tercentang, dan lowongan
  // yang akan dikenakan ke mereka semua.
  const lolosMassalOrang = (lolosMassalFor ?? []).flatMap((id) => {
    const it = items.find((i) => i.id === id);
    return it ? [it] : [];
  });
  const lolosMassalDipilih = lowongan.find((l) => l.id === lolosMassalPosisi) ?? null;

  /**
   * Daftar pilihan posisi — SATU dropdown, urut menurut sebutannya.
   *
   * Kotak penyaring jenjang dibuang 31 Agustus 2026: sejak nama lowongan
   * dihitung dari jenjang + posisi, satu barisnya sudah menyebut keduanya
   * sekaligus, jadi penyaringnya cuma menambah satu ketukan tanpa menambah satu
   * keterangan pun. Urutan menurut sebutannya mengelompok sendiri menurut
   * jenjang, karena jenjangnya ada di depan nama.
   *
   * Lowongan yang belum dirinci tetap ikut, di bawah namanya sendiri —
   * menyembunyikannya berarti sebagian besar daftar lama hilang dari layar tanpa
   * ada yang menyebutkan ke mana.
   */
  const lowonganTerurut = [...lowongan].sort((a, b) =>
    sebutanLowongan(a).localeCompare(sebutanLowongan(b), 'id-ID'),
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
  /**
   * Sebutan posisi satu lamaran — untuk naskah surat & pesan WhatsApp.
   *
   * Fungsi yang SAMA dengan yang dipakai kolom di tabel (`sebutanPosisi()`).
   * Kalau naskah suratnya menyusun sendiri dari `positionApplied`, kandidat yang
   * dimasukkan lewat "Ketik manual" tidak punya ketikan apa pun — dan pesannya
   * berangkat tanpa menyebut posisi sama sekali, tanpa error.
   */
  function sebutanUntuk(o: { positionId: string | null; positionApplied: string | null }): string {
    const low = o.positionId ? (lowongan.find((l) => l.id === o.positionId) ?? null) : null;
    return (
      sebutanPosisi(
        low ? { name: low.name, jabatan: low.jabatan, posisi: low.posisi } : null,
        o.positionApplied,
      ).teks ?? ''
    );
  }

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

    /**
     * TIGA sekaligus, bukan satu per satu (22 September 2026, permintaan HRD).
     *
     * Tiap permintaan tetap satu lamaran — alasan di atas tidak berubah — yang
     * berubah cuma berapa yang berjalan bersamaan. Menolak 30 orang dulu
     * menunggu 30 surat berurutan; sekarang kira-kira sepertiganya. Batas
     * kirim hosting (200 surat/jam) masih jauh.
     *
     * Tidak lebih dari tiga: yang dipertaruhkan server email yang sama dengan
     * sistem Infarm lain, dan terlalu banyak sambungan sekaligus lebih mudah
     * ditolak di tengah jalan.
     */
    const gagal: string[] = [];
    let selesai = 0;
    let berikut = 0;
    const pekerja = async () => {
      while (berikut < ids.length) {
        const id = ids[berikut++];
        const res = await fetch(`/api/hrd/lamaran/${id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }).catch(() => null);
        if (!res || !res.ok) {
          const json = res ? await res.json().catch(() => ({})) : {};
          const nama = items.find((it) => it.id === id);
          gagal.push(
            `${nama?.applicantName ?? nama?.applicantEmail ?? id}: ${json.message ?? (res ? 'gagal' : 'jaringan terputus')}`,
          );
        }
        selesai += 1;
        setMassalBusy({ selesai, total: ids.length });
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, ids.length) }, pekerja));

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
  async function kirimFormMassal(ids: string[], hari: number, jenis: 'FORM' | 'UJIAN' = 'FORM') {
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
        body: JSON.stringify({ applicationId: id, validForDays: hari, kirimEmail: true, jenis }),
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
        `${terkirim} ${jenis === 'UJIAN' ? 'tautan ujian' : 'tautan form kandidat'} dikirim lewat email.` +
          (terbitTanpaEmail > 0
            ? ` ${terbitTanpaEmail} tautan terbit tapi suratnya gagal — ada di "Surat belum terkirim".`
            : ''),
      );
    }
  }

  /**
   * Kirim undangan interview + form kandidat, MASSAL, lewat email
   * (29 Agustus 2026).
   *
   * Alurnya yang diminta HRD: jadwalkan semua orang dulu satu per satu — jamnya
   * memang berbeda-beda dan tidak bisa diborong — lalu kirim undangannya
   * sekaligus dari sini.
   *
   * **Jadwalnya tidak disentuh sama sekali.** Yang dipanggil `KIRIM_UNDANGAN`,
   * bukan `SCHEDULE_INTERVIEW`: yang kedua menaikkan nomor revisi undangan
   * kalender tiap kali dipanggil, jadi kandidat yang jadwalnya tidak berubah
   * sedikit pun akan menerima surat berjudul "Perubahan Jadwal Interview"
   * beserta acara kalender baru — lalu mencari-cari apa yang berubah.
   *
   * Satu permintaan per orang, berurutan. Dua belas surat lewat SMTP dalam satu
   * permintaan melewati batas umur function di Vercel, dan yang terpotong di
   * tengah meninggalkan sebagian orang bersurat tanpa catatan.
   */
  async function kirimUndanganMassal(ids: string[], hari: number) {
    setError(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });

    const gagal: string[] = [];
    let terkirim = 0;

    for (const [i, id] of ids.entries()) {
      const orang = items.find((it) => it.id === id);
      const nama = orang?.applicantName ?? orang?.applicantEmail ?? id;

      // Tanpa sesi tidak ada jadwal yang bisa dikirim. Dilewati beserta
      // namanya, bukan diam-diam dianggap berhasil.
      if (!orang?.testSessionId) {
        gagal.push(`${nama}: belum punya sesi tes`);
        setMassalBusy({ selesai: i + 1, total: ids.length });
        continue;
      }

      const res = await fetch(`/api/hrd/sessions/${orang.testSessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'KIRIM_UNDANGAN',
          sertakanForm: true,
          formValidForDays: hari,
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        gagal.push(`${nama}: ${json.message ?? 'gagal'}`);
      } else {
        const json = await res.json();
        // Surat yang gagal dibedakan dari yang terkirim, walau permintaannya
        // sendiri berhasil. "12 terkirim" yang sebenarnya 9 membuat tiga orang
        // menunggu jadwal yang tidak pernah sampai.
        if (json.email?.terkirim) terkirim += 1;
        else gagal.push(`${nama}: undangannya gagal — ${json.email?.alasan ?? 'sebab tidak diketahui'}`);
      }
      setMassalBusy({ selesai: i + 1, total: ids.length });
    }

    setMassalBusy(null);
    setPilih([]);
    router.refresh();

    if (gagal.length > 0) setError(`${gagal.length} perlu diperiksa — ${gagal.join(' · ')}`);
    if (terkirim > 0) {
      setNotice(`${terkirim} undangan interview beserta form kandidatnya dikirim lewat email.`);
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
            /**
             * Tabnya berpindah lewat ALAMAT (lihat `href` di bawah), jadi yang
             * tinggal di sini cuma membereskan keadaan yang TIDAK ikut
             * berpindah bersama halaman.
             *
             * Centangan tindakan massal wajib dikosongkan: yang masih membawa
             * pilihan dari tab sebelumnya akan mengenai orang yang tidak sedang
             * dilihat siapa pun. Pilihan 20/50/100 justru TIDAK direset — itu
             * selera orangnya, dan mengembalikannya tiap pindah tab berarti ia
             * memilih ulang belasan kali sehari.
             */
            onPilih={() => {
              setPilih([]);
              setMassalTolak(false);
            }}
            butir={TABS.filter((k) => !TERTUTUP.has(k) || bukaTertutup || tab === k).map((k) => ({
              kunci: k,
              teks: tabLamaranLabel[k].text,
              href: alamatDengan({ tab: k }),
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

      {/**
        * TIDAK ADA LAGI KOTAK "BATAS KENA" — batasnya sendiri sudah tidak ada
        * (11 September 2026).
        *
        * Riwayatnya: kotak kotak-masuk dibuang saat barisnya diambil per
        * halaman, lalu kotak `BATAS_BARIS_CORONG` menyusul saat seluruh tab
        * ikut per halaman. Yang tersisa cuma pemeriksaan diri di bawah — dan ia
        * menjaga hal yang berbeda: bukan "ada yang belum termuat", melainkan
        * "ada yang tidak terhitung di tab mana pun".
        */}
      {/**
        * Selisih hitungan — pengaman terakhir, dan yang paling luas jangkauannya.
        *
        * Muncul kalau jumlah seluruh angka tab tidak sama dengan jumlah lamaran
        * tercatat. Apa pun sebabnya, artinya sama: **ada lamaran yang tidak
        * terhitung di tab mana pun**, jadi ia tidak bisa ditemukan siapa pun
        * lewat layar ini.
        *
        * Sengaja menyebut ANGKANYA, bukan cuma "ada yang tidak beres": selisih
        * 3 dan selisih 300 menuntut ketergesaan yang berbeda.
        */}
      {selisihHitungan !== 0 && (
        <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          <strong>
            {selisihHitungan > 0
              ? `${selisihHitungan} lamaran tidak terhitung di tab mana pun.`
              : `Ada ${Math.abs(selisihHitungan)} lamaran yang terhitung lebih dari sekali.`}
          </strong>{' '}
          Jumlah seluruh tab {jumlahSeluruhTab}, sementara yang tercatat {totalLamaran}. Angka
          pada tab tidak bisa dipercaya sampai ini dibereskan — sebutkan ke pengembang, dan
          sertakan kedua angka di atas.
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
                <span className="ml-2 text-xs text-slate-500">
                  Boleh membuka CV. Jangan pindah tab, muat ulang, atau menutup halaman ini
                  sampai selesai.
                </span>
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

                {MASSAL_TAB[tab].includes('PINDAH_INTERVIEW') && (
                  <button
                    onClick={() => setPindahInterviewFor(terpilih.map((i) => i.id))}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Pindahkan ke Interview…
                  </button>
                )}

                {MASSAL_TAB[tab].includes('KIRIM_TES') && (
                  <button
                    onClick={() => {
                      setKirimTesNomor('');
                      setKirimTesPesan('');
                      setKirimTesPerihal('');
                      setKirimTesLewat('EMAIL');
                      setKirimTesFor(terpilih.map((i) => i.id));
                    }}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Kirim link tes…
                  </button>
                )}

                {MASSAL_TAB[tab].includes('KIRIM_UJIAN') && (
                  <button
                    onClick={() => setUjianMassalFor(terpilih.map((i) => i.id))}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Kirim tautan ujian…
                  </button>
                )}

                {MASSAL_TAB[tab].includes('KIRIM_UNDANGAN') && (
                  <button
                    onClick={() => setUndanganMassalFor(terpilih.map((i) => i.id))}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Kirim undangan interview…
                  </button>
                )}

                {/* Tombolnya SELALU muncul, walau pilihannya nanti ditolak —
                    aturan yang sama dengan hapus lowongan, dan alasannya sama:
                    penolakannya sendiri yang perlu dibaca. Yang mencentang dua
                    lowongan lalu menemukan tombolnya hilang tidak punya cara
                    tahu kenapa. */}
                {MASSAL_TAB[tab].includes('KIRIM_HASIL') && (
                  <button
                    onClick={() => {
                      const lowongan = satuLowonganSaja(
                        terpilih.map((i) => ({
                          nama: i.applicantName ?? i.applicantEmail,
                          positionId: i.positionId,
                        })),
                      );
                      if (!lowongan.ok) {
                        setError(lowongan.alasan);
                        return;
                      }
                      /**
                       * Yang belum punya sesi tes tidak mungkin ada di tab ini,
                       * tapi dijaga juga: tanpa sesi tidak ada hasil apa pun
                       * untuk dikirim, dan yang lolos ke jendelanya cuma akan
                       * jadi baris "tidak ditemukan" yang tidak bisa dijelaskan.
                       */
                      const tanpaSesi = terpilih.filter((i) => !i.testSessionId);
                      if (tanpaSesi.length > 0) {
                        setError(
                          `Belum punya sesi tes: ${tanpaSesi
                            .map((i) => i.applicantName ?? i.applicantEmail)
                            .join(', ')}.`,
                        );
                        return;
                      }
                      setError(null);
                      setHasilMassalFor(terpilih.map((i) => i.testSessionId as string));
                    }}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Kirim hasil ke user…
                  </button>
                )}

                {/* Lowongannya DITANYAKAN lebih dulu, sama seperti tombol per
                    baris. Tanpa itu, satu tekan bisa menandai dua puluh orang
                    lolos CV tanpa posisi — lalu masing-masingnya tetap harus
                    dibuka satu per satu untuk dipetakan. */}
                {MASSAL_TAB[tab].includes('LOLOS_CV') && (
                  <button
                    onClick={() => {
                      setLolosMassalPosisi('');
                      setLolosMassalFor(terpilih.map((i) => i.id));
                    }}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700"
                  >
                    Tandai lolos CV…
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
                    const kerjakan = () =>
                      massal(
                        terpilih.map((i) => i.id),
                        { action: 'ABAIKAN', note },
                        (n) =>
                          penolakanMenyala
                            ? `${n} lamaran ditandai tidak lolos, suratnya dikirim.`
                            : `${n} lamaran ditandai tidak lolos. Tidak ada surat yang dikirim.`,
                      );

                    // Tanpa surat penolakan yang menyala, ini cuma pencatatan —
                    // tidak ada yang keluar, jadi tidak ada yang ditegaskan.
                    if (!penolakanMenyala) {
                      kerjakan();
                      return;
                    }
                    setTanyaKirim({
                      judul: `Kirim surat penolakan ke ${terpilih.length} kandidat?`,
                      jenisSurat: 'surat penolakan',
                      penerima: terpilih.map(penerimaDari),
                      labelLanjut: 'Ya, tandai & kirim semua',
                      catatan: (
                        <>
                          Dikirim <strong>satu per satu</strong>; yang gagal disebut namanya
                          sesudahnya. Alasan yang Anda pilih <strong>tidak</strong> ikut dikirim.
                        </>
                      ),
                      jalankan: kerjakan,
                    });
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
      {/**
       * Pemilih jumlah baris (11 September 2026, permintaan HRD).
       *
       * Ditaruh DI ATAS tabel, bukan di bawahnya: yang memilih 100 melakukannya
       * sebelum membaca, bukan sesudah menggulir sampai habis.
       *
       * Angkanya disebut apa adanya — "20 dari 198" — supaya batasnya tidak
       * pernah terbaca sebagai "sudah semuanya". Itu kekeliruan yang persis sama
       * dengan yang baru dibetulkan pada jendela pemuatan halaman.
       */}
      {tampil.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          {/* Penyebutnya angka TAB, bukan jumlah baris yang kebetulan sudah
              dimuat — di dua tab kotak masuk keduanya berbeda, dan yang benar
              selalu angka tab karena ia dihitung database. */}
          <p className="text-xs text-slate-500">
            Baris <strong>{(halaman - 1) * barisMaks + 1}</strong>–
            <strong>{(halaman - 1) * barisMaks + tampil.length}</strong> dari{' '}
            <strong>{jumlah(tab)}</strong> di tab ini
          </p>
          <div className="flex flex-wrap items-center gap-3">
          {/**
            * Pembalik urutan — HANYA di dua tab kotak masuk (11 September 2026,
            * permintaan HRD).
            *
            * Bawaannya "terbaru dulu", karena yang dikejar sehari-hari memang
            * lamaran yang baru datang. Tapi pada tumpukan 800 lamaran, itu juga
            * yang membuat email lama terus terdorong ke bawah dan tidak pernah
            * tersentuh — "terlama dulu" satu-satunya cara membereskan antrean
            * dari depan sampai habis.
            *
            * Tidak muncul di tab lain: isinya sudah diurutkan menurut KEADAAN
            * (yang menuntut tindakan naik ke atas), dan membalik urutannya di
            * sana justru menenggelamkan yang perlu dikerjakan.
            */}
          {tabKotakMasuk && (
            <button
              onClick={() =>
                router.push(
                  alamatDengan({ urut: urutKotak === 'baru' ? 'lama' : 'baru', hal: 1 }),
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600 transition hover:bg-slate-50"
              title="Membalik urutan, dan kembali ke halaman pertama"
            >
              {urutKotak === 'baru' ? 'Terbaru dulu ↓' : 'Terlama dulu ↑'}
            </button>
          )}
          {/**
            * Urutan menurut CV dibuka — HANYA tab Lolos CV (15 September 2026,
            * permintaan HRD). Diurutkan server pada seluruh tab; yang belum pernah
            * dibuka akun ini selalu di paling bawah. Mengganti urutan kembali ke
            * halaman satu dan mengosongkan centangan: urutan baru menaruh orang
            * yang berbeda di layar.
            */}
          {tab === 'LOLOS_CV' && (
            <label className="flex items-center gap-2 text-xs text-slate-600">
              Urutkan
              <select
                value={urutDibuka ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setPilih([]);
                  router.push(
                    alamatDengan({ dibuka: v === 'baru' || v === 'lama' ? v : null, hal: 1 }),
                  );
                }}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="">Bawaan</option>
                <option value="baru">Terakhir dibuka dulu</option>
                <option value="lama">Paling lama dibuka dulu</option>
              </select>
            </label>
          )}
          <label className="flex items-center gap-2 text-xs text-slate-600">
            Tampilkan
            <select
              value={barisMaks}
              onChange={(e) => {
                const n = Number(e.target.value) as 20 | 50 | 100;
                setBarisMaks(n);
                /**
                 * Pilihan ini menentukan berapa baris yang DIAMBIL SERVER —
                 * bukan cuma berapa yang digambar — dan sejak seluruh tab
                 * mengambil per halaman, itu berlaku di SEMUA tab, bukan lagi
                 * cuma dua tab kotak masuk.
                 *
                 * Selalu kembali ke halaman pertama: "halaman 7 dari 21"
                 * berubah artinya begitu ukurannya diganti, dan mendarat di
                 * tempat yang tidak diminta siapa pun.
                 */
                if (n !== ukuranHalaman) {
                  router.push(alamatDengan({ ukuran: n, hal: 1 }));
                }
                // Centangan ikut dikosongkan — baris yang tercentang lalu
                // terdorong keluar tampilan tetap ikut tindakan massal, dan itu
                // cara paling mudah mengenai orang yang tidak sedang dilihat.
                setPilih([]);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            baris
          </label>
          </div>
        </div>
      )}

      {/**
       * Tingginya dibatasi ±20 baris lalu bergulir SENDIRI (permintaan HRD).
       *
       * Yang bergulir isinya, bukan halamannya — jadi bilah tab dan tombol
       * tindakan massal tetap terlihat selagi menelusuri daftar panjang. Kepala
       * kolomnya `sticky` supaya tidak ikut hilang saat digulir; tabel yang
       * kehilangan kepala kolom di baris ketujuh puluh berhenti bisa dibaca.
       *
       * `max-h` bukan `h`: tab yang isinya tiga baris tetap setinggi tiga baris,
       * tidak menyisakan kotak putih kosong di bawahnya.
       */}
      <div className="max-h-[42rem] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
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
          {/* CV sengaja SEMPIT (4 September 2026). Nama berkas kiriman pelamar
              bisa sepanjang apa pun — "2. [8-6-26] Pelaksanaan sidang skripsi
              Juni 26 - Revisi.pdf" — dan kolom yang dilebarkan untuk memuatnya
              akan tetap kurang lebar untuk nama berikutnya, sambil memakan
              tempat kolom yang dibaca setiap hari. Yang benar memotongnya, dan
              nama utuhnya tetap terbaca dari tooltip. */}
          <col className="w-[14%]" />
          <col className="w-[16%]" />
        </colgroup>
        {/* `sticky` supaya kepala kolom tetap terlihat selagi isinya digulir.
            `z-10` menahannya di atas isi baris; tanpa itu, keping CV dan lencana
            status tergambar menembus kepala kolom saat melintas. */}
        <thead className="sticky top-0 z-10">
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wide text-slate-500">
            <th scope="col" className="py-2.5 pl-4">
              <span className="sr-only">Pilih</span>
            </th>
            <th scope="col" className="py-2.5 pr-3">Pelamar</th>
            <th scope="col" className="py-2.5 pr-3">Status</th>
            <th scope="col" className="py-2 pr-3">
              {/*
                SARINGAN POSISI di kepala kolomnya sendiri (14 September 2026,
                permintaan HRD). Bukan menyaring baris di browser — ia
                berpindah ALAMAT, dan server yang menyaring: angka tab dan
                halamannya harus ikut tersaring, sedangkan browser cuma memegang
                satu halaman.

                Kembali ke halaman satu, dan centangan dikosongkan: yang
                tercentang di bawah saringan lama bisa tidak terlihat lagi di
                bawah saringan baru, lalu ikut terkena tindakan massal.
              */}
              <label className="sr-only" htmlFor="saring-posisi">
                Saring menurut posisi
              </label>
              <select
                id="saring-posisi"
                value={posisiDipilih ?? ''}
                onChange={(e) => {
                  setPilih([]);
                  setMassalTolak(false);
                  router.push(alamatDengan({ posisi: e.target.value || null, hal: 1 }));
                }}
                className={`w-full rounded border px-1.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                  posisiDipilih
                    ? 'border-brand-500 bg-brand-50 text-brand-800'
                    : 'border-slate-200 bg-white text-slate-500'
                }`}
              >
                <option value="">Posisi: semua</option>
                {lowonganTerurut.map((l) => (
                  <option key={l.id} value={l.id}>
                    {sebutanLowongan(l)}
                  </option>
                ))}
                <option value={POSISI_BELUM_DIPETAKAN}>Belum dipetakan</option>
              </select>
            </th>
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
         * Sebutan posisinya, lewat SATU fungsi bersama (`sebutanPosisi()`).
         *
         * Dipakai kolom ini, jendela tinjauan, dan naskah surat. Kalau masing-
         * masing menyusunnya sendiri, penyimpangannya muncul sebagai kandidat
         * yang di tabel tertulis "Internship Data Analyst" sementara surat
         * undangannya menyebut "Data Analyst" — lalu orangnya bertanya mana yang
         * benar.
         */
        const lowonganTerpetakan = it.positionId
          ? (lowongan.find((l) => l.id === it.positionId) ?? null)
          : null;
        const sebutan = sebutanPosisi(
          lowonganTerpetakan
            ? {
                name: lowonganTerpetakan.name,
                jabatan: lowonganTerpetakan.jabatan,
                posisi: lowonganTerpetakan.posisi,
              }
            : null,
          it.positionApplied ?? usulan,
        );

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
                   * **`ApplicationStatus` BERHENTI BERGERAK di `LINKED`.**
                   * Tidak ada nilai enum untuk "sedang ujian teknis", "sudah
                   * dijadwalkan", atau "sudah masuk kerja" — dan memang tidak
                   * boleh ada, karena tahap dihitung, tidak disimpan (lihat
                   * `tahap.ts`). Akibatnya lencana itu berbunyi "Lolos — sudah
                   * dibuatkan link" pada SETIAP orang dari tab Psikotes sampai
                   * Bergabung: benar secara harfiah, dan tidak menjawab satu
                   * pun pertanyaan yang dibawa orang ke tab itu.
                   *
                   * Karena itu yang digambar bergantung SEBERAPA JAUH orangnya,
                   * dan ketiganya menjawab pertanyaan yang berbeda:
                   */}
                  {(() => {
                    // Sebelum link tes ada, status lamaran memang jawabannya —
                    // "Belum screening", "Lolos CV", "Dipertimbangkan".
                    if (it.tab === 'BELUM_SCREENING' || it.tab === 'LOLOS_CV') {
                      return <Pil {...badge} />;
                    }

                    /**
                     * Dua tab tertutup memuat DUA rombongan yang berhenti di
                     * tahap berbeda, dan statusnya cuma benar untuk yang satu.
                     *
                     * Yang gugur di screening CV berstatus `IGNORED`, dan
                     * "Tidak lolos" memang jawabannya. Yang gugur SESUDAH tes
                     * berstatus `LINKED` — jadi lencananya berbunyi
                     * **"Lolos — sudah dibuatkan link" di dalam tab Tidak
                     * lolos**. Bukan cuma tidak berguna: ia terbaca berlawanan
                     * dengan nama tabnya sendiri, dan yang membacanya berhenti
                     * memercayai keduanya. Hal yang sama di tab Cadangan.
                     */
                    if (it.tab === 'CADANGAN' || it.tab === 'TIDAK_LOLOS') {
                      return it.status === 'LINKED' ? null : <Pil {...badge} />;
                    }

                    // Psikotes & Tes teknis: yang dicari cuma satu — hasilnya
                    // sudah bisa dibaca atau masih ditunggu.
                    if (it.tab === 'PSIKOTES' || it.tab === 'TES_TEKNIS') {
                      const k = keadaanBarisLabel[it.keadaan];
                      return k ? <Pil {...k} /> : null;
                    }

                    // Sesudah tes: `keadaanSesudahTes()` di bawah sudah
                    // menyebutkan keadaannya dengan kalimat yang benar-benar
                    // menerangkan — "belum dijadwalkan", "interview 3 Sep 09.00
                    // WIB", "penawaran sudah dikirim". Menambahkan lencana
                    // kedua di sebelahnya cuma mengulang, dan yang diulang
                    // dengan kata yang berbeda membuat orang menebak mana yang
                    // berlaku.
                    return null;
                  })()}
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

              {/**
               * Kolom posisi menampilkan **PEMETAAN HRD**, bukan ketikan
               * pelamarnya (31 Agustus 2026, keputusan HRD).
               *
               * Bentuknya jenjang + posisi — "Internship Data Analyst" — karena
               * satu posisi bisa dibuka di dua jenjang sekaligus, dan "Data
               * Analyst" saja tidak bisa membedakannya.
               *
               * Yang BELUM dipetakan tidak dikosongkan: ketikan dari subjek email
               * tetap ditampilkan, dengan penanda supaya tidak tertukar dengan
               * keputusan orang. Kalau tidak dibedakan, kolom ini kadang berisi
               * pilihan HRD dan kadang berisi tulisan pelamar, tanpa cara
               * membedakan keduanya.
               */}
              <td className="py-3 pr-3 align-top text-slate-700">
                {sebutan.teks ? (
                  <>
                    <span className={sebutan.dipetakan ? '' : 'text-slate-500'}>
                      {sebutan.teks}
                    </span>
                    {!sebutan.dipetakan && (
                      <span className="mt-0.5 block text-[10px] font-medium text-amber-700">
                        belum dipetakan
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </td>

              <td className="py-3 pr-3 align-top text-xs text-slate-500">
                {/* Zonanya DIPASANG TEGAS ke WIB, bukan mengikuti jam laptop
                    yang membuka. Aturan yang sama dengan JamSekarang di bilah
                    atas, dan di kolom ini akibatnya bukan cuma jamnya: tanggal
                    lamaran ketikan tersimpan pukul 00.00 WIB, jadi di komputer
                    yang zonanya belum dibetulkan ia mundur satu HARI. */}
                {new Date(it.receivedAt).toLocaleString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'Asia/Jakarta',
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

              {/* `overflow-hidden` DI SEL-nya, bukan cuma di dalamnya.
                  Sel tabel bawaannya membiarkan isinya meluber walau tabelnya
                  `table-fixed`, dan yang meluber di sini menabrak kolom
                  Tindakan sampai tombolnya tidak bisa ditekan. */}
              <td className="overflow-hidden py-3 pr-3 align-top">
                {it.attachments.length === 0 ? (
                  <span className="text-xs text-slate-400">
                    {it.source === 'EMAIL' ? 'tidak ada lampiran' : 'buka di sumbernya'}
                  </span>
                ) : (
                  /* `w-full min-w-0`, bukan `inline-flex` polos: tanpa lebar yang
                     pasti, `max-w-full` pada tiap keping tidak mengurung apa pun
                     — itu yang membuat nama panjang tetap meluber. */
                  <span className="flex w-full min-w-0 flex-wrap items-center gap-1.5">
                    {it.attachments.map((a) => (
                      <Lampiran key={a.id} lamaranId={it.id} berkas={a} />
                    ))}
                  </span>
                )}
                {/* Penanda CV yang sudah dibuka akun ini (15 September 2026).
                    Jam saja kalau hari ini, tanggal + jam kalau lebih lama.
                    Muncul setelah halaman dimuat ulang, bukan seketika saat CV
                    diklik: pencatatannya di server, saat berkasnya diambil.
                    "Belum dibuka" hanya saat urutan menurut CV dibuka aktif —
                    di sana ia menerangkan kenapa barisnya di bawah. */}
                {dibukaTerakhir[it.id] ? (
                  <span className="mt-1 block text-[11px] font-medium text-brand-700">
                    ✓ dibuka {waktuDibuka(dibukaTerakhir[it.id])}
                  </span>
                ) : urutDibuka ? (
                  <span className="mt-1 block text-[11px] text-slate-400">belum dibuka</span>
                ) : null}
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
                  {it.testSessionId ? 'Alasan tidak lolos (sebelum psikotes)' : 'Alasan tidak lolos screening'}
                </label>
                {it.testSessionId && (
                  <p className="mb-2 text-xs text-slate-600">
                    Link tesnya <strong>dibatalkan</strong> sekalian, jadi kandidat tidak bisa lagi
                    membukanya.
                  </p>
                )}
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
                    onClick={() => {
                      const teks = alasan === 'LAINNYA' ? alasanLain.trim() : alasan;

                      const kerjakan = async () => {
                        const out = await act(
                          it.id,
                          it.testSessionId
                            ? { action: 'TOLAK_SEBELUM_TES', note: teks }
                            : { action: 'ABAIKAN', note: teks || undefined },
                        );
                        if (!out) return;
                        setTolakFor(null);

                        // Hasil kirim TIDAK boleh dibuang diam-diam. Kalau
                        // suratnya gagal, HRD perlu tahu supaya bisa mengabari
                        // sendiri — penandaannya sendiri sudah tersimpan.
                        const kirim = out.email as HasilKirim | undefined;
                        if (kirim?.terkirim) {
                          setNotice(
                            `Ditandai tidak lolos. Surat pemberitahuan dikirim ke ${it.applicantEmail}.`,
                          );
                        } else if (kirim && kirim.sebab !== 'DIMATIKAN') {
                          setError(
                            `Ditandai tidak lolos, tetapi surat ke ${it.applicantEmail} gagal terkirim — ${kirim.alasan}`,
                          );
                        }
                      };

                      /**
                       * Penegasan hanya kalau suratnya MEMANG berangkat.
                       *
                       * Dengan surat penolakan dimatikan lewat env, tombol ini
                       * cuma mencatat keputusan di aplikasi — tidak ada yang
                       * keluar, jadi tidak ada yang perlu ditegaskan.
                       */
                      if (!penolakanMenyala) {
                        void kerjakan();
                        return;
                      }
                      setTanyaKirim({
                        judul: 'Kirim surat penolakan?',
                        jenisSurat: 'surat penolakan',
                        penerima: [penerimaDari(it)],
                        labelLanjut: 'Ya, tandai & kirim',
                        catatan: (
                          <>
                            Alasan yang Anda pilih <strong>tidak</strong> ikut dikirim — ia catatan
                            internal.
                          </>
                        ),
                        jalankan: () => void kerjakan(),
                      });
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
                lewat={waLewat}
                setLewat={setWaLewat}
                hasil={waHasil?.id === it.id ? waHasil : null}
                naskah={waNaskah}
                setNaskah={setWaNaskah}
                sedang={sedang}
                tutup={() => {
                  setWaFor(null);
                  setWaHasil(null);
                }}
                /**
                 * Lewat EMAIL, aplikasi yang mengirim — jadi ditegaskan dulu.
                 * Lewat WhatsApp tidak ada yang dikirim aplikasi: tautannya
                 * cuma disiapkan, dan yang menekan kirim terakhir HRD sendiri
                 * di WhatsApp-nya.
                 */
                minta={
                  waLewat === 'EMAIL'
                    ? (lanjut) =>
                        setTanyaKirim({
                          judul:
                            it.tab === 'TES_TEKNIS'
                              ? 'Kirim tautan ujian tulis?'
                              : 'Kirim tautan form?',
                          jenisSurat:
                            it.tab === 'TES_TEKNIS' ? 'tautan ujian tulis' : 'tautan form',
                          penerima: [penerimaDari(it)],
                          labelLanjut: 'Ya, terbitkan & kirim',
                          catatan: (
                            <>
                              Tautannya <strong>baru diterbitkan sekarang</strong> dan berlaku{' '}
                              {waHari} hari. Kalau orang ini sudah pernah dikirimi tautan sejenis,{' '}
                              <strong>yang lama mati</strong>.
                            </>
                          ),
                          jalankan: lanjut,
                        })
                    : null
                }
                terbitkan={async () => {
                  setBusy(it.id);
                  setError(null);
                  setNotice(null);
                  try {
                    const res = await fetch('/api/hrd/screening/tautan', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      // Jenis tautan ditentukan TAB tempat orangnya berada — bukan
                      // pilihan di layar. Sejak form kandidat berangkat bersama
                      // undangan interview (29 Agustus 2026), panel ini cuma
                      // dipakai tab Tes teknis; percabangannya tetap ditulis
                      // supaya jenis ketiga nanti tidak diam-diam jadi FORM.
                      body: JSON.stringify({
                        applicationId: it.id,
                        validForDays: waHari,
                        jenis: it.tab === 'TES_TEKNIS' ? 'UJIAN' : 'FORM',
                        kirimEmail: waLewat === 'EMAIL',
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
                    setWaHasil({
                      id: it.id,
                      link: String(out.link),
                      berlakuSampai,
                      // Apa adanya dari server: `null` kalau memang tidak
                      // diminta dikirim. Layar tidak menyimpulkan sendiri dari
                      // pilihan salurannya — yang tahu suratnya berangkat atau
                      // tidak cuma yang mencoba mengirimkannya.
                      email: (out.email as HasilKirim | null) ?? null,
                    });
                    setWaNaskah(
                      naskahScreeningWa({
                        nama: it.applicantName,
                        posisi: sebutanUntuk(it),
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
                bukaKembali={async (tanggal: string) => {
                  // Tautan yang dibuka SELALU yang tersimpan di barisnya, bukan
                  // yang barusan diterbitkan panel ini — kalau dari yang barusan,
                  // tombolnya tidak berarti apa-apa (yang baru belum kedaluwarsa).
                  const target = it.ujian;
                  if (!target) return;
                  setBusy(it.id);
                  setError(null);
                  setNotice(null);
                  try {
                    const res = await fetch(`/api/hrd/screening/tautan/${target.id}`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'BUKA_KEMBALI', berlakuSampai: tanggal }),
                    });
                    const out = await res.json().catch(() => null);
                    if (!res.ok) {
                      setError(out?.message ?? 'Tautan gagal dibuka kembali.');
                      return;
                    }
                    const sampai = new Intl.DateTimeFormat('id-ID', {
                      dateStyle: 'long',
                      timeZone: 'Asia/Jakarta',
                    }).format(new Date(String(out.expiresAt)));
                    setWaFor(null);
                    // Dikatakan terang-terangan bahwa tidak ada yang dikirim —
                    // itu justru gunanya jalur ini, dan HRD yang mengira ada
                    // pesan baru akan menunggu balasan yang tidak akan datang.
                    setNotice(
                      `Tautan ujian dibuka kembali sampai ${sampai}. Tautan yang sudah dipegang kandidat berlaku lagi — tidak ada pesan baru yang dikirim.`,
                    );
                    router.refresh();
                  } catch {
                    setError('Sambungan terputus. Muat ulang halaman dan periksa tanggalnya.');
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
                      {sebutanTesHrd(t.name, t.code)}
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
                    onClick={() => {
                      const kerjakan = async () => {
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
                      };
                      // `BUAT_LINK` mengirim undangannya sekalian (`kirimEmail`
                      // bawaannya true di server), jadi tombol ini memang
                      // mengirim surat.
                      setTanyaKirim({
                        judul: 'Buat link tes & kirim undangannya?',
                        jenisSurat: 'undangan psikotes beserta link tesnya',
                        penerima: [penerimaDari(it)],
                        labelLanjut: 'Ya, buat link & kirim',
                        catatan: (
                          <>
                            Tesnya: {selected.join(', ')}. Link berlaku {days} hari.
                          </>
                        ),
                        jalankan: () => void kerjakan(),
                      });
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
        * NAVIGASI HALAMAN — menggantikan "Tampilkan N baris lagi"
        * (11 September 2026, permintaan HRD).
        *
        * Tombol lama menumpuk: setelah lima kali tekan, seratus baris terkumpul
        * di layar dan semuanya ikut digambar ulang setiap kali ada yang berubah.
        * Navigasi halaman tidak pernah menumpuk — satu halaman, lalu diganti.
        *
        * Yang tidak boleh hilang bersamanya: **jalan menuju baris di atas 100**.
        * Kalau pemilih 20/50/100 berdiri sendiri tanpa navigasi, tab berisi 420
        * orang menyembunyikan 320 di antaranya tanpa satu pun jalan keluar —
        * kekeliruan yang sama persis dengan batas pemuatan yang baru dibuang.
        *
        * Ditaruh DI LUAR wadah yang bergulir, jadi tidak perlu digulir sampai
        * dasar untuk menemukannya.
        */}
      {totalHalaman > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-3 px-1">
          <TombolHalaman
            ke={halaman - 1}
            mati={halaman <= 1}
            alamat={alamatDengan({ hal: halaman - 1 })}
          >
            ‹ Sebelumnya
          </TombolHalaman>

          <span className="text-xs text-slate-600">
            Halaman <strong>{halaman}</strong> dari <strong>{totalHalaman}</strong>
          </span>

          <TombolHalaman
            ke={halaman + 1}
            mati={halaman >= totalHalaman}
            alamat={alamatDengan({ hal: halaman + 1 })}
          >
            Berikutnya ›
          </TombolHalaman>
        </div>
      )}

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
          tutup={() => {
            setRincianFor(null);
            setSunting(false);
          }}
          label={`Rincian lamaran — ${rincianLamaran.applicantName ?? rincianLamaran.applicantEmail}`}
        >
          {/**
           * Formulir sunting MENGGANTI isi jendela ini, bukan jendela kedua.
           *
           * Membetulkan salah ketik selalu dimulai dari membaca datanya dulu —
           * dan itu memang isi jendela ini. Jendela kedua di atas jendela
           * pertama berarti dua lapis latar gelap, dan yang menutup salah
           * satunya kehilangan keduanya.
           */}
          {sunting ? (
            <SuntingLamaran
              lamaran={rincianLamaran}
              lowongan={lowongan}
              batal={() => setSunting(false)}
              selesai={(kabar) => {
                setSunting(false);
                setRincianFor(null);
                if (kabar) setNotice(kabar);
                router.refresh();
              }}
            />
          ) : (
          <div className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-semibold text-slate-900">Rincian lamaran</h2>
                <p className="mt-0.5 truncate text-sm text-slate-600">
                  {rincianLamaran.applicantName ?? rincianLamaran.applicantEmail}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {/* Tombol sunting ada DI SINI, di jendela yang memang dibuka
                    untuk membaca datanya — bukan sebagai tombol kesembilan di
                    baris tabel. Yang menyadari ada salah ketik menyadarinya
                    sambil membaca, dan di situlah tombolnya harus berada. */}
                <button
                  onClick={() => setSunting(true)}
                  className="rounded-lg border border-brand-300 bg-white px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50"
                >
                  Ubah data
                </button>
                {/* Tombol silang: Esc dan latar gelap memang sudah menutup, tapi
                    keduanya tidak terlihat — dan jendela yang jalan keluarnya
                    harus ditebak ditutup dengan menutup seluruh tab. */}
                <button
                  onClick={() => setRincianFor(null)}
                  aria-label="Tutup"
                  className="rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>
            </div>

            <dl className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <Baris label="Alamat email">{rincianLamaran.applicantEmail}</Baris>
              <Baris label="Nomor telepon">
                {rincianLamaran.phone ?? <span className="text-slate-400">tidak tercatat</span>}
              </Baris>

              {/**
               * Nama berkas UTUH, dan di sinilah tempatnya.
               *
               * Di tabel namanya dipotong — harus, karena nama kiriman pelamar
               * bisa sepanjang apa pun dan kolom yang mengikutinya akan menabrak
               * kolom sebelahnya. Tapi nama yang dipotong tanpa satu pun tempat
               * membaca sisanya bukan penyempitan, itu keterangan yang hilang:
               * satu pelamar bisa mengirim beberapa berkas yang dua puluh huruf
               * pertamanya sama persis.
               *
               * Tooltip di tabel tidak cukup jadi satu-satunya jalan — ia tidak
               * ada sama sekali di layar sentuh.
               */}
              {rincianLamaran.attachments.length > 0 && (
                <Baris label="Berkas terlampir" penuh>
                  <ul className="space-y-1">
                    {rincianLamaran.attachments.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-baseline gap-x-2">
                        {/* Dibungkus, bukan dipotong: di jendela ini ruangnya ada. */}
                        <span className="break-all">{a.filename}</span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {ukuran(a.sizeBytes)}
                          {a.dariEmail ? '' : ' · buka di sumbernya'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Baris>
              )}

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

              {/**
               * DARI MANA kandidatnya datang — bukan bagaimana lamarannya masuk.
               *
               * Ditampilkan di sini, bukan sebagai kolom tabel: pertanyaannya
               * ("saluran mana yang layak dibayar") dibaca sesekali sambil
               * menelusuri satu orang, bukan sambil memindai daftar. Satu kolom
               * lagi di tabel yang sudah selebar ini justru mempersempit kolom
               * yang memang dipakai setiap hari.
               */}
              <Baris label="Sumber">
                <Pil
                  text={sebutanSumber(rincianLamaran.source, rincianLamaran.sourceLain)}
                  cls={warnaSumber[rincianLamaran.source]}
                />
              </Baris>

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
                Buka di {LABEL_SUMBER[rincianLamaran.source]} ↗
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
          )}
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
              /**
               * SATU dropdown, disamakan dengan formulir Input lamaran
               * (31 Agustus 2026 sore).
               *
               * Kotak penyaring jenjang di sebelahnya dibuang: sejak nama
               * lowongan dihitung dari jenjang + posisi, satu barisnya sudah
               * menyebut keduanya ("Internship Data Analyst"). Dua layar yang
               * memilih hal yang sama dengan dua bentuk berbeda membuat orang
               * mengira keduanya menunjuk hal yang berbeda.
               */
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-slate-700">
                  Posisi <span className="text-rose-600">*</span>
                </span>
                <select
                  value={lolosPosisi}
                  onChange={(e) => setLolosPosisi(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">— pilih —</option>
                  {lowonganTerurut.map((l) => (
                    <option key={l.id} value={l.id}>
                      {sebutanLowongan(l)}
                      {l.isActive ? '' : ' (ditutup)'}
                    </option>
                  ))}
                </select>
                {!lolosPosisi && (
                  <p className="mt-1 text-xs text-slate-500">
                    Wajib dipilih — dari sinilah naskah, form screening, dan paket tes orang
                    ini dibaca.
                  </p>
                )}
              </label>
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
                disabled={busy === lolosLamaran.id || (lowongan.length > 0 && !lolosPosisi)}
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

      {/* Jendela "Tandai lolos CV" MASSAL (10 September 2026).

          Bentuknya sengaja mengikuti jendela per baris di atas: satu dropdown
          lowongan, lalu ringkasan apa yang akan diterima orangnya. Yang berbeda
          cuma satu — pilihannya dikenakan ke SELURUH yang tercentang, dan itu
          disebutkan terang-terangan sebelum tombolnya ditekan.

          Nomor WhatsApp TIDAK ditanyakan di sini: ia berbeda tiap orang, dan
          satu kotak yang dikenakan ke dua puluh orang adalah nomor yang salah
          untuk sembilan belas di antaranya. */}
      {lolosMassalFor && (
        <Modal
          tutup={() => setLolosMassalFor(null)}
          label="Tandai lolos CV — beberapa pelamar"
        >
          <div className="space-y-4 p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Tandai lolos CV — {lolosMassalFor.length} pelamar
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Posisi yang dipilih di bawah dipakai untuk mereka semua.
              </p>
            </div>

            {/* Namanya disebut, bukan cuma jumlahnya: yang salah centang baru
                ketahuan dari nama, dan sesudah tombolnya ditekan tidak ada
                layar yang bisa mengembalikannya sekaligus. */}
            <div className="max-h-32 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              {lolosMassalOrang
                .map((o) => o.applicantName ?? o.applicantEmail)
                .join(' · ')}
            </div>

            {lowongan.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Belum ada lowongan yang tercatat, jadi posisinya belum bisa dipilih. Buat
                lowongannya dulu di halaman{' '}
                <Link href="/hrd/lowongan" className="font-medium underline">
                  Lowongan
                </Link>
                .
              </p>
            ) : (
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-slate-700">
                  Posisi <span className="text-rose-600">*</span>
                </span>
                <select
                  value={lolosMassalPosisi}
                  onChange={(e) => setLolosMassalPosisi(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">— pilih —</option>
                  {lowonganTerurut.map((l) => (
                    <option key={l.id} value={l.id}>
                      {sebutanLowongan(l)}
                      {l.isActive ? '' : ' (ditutup)'}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  Wajib dipilih — dari sinilah naskah, form screening, dan paket tes mereka
                  dibaca. Yang lowongannya berbeda-beda, tandai satu per satu.
                </p>
              </label>
            )}

            {lolosMassalDipilih && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="font-medium text-slate-700">
                  Yang akan diterima {lolosMassalFor.length} orang ini
                </p>
                <dl className="mt-2 space-y-1.5 text-slate-600">
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-xs uppercase tracking-wide text-slate-400">Naskah</dt>
                    <dd>
                      {lolosMassalDipilih.naskah ?? (
                        <span className="text-slate-500">tidak dipakai lowongan ini</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-xs uppercase tracking-wide text-slate-400">Form</dt>
                    <dd>
                      {lolosMassalDipilih.forms.length > 0 ? (
                        lolosMassalDipilih.forms.join(' · ')
                      ) : (
                        <span className="text-slate-500">
                          tidak ada tambahan (empat isian baku tetap ikut)
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-xs uppercase tracking-wide text-slate-400">Tes</dt>
                    <dd>
                      {lolosMassalDipilih.tes.length > 0 ? (
                        lolosMassalDipilih.tes.join(' · ')
                      ) : (
                        <span className="text-amber-700">paket tesnya belum diisi</span>
                      )}
                    </dd>
                  </div>
                </dl>
                {lolosMassalDipilih.dilewati.length > 0 && (
                  <p className="mt-2 text-xs text-slate-500">
                    Dilewati karena belum terbit: {lolosMassalDipilih.dilewati.join(' · ')}
                  </p>
                )}
                {lolosMassalDipilih.tesMati.length > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    Ada di paket tapi sedang dimatikan: {lolosMassalDipilih.tesMati.join(' · ')}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setLolosMassalFor(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  const ids = lolosMassalFor;
                  const nama = lolosMassalDipilih?.name;
                  setLolosMassalFor(null);
                  await massal(
                    ids,
                    { action: 'LOLOS_CV', positionId: lolosMassalPosisi },
                    (n) =>
                      nama
                        ? `${n} lamaran ditandai lolos CV sebagai “${nama}”. Tidak ada surat yang dikirim.`
                        : `${n} lamaran ditandai lolos CV. Tidak ada surat yang dikirim.`,
                  );
                }}
                disabled={massalBusy !== null || !lolosMassalPosisi}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                Tandai {lolosMassalFor.length} lolos CV
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Tidak ada surat yang dikirim dari sini.
            </p>
          </div>
        </Modal>
      )}

      {/* Jendela "Kirim link tes". Tesnya TIDAK ditanyakan — dibaca dari paket
          lowongan masing-masing orang. Yang ditanyakan tinggal masa berlakunya. */}
      {kirimTesFor && (
        <Modal
          tutup={() => {
            setKirimTesFor(null);
            setTesHasil(null);
          }}
          label="Kirim link tes"
        >
          {tesHasil ? (
            <PanelTesWa
              hasil={tesHasil}
              setNaskah={(naskah) => setTesHasil((l) => (l ? { ...l, naskah } : l))}
              tutup={() => {
                setKirimTesFor(null);
                setTesHasil(null);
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
          ) : (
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

            {/**
             * PILIHAN SALURAN (29 Agustus 2026).
             *
             * Aturan lama "link tes hanya lewat email, tidak pernah lewat
             * WhatsApp" DILONGGARKAN atas permintaan HRD, dan yang ditukar
             * tetap disebutkan di layar — bukan disembunyikan supaya
             * pilihannya kelihatan setara. Keduanya tidak setara:
             *
             *   email → tercatat. Gagal kirim masuk "Surat belum terkirim".
             *   WA    → tidak tercatat sama sekali. Yang menekan kirim orang.
             *
             * Alamat email juga sudah terverifikasi sejak melamar, sedangkan
             * nomor WhatsApp bisa salah ketik atau dipakai bersama.
             */}
            <fieldset className="rounded-xl border border-slate-200 bg-white p-3">
              <legend className="px-1 text-xs font-semibold text-slate-700">Kirim lewat</legend>

              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="radio"
                  name="kirim-tes-lewat"
                  checked={kirimTesJalur === 'EMAIL'}
                  onChange={() => setKirimTesLewat('EMAIL')}
                  className="mt-1 h-4 w-4 accent-brand-600"
                />
                <span>
                  <strong>Email</strong> — dikirim aplikasi sekarang juga.
                  <span className="mt-0.5 block text-xs text-slate-500">
                    Tercatat: yang gagal masuk ke{' '}
                    <Link href="/hrd/surat" className="font-medium text-brand-700 underline">
                      Surat belum terkirim
                    </Link>{' '}
                    dan bisa dikirim ulang dari sana. Alamatnya sudah terverifikasi sejak melamar.
                  </span>
                </span>
              </label>

              {/**
               * WhatsApp MATI selama nomornya belum terbaca (10 September 2026,
               * permintaan HRD).
               *
               * Sebelum ini pilihannya bisa ditekan tanpa nomor sama sekali —
               * kotak nomor di "Tandai lolos CV" memang boleh dikosongkan — lalu
               * layar sesudah linknya terbit tidak punya tombol "Buka WhatsApp".
               * Yang membuatnya tidak bisa dibatalkan: link tes hanya muncul
               * sekali, jadi satu-satunya jalan keluar adalah menerbitkan link
               * baru yang MEMATIKAN link yang barusan dibuat.
               *
               * Yang mati cuma radionya; kotak nomornya tetap terbuka di
               * bawahnya. Pilihan yang mati tanpa cara menghidupkannya adalah
               * jalan buntu, dan yang menemuinya tidak punya petunjuk apa pun.
               */}
              <label
                className={`mt-2 flex items-start gap-2 text-sm ${
                  kirimTesWaBisa ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                }`}
              >
                <input
                  type="radio"
                  name="kirim-tes-lewat"
                  checked={kirimTesJalur === 'WA'}
                  disabled={!kirimTesWaBisa}
                  onChange={() => setKirimTesLewat('WA')}
                  className="mt-1 h-4 w-4 accent-brand-600"
                />
                <span>
                  <strong>WhatsApp</strong> — linknya disiapkan, Anda yang menekan kirim.
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {kirimTesBisa.length !== 1 ? (
                      'Hanya bisa untuk satu kandidat — tombol kirim terakhirnya ditekan orang, jadi mengirim massal lewat WhatsApp berarti membuka puluhan jendela sekaligus.'
                    ) : !kirimTesNomorBaca.ok ? (
                      <>
                        <strong>Nomornya belum ada</strong> — isi di bawah dulu. Tanpa nomor yang
                        terbaca, tautannya terbit tapi tidak ada tombol WhatsApp yang bisa
                        ditekan.
                      </>
                    ) : (
                      <>
                        <strong>Tidak tercatat</strong> — aplikasi tidak pernah tahu pesannya
                        sampai atau tidak, jadi kalau tautannya tidak masuk, tidak ada daftar mana
                        pun yang menyebutkannya.
                      </>
                    )}
                  </span>
                </span>
              </label>

              {/* Kotak nomornya hanya untuk kandidat tunggal — nomor berbeda tiap
                  orang, dan satu kotak yang dikenakan ke dua belas orang adalah
                  nomor yang salah untuk sebelas di antaranya. */}
              {kirimTesSatu && (
                <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 pl-8">
                  <label className="block text-sm">
                    <span className="mb-1 block text-xs font-medium text-slate-700">
                      Nomor WhatsApp{' '}
                      {kirimTesSatu.phone ? (
                        <span className="font-normal text-slate-400">— sudah tercatat</span>
                      ) : (
                        <span className="font-normal text-slate-400">— belum pernah diisi</span>
                      )}
                    </span>
                    <input
                      value={kirimTesNomor || kirimTesSatu.phone || ''}
                      onChange={(e) => setKirimTesNomor(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      maxLength={60}
                      inputMode="tel"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-brand-600"
                    />
                    <PetunjukNomor
                      diketik={kirimTesNomor || kirimTesSatu.phone || ''}
                      tercatat={kirimTesSatu.phone}
                    />
                  </label>
                  {/* Nomor yang dipakai mengirim ikut TERSIMPAN, bukan dipakai
                      sekali lalu hilang — kalau tidak, orang berikutnya yang
                      membuka lamaran ini mengetiknya lagi dari awal. */}
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Nomor ini ikut tersimpan di lamarannya, jadi tidak perlu diketik ulang nanti.
                  </p>
                </div>
              )}
            </fieldset>

            {/**
             * NASKAHNYA DITINJAU SEBELUM BERANGKAT (10 September 2026,
             * permintaan HRD) — bentuk yang sama dengan formulir Input lamaran.
             *
             * Sebelum ini naskah undangan dari jendela ini disusun aplikasi lalu
             * berangkat **tanpa pernah dilihat siapa pun**; satu-satunya cara HRD
             * mengetahui bunyinya adalah menjadi kandidat sendiri, dan surat yang
             * sudah berangkat tidak bisa ditarik kembali.
             *
             * Tautannya BELUM ADA di sini — ia baru diterbitkan server setelah
             * tombolnya ditekan, dan tanda tangannya tidak pernah disimpan
             * sehingga tidak bisa disusun lebih dulu di browser. Karena itu
             * naskahnya memuat {{link}}, dan yang menggantinya server tepat
             * sebelum mengirim: pada jalur email tautannya jadi tidak perlu
             * singgah di layar sama sekali.
             *
             * Hanya untuk kandidat TUNGGAL. Naskahnya menyebut nama dan posisi
             * orangnya, jadi satu naskah yang disunting lalu dikenakan ke dua
             * belas orang mengirimkan nama yang salah kepada sebelas di antaranya.
             */}
            {kirimTesSatu && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Pesan untuk kandidat
                  </p>
                  {/* Muncul hanya kalau memang ada yang disunting — tombol yang
                      tidak mengerjakan apa-apa membuat orang menekannya untuk
                      mencari tahu. */}
                  {(kirimTesPesan || kirimTesPerihal) && (
                    <button
                      type="button"
                      onClick={() => {
                        setKirimTesPesan('');
                        setKirimTesPerihal('');
                      }}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600"
                    >
                      Kembalikan ke naskah bawaan
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {kirimTesJalur === 'EMAIL'
                    ? 'Inilah yang benar-benar dikirim aplikasi. Silakan disunting seperlunya sebelum menekan tombol di bawah.'
                    : 'Naskah ini yang terbuka di WhatsApp Anda setelah link terbit. Masih bisa disunting lagi di sana sebelum ditekan kirim.'}
                </p>

                {kirimTesJalur === 'EMAIL' && (
                  <label className="mt-3 block text-sm">
                    <span className="mb-1 block text-xs font-medium text-slate-700">Perihal</span>
                    <input
                      value={kirimTesPerihalDipakai}
                      onChange={(e) => setKirimTesPerihal(e.target.value)}
                      className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
                    />
                  </label>
                )}

                <textarea
                  value={kirimTesPesanDipakai}
                  onChange={(e) => setKirimTesPesan(e.target.value)}
                  rows={14}
                  spellCheck={false}
                  className="mt-3 w-full rounded border border-slate-300 bg-white px-3 py-2 font-mono text-xs leading-relaxed"
                />

                {/* Penanda dijelaskan sekali, di tempat ia dipakai. Keterangan
                    yang ditaruh jauh dari kotaknya tidak dibaca siapa pun, dan
                    yang menghapusnya baru tahu akibatnya dari kandidat yang
                    diam. */}
                <p className="mt-2 text-xs text-slate-500">
                  Tulisan <code className="rounded bg-white px-1 font-mono">{PENANDA_LINK}</code>{' '}
                  diganti tautan tes yang sebenarnya saat dikirim —{' '}
                  <strong>jangan dihapus</strong>. Nama, posisi, daftar tes, dan tanggal berlakunya
                  sudah terisi; kalau masa berlakunya diubah, naskah ini ikut menyesuaikan selama
                  Anda belum menyuntingnya.
                </p>

                {kirimTesJalur === 'EMAIL' && !kirimTesPesanDipakai.includes(PENANDA_LINK) && (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                    Naskahnya belum memuat {PENANDA_LINK} — kandidat akan menerima undangan tanpa
                    satu pun cara membuka tesnya.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setKirimTesFor(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                disabled={
                  kirimTesBisa.length === 0 ||
                  massalBusy !== null ||
                  busy !== null ||
                  // Naskah tanpa penanda ditahan DI LAYAR juga, bukan cuma di
                  // server: yang di layar menunjukkan masalahnya sebelum
                  // tombolnya ditekan, yang di server yang benar-benar menjaga.
                  (kirimTesJalur === 'EMAIL' &&
                    kirimTesSatu !== null &&
                    !kirimTesPesanDipakai.includes(PENANDA_LINK))
                }
                onClick={async () => {
                  const ids = kirimTesBisa.map((o) => o.id);

                  if (kirimTesJalur === 'EMAIL') {
                    /**
                     * Penegasan terakhir sebelum undangannya berangkat.
                     *
                     * Jendela ini memang sudah menampilkan siapa saja dan paket
                     * tes apa — tapi yang belum pernah terbaca di mana pun
                     * ALAMATNYA, dan justru alamat itulah yang paling sering
                     * salah ketik. Jendela penegasannya menyebutkannya satu per
                     * satu.
                     */
                    setTanyaKirim({
                      judul:
                        ids.length === 1
                          ? 'Kirim undangan psikotes?'
                          : `Kirim undangan psikotes ke ${ids.length} kandidat?`,
                      jenisSurat: 'undangan psikotes beserta link tesnya',
                      penerima: kirimTesBisa.map(penerimaDari),
                      labelLanjut: 'Ya, buat link & kirim',
                      catatan: (
                        <>
                          Link tesnya <strong>baru diterbitkan sekarang</strong>, dan masa
                          berlakunya {kirimTesHari} hari. Paket tesnya dibaca dari lowongan
                          masing-masing.
                        </>
                      ),
                      jalankan: () => {
                        setKirimTesFor(null);
                        massal(
                          ids,
                          {
                            action: 'BUAT_LINK',
                            validForDays: kirimTesHari,
                            /**
                             * Naskah suntingan ikut HANYA untuk kandidat
                             * tunggal. Pada pengiriman massal tiap orang punya
                             * nama dan posisinya sendiri, jadi satu naskah yang
                             * dikenakan ke semuanya mengirimkan nama yang salah
                             * kepada sebagian besar dari mereka — dan yang
                             * menemukannya kandidat, bukan layar mana pun.
                             */
                            ...(kirimTesSatu
                              ? { pesan: kirimTesPesanDipakai, perihal: kirimTesPerihalDipakai }
                              : {}),
                          },
                          (jml) => `${jml} link tes dibuat dan undangannya dikirim.`,
                        );
                      },
                    });
                    return;
                  }

                  // Jalur WhatsApp: satu orang, satu permintaan, dan linknya
                  // ditahan di layar. TIDAK lewat `massal()` — fungsi itu
                  // membuang responsnya, dan yang terbuang di sini justru
                  // satu-satunya salinan tautannya.
                  const orang = kirimTesBisa[0];
                  if (!orang) return;
                  setBusy(orang.id);
                  setError(null);
                  try {
                    const res = await fetch(`/api/hrd/lamaran/${orang.id}`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'BUAT_LINK',
                        validForDays: kirimTesHari,
                        kirimEmail: false,
                        /**
                         * Nomornya ikut tersimpan — bukan dipakai sekali lalu
                         * hilang. Kalau tidak, orang berikutnya yang membuka
                         * lamaran ini menemukan kolom nomor yang masih kosong
                         * dan mengetiknya lagi dari CV yang sama.
                         *
                         * Naskahnya TIDAK dikirim ke server: di jalur WhatsApp
                         * aplikasi tidak mengirim apa pun, jadi naskahnya tidak
                         * punya urusan di sana — ia tinggal di browser sampai
                         * tombol WhatsApp ditekan.
                         */
                        telepon: kirimTesNomorDipakai,
                      }),
                    });
                    const out = await res.json().catch(() => null);
                    if (!res.ok) {
                      setError(out?.message ?? 'Link gagal dibuat.');
                      return;
                    }
                    const berlakuSampai = new Intl.DateTimeFormat('id-ID', {
                      dateStyle: 'long',
                      timeZone: 'Asia/Jakarta',
                    }).format(new Date(String(out.expiresAt)));
                    setTesHasil({
                      id: orang.id,
                      link: String(out.link),
                      berlakuSampai,
                      /**
                       * Naskah yang SUDAH DITINJAU HRD, tautannya baru
                       * disisipkan sekarang — bukan disusun ulang dari bawaan.
                       * Kalau disusun ulang, suntingan yang barusan diketik
                       * hilang tanpa ada yang menyebutkannya.
                       */
                      naskah: pasangTautan(kirimTesPesanDipakai, String(out.link)),
                      // Disalin SEKARANG — sesudah `router.refresh()` di bawah,
                      // baris orang ini sudah pindah tab dan tidak termuat lagi.
                      nama: orang.applicantName ?? orang.applicantEmail ?? null,
                      telepon: kirimTesNomorDipakai,
                    });
                    router.refresh();
                  } catch {
                    setError(
                      'Sambungan terputus. Linknya belum tentu gagal — muat ulang halaman dan periksa dulu sebelum membuat lagi.',
                    );
                  } finally {
                    setBusy(null);
                  }
                }}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                {kirimTesJalur === 'WA'
                  ? 'Buat link & siapkan pesan WhatsApp'
                  : `Kirim ke ${kirimTesBisa.length} kandidat`}
              </button>
            </div>
          </div>
          )}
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
              /**
               * Tombol keputusannya hanya hidup SEBELUM interview dijadwalkan.
               *
               * Keputusan lanjut/cadangan/tidak-lolos adalah keputusan setelah
               * tes; tempatnya tab Psikotes (setelah psikotes) dan Tes teknis
               * (setelah ujiannya masuk). Dari tab Interview ke belakang,
               * jendela ini cuma bahan bacaan — satu klik "Tidak lolos" di tab
               * Offering akan mengirim surat penolakan kepada orang yang
               * penawarannya sedang ditunggu jawabannya, dan memundurkannya
               * melewati jadwal yang sudah masuk kalendernya.
               *
               * Dibaca dari tab baris yang membukanya, bukan dari isi
               * `hasilSesi`: yang tahu orang ini sedang di tahap mana adalah
               * `tahapLamaran()`, dan menyimpulkannya ulang di sini berarti dua
               * aturan yang pasti menyimpang.
               */
              bacaSaja={
                hasilTab !== null && hasilTab !== 'PSIKOTES' && hasilTab !== 'TES_TEKNIS'
              }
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

      {/* ------------------ Jendela "Pindahkan ke Interview" (massal, tanpa jadwal) */}
      {pindahInterviewFor && (
        <Modal tutup={() => setPindahInterviewFor(null)} label="Pindahkan ke Interview">
          <div className="p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Pindahkan {pindahInterviewFor.length} kandidat ke tab Interview?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Mereka pindah tanpa psikotes dan <strong>tanpa tanggal</strong>.{' '}
              <strong>Tidak ada surat maupun WhatsApp yang dikirim sekarang.</strong> Jadwalnya
              diisi satu per satu di tab Interview lewat tombol “Atur jadwal & kirim” — di situlah
              undangan email ke user lowongan berangkat, dan pesan WhatsApp ke kandidat disiapkan.
            </p>
            <ul className="mt-3 max-h-48 overflow-auto rounded bg-slate-50 p-3 text-sm">
              {pindahInterviewFor.map((id) => {
                const it = items.find((x) => x.id === id);
                return (
                  <li key={id}>
                    {it?.applicantName ?? it?.applicantEmail ?? id}
                    {it?.positionApplied ? (
                      <span className="text-xs text-slate-500"> · {it.positionApplied}</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-slate-500">
              Lamaran yang belum dipetakan ke lowongan akan ditolak beserta namanya — daftar user
              yang nanti diundang dibaca dari lowongannya.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPindahInterviewFor(null)}
                className="px-3 py-2 text-sm text-slate-600 underline"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={Boolean(massalBusy)}
                onClick={() => {
                  const ids = pindahInterviewFor;
                  setPindahInterviewFor(null);
                  void massal(
                    ids,
                    { action: 'PINDAH_INTERVIEW' },
                    (n) => `${n} kandidat dipindah ke tab Interview. Atur jadwalnya di sana.`,
                  );
                }}
                className="rounded bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Ya, pindahkan
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ------------------- Jendela "Jadwalkan interview" (tanpa psikotes) */}
      {interviewLangsungFor && (
        <Modal tutup={() => setInterviewLangsungFor(null)} label="Jadwalkan interview">
          <InterviewLangsung
            lamaranId={interviewLangsungFor}
            tutup={() => setInterviewLangsungFor(null)}
          />
        </Modal>
      )}

      {/* ------------------------------ Jendela "Kirim WA undangan interview" */}
      {waInterviewFor && (
        <Modal tutup={() => setWaInterviewFor(null)} label="Kirim WA undangan interview">
          <div className="p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">
                Kirim undangan interview lewat WhatsApp
              </h2>
              <button
                type="button"
                onClick={() => setWaInterviewFor(null)}
                aria-label="Tutup"
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>
            <PanelWaInterview sessionId={waInterviewFor} />
          </div>
        </Modal>
      )}

      {/* --------------------------------------- Jendela "Lihat link tes" */}
      {linkLamaran && (
        <Modal tutup={() => setLinkFor(null)} label="Lihat link tes">
          <div className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">
              Link tes — {linkLamaran.applicantName ?? linkLamaran.applicantEmail}
            </h2>
            {/**
             * Dikatakan terang-terangan bahwa ini link LAMA.
             *
             * Tanpa kalimat ini, jendela yang memunculkan link akan dikira
             * menerbitkan yang baru — dan yang mengira begitu akan mengirim
             * ulang ke kandidat sambil menyangka tautan sebelumnya sudah mati.
             */}
            <p className="mt-1 text-xs text-slate-500">
              Ini <strong className="text-slate-700">link yang sama</strong> dengan yang sudah
              dikirim — bukan link baru. Yang lama tetap berlaku, dan tidak ada yang dimatikan.
            </p>

            {linkError && (
              <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                {linkError}
              </p>
            )}

            {!linkError && !linkIsi && <p className="mt-4 text-xs text-slate-500">Memuat…</p>}

            {linkIsi && (
              <>
                <p className="mt-3 break-all rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700">
                  {linkIsi}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(linkIsi)
                        .then(() => setLinkTersalin(true));
                    }}
                    className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
                  >
                    {linkTersalin ? 'Tersalin' : 'Salin link'}
                  </button>
                  <button
                    onClick={() => setLinkFor(null)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                  >
                    Tutup
                  </button>
                </div>
                {/* Pembukaannya tercatat, dan itu DIKATAKAN. Catatan yang
                    diam-diam terasa seperti pengawasan; catatan yang disebutkan
                    terbaca sebagai apa adanya — jejak supaya pertanyaan "siapa
                    yang pernah membukanya" bisa dijawab nanti. */}
                <p className="mt-3 text-xs text-slate-400">
                  Pembukaan link ini tercatat di riwayat sesi beserta nama Anda.
                </p>
              </>
            )}
          </div>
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

      {/**
       * Jendela kirim HASIL ke user, massal — dari tab Psikotes.
       *
       * Isinya dibaca saat jendelanya dibuka, bukan ikut dimuat bersama daftar
       * lamaran: sebagian besar pembukaan tab Psikotes tidak berujung pada
       * pengiriman, dan keadaan tautan tiap user untuk tiap kandidat adalah
       * keterangan yang hanya dibutuhkan orang yang benar-benar mengirim.
       */}
      {hasilMassalFor && (
        <KirimHasilMassal
          sessionIds={hasilMassalFor}
          tutup={() => {
            setHasilMassalFor(null);
            setPilih([]);
            router.refresh();
          }}
          selesai={(kabar) => setNotice(kabar)}
        />
      )}

      {/* Jendela "Kirim form screening lewat email", massal. */}
      {/**
       * Jendela kirim TAUTAN UJIAN massal, dari tab Tes teknis.
       *
       * Lewat email saja, dan peringatannya ditulis terang-terangan — bukan
       * disembunyikan supaya pilihannya kelihatan tidak ada. Yang membaca layar
       * ini baru saja memakai tombol WhatsApp per orang di tab yang sama, jadi
       * pertanyaan "kenapa di sini tidak ada" pasti muncul.
       */}
      {ujianMassalFor && (
        <Modal tutup={() => setUjianMassalFor(null)} label="Kirim tautan ujian lewat email">
          <div className="space-y-4 p-5">
            <h2 className="font-semibold text-slate-900">
              Kirim tautan ujian ke {ujianMassalFor.length} kandidat?
            </h2>

            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              Isi ujiannya dibaca dari <strong>lowongan masing-masing</strong>, jadi kandidat untuk
              lowongan berbeda menerima soal yang berbeda. Yang lowongannya belum punya ujian akan
              gagal, dan namanya disebutkan.
            </p>

            <PeringatanMassalWa />

            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">
                Ujian bisa dikerjakan berapa hari
              </span>
              <input
                type="number"
                min={1}
                max={90}
                value={ujianMassalHari}
                onChange={(e) => setUjianMassalHari(Number(e.target.value))}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setUjianMassalFor(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                disabled={massalBusy !== null}
                onClick={() => {
                  const ids = ujianMassalFor;
                  setTanyaKirim({
                    judul: `Kirim tautan ujian tulis ke ${ids.length} kandidat?`,
                    jenisSurat: 'tautan ujian tulis',
                    penerima: items.filter((i) => ids.includes(i.id)).map(penerimaDari),
                    labelLanjut: 'Ya, terbitkan & kirim semua',
                    catatan: (
                      <>
                        Tautannya <strong>baru diterbitkan sekarang</strong> dan berlaku{' '}
                        {ujianMassalHari} hari. Dikirim satu per satu; yang gagal disebut namanya.
                      </>
                    ),
                    jalankan: () => {
                      setUjianMassalFor(null);
                      void kirimFormMassal(ids, ujianMassalHari, 'UJIAN');
                    },
                  });
                }}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                Kirim ke {ujianMassalFor.length} kandidat
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/**
       * Jendela kirim UNDANGAN INTERVIEW massal, dari tab Interview.
       *
       * Jadwalnya TIDAK disentuh di sini — yang dikirim jadwal yang sudah
       * tersimpan. Itulah alurnya: jadwalkan semua orang dulu satu per satu
       * (jamnya memang berbeda-beda), lalu kirim sekaligus.
       */}
      {undanganMassalFor && (
        <Modal
          tutup={() => setUndanganMassalFor(null)}
          label="Kirim undangan interview lewat email"
        >
          <div className="space-y-4 p-5">
            <h2 className="font-semibold text-slate-900">
              Kirim undangan interview ke {undanganMassalFor.length} kandidat?
            </h2>

            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              Yang dikirim adalah <strong>jadwal yang sudah tersimpan</strong> masing-masing orang.
              Jadwalnya <strong>tidak diubah</strong> — yang belum punya jadwal akan gagal, dan
              namanya disebutkan. <strong>Form kandidat ikut</strong> di dalam undangan yang sama.
            </p>

            {/* Alasannya perlu disebut supaya tidak dikira tombolnya rusak:
                mengirim ulang lewat jalur ini TIDAK menaikkan nomor revisi
                kalender, jadi kandidat yang jadwalnya tidak berubah tidak
                menerima surat berjudul "Perubahan Jadwal". */}
            <p className="text-xs text-slate-500">
              Kandidat yang undangannya sudah pernah terkirim akan menerimanya lagi sebagai
              perubahan jadwal. Yang belum, menerimanya sebagai undangan pertama.
            </p>

            <PeringatanMassalWa />

            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">
                Form kandidat bisa diisi berapa hari
              </span>
              <input
                type="number"
                min={1}
                max={90}
                value={undanganMassalHari}
                onChange={(e) => setUndanganMassalHari(Number(e.target.value))}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setUndanganMassalFor(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                disabled={massalBusy !== null}
                onClick={() => {
                  const ids = undanganMassalFor;
                  setTanyaKirim({
                    judul: `Kirim undangan interview ke ${ids.length} kandidat?`,
                    jenisSurat: 'undangan interview beserta tautan form kandidat',
                    penerima: items.filter((i) => ids.includes(i.id)).map(penerimaDari),
                    labelLanjut: 'Ya, kirim semua',
                    catatan: (
                      <>
                        Tautan formnya berlaku {undanganMassalHari} hari, dan{' '}
                        <strong>tautan form sebelumnya (kalau ada) akan mati</strong>. Dikirim satu
                        per satu; yang gagal disebut namanya.
                      </>
                    ),
                    jalankan: () => {
                      setUndanganMassalFor(null);
                      void kirimUndanganMassal(ids, undanganMassalHari);
                    },
                  });
                }}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                Kirim ke {undanganMassalFor.length} kandidat
              </button>
            </div>
          </div>
        </Modal>
      )}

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
                  setTanyaKirim({
                    judul: `Kirim tautan form ke ${ids.length} kandidat?`,
                    jenisSurat: 'tautan form screening',
                    penerima: items.filter((i) => ids.includes(i.id)).map(penerimaDari),
                    labelLanjut: 'Ya, terbitkan & kirim semua',
                    catatan: (
                      <>
                        Tautannya <strong>baru diterbitkan sekarang</strong> dan berlaku{' '}
                        {formMassalHari} hari. Naskah dan formnya dibaca dari lowongan
                        masing-masing.
                      </>
                    ),
                    jalankan: () => {
                      setFormMassalFor(null);
                      void kirimFormMassal(ids, formMassalHari);
                    },
                  });
                }}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                Kirim lewat email
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/**
       * SATU jendela penegasan untuk seluruh halaman ini.
       *
       * Digambar paling akhir supaya ia berada di atas jendela lain yang sedang
       * terbuka — sebagian tombol yang mengirim surat memang duduk di dalam
       * jendela (Kirim link tes, tindakan massal).
       */}
      {tanyaKirim && (
        <KonfirmasiKirim
          judul={tanyaKirim.judul}
          jenisSurat={tanyaKirim.jenisSurat}
          penerima={tanyaKirim.penerima}
          catatan={tanyaKirim.catatan}
          labelLanjut={tanyaKirim.labelLanjut}
          sedang={busy !== null || massalBusy !== null}
          onBatal={() => setTanyaKirim(null)}
          onLanjut={() => {
            const aksi = tanyaKirim.jalankan;
            setTanyaKirim(null);
            aksi();
          }}
        />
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
/**
 * Satu tombol pindah halaman.
 *
 * DUA bentuk, dan bedanya siapa yang mengerjakan:
 *
 *   tab kotak masuk → `<Link>`, karena barisnya harus diambil server. Bentuk
 *                     tautan membuat Next.js memuat halaman berikutnya lebih
 *                     dulu di latar begitu tetikus mendekat; `router.push()`
 *                     baru mulai memuat sesudah ditekan. (Pemuatan-dulu itu
 *                     mati di `npm run dev`.)
 *   tab lain        → tombol biasa. Barisnya sudah ada di browser, jadi memuat
 *                     ulang halaman cuma memperlambat tanpa menghemat apa pun.
 *
 * Yang MATI digambar sebagai `<span>`, bukan tautan yang tidak bisa ditekan:
 * tautan mati tetap bisa ditekan lewat papan ketik, dan yang menekannya
 * mendarat di halaman nol.
 */
/**
 * Tombol pindah halaman — SELALU berupa tautan (11 September 2026).
 *
 * Dulu bercabang: tautan di tab kotak masuk (halamannya di alamat), tombol di
 * tab lain (halamannya state browser). Sejak SELURUH tab mengambil barisnya
 * dari server, tidak ada lagi halaman yang berpindah tanpa alamat — jadi
 * cabangnya ikut dibuang.
 *
 * Bentuk tautan penting di sini: Next.js menyiapkan halaman berikutnya lebih
 * dulu begitu tetikus mendekat, sedangkan tombol baru mulai memuat sesudah
 * ditekan.
 *
 * `scroll={false}` supaya halaman tidak melompat ke atas tiap kali pindah —
 * yang sedang dibaca justru tabel di tengah layar.
 */
function TombolHalaman({
  ke,
  mati,
  alamat,
  children,
}: {
  ke: number;
  mati: boolean;
  alamat: string;
  children: React.ReactNode;
}) {
  const gaya =
    'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50';

  if (mati || ke < 1) {
    return (
      <span className={`${gaya} cursor-not-allowed opacity-40`} aria-disabled>
        {children}
      </span>
    );
  }

  return (
    <Link href={alamat} scroll={false} className={gaya}>
      {children}
    </Link>
  );
}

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
  lewat,
  setLewat,
  hasil,
  naskah,
  setNaskah,
  sedang,
  tutup,
  minta,
  terbitkan,
  bukaKembali,
  salin,
}: {
  it: LamaranItem;
  hari: number;
  setHari: (n: number) => void;
  /** Lewat mana tautannya dikirim setelah terbit. */
  lewat: 'EMAIL' | 'WA';
  setLewat: (v: 'EMAIL' | 'WA') => void;
  hasil: { id: string; link: string; berlakuSampai: string; email: HasilKirim | null } | null;
  naskah: string;
  setNaskah: (t: string) => void;
  sedang: boolean;
  tutup: () => void;
  /**
   * Penegasan sebelum tautannya dikirim lewat EMAIL.
   *
   * `null` berarti tidak perlu ditegaskan — itu jalur WhatsApp, tempat aplikasi
   * tidak mengirim apa pun. Dipisah dari `terbitkan` supaya panel ini tidak
   * perlu tahu apa-apa tentang bentuk jendelanya; ia cuma menyerahkan tindakan
   * yang ditunda.
   */
  minta: ((lanjut: () => void) => void) | null;
  terbitkan: () => void;
  /**
   * Memajukan masa berlaku tautan yang SUDAH ADA, tanpa menerbitkan yang baru.
   *
   * Dipisah dari `terbitkan` karena akibatnya berlawanan: menerbitkan ulang
   * MEMATIKAN tautan lama beserta isian yang sedang diketik kandidat, sedangkan
   * ini membiarkan tautan yang sudah dipegangnya tetap hidup.
   */
  bukaKembali: (tanggal: string) => void;
  salin: (teks: string) => void;
}) {
  const nomor = bacaNomor(it.phone);
  const [tanggalBuka, setTanggalBuka] = useState('');

  // Tautan yang ditangani panel ini SELALU ujian — lihat catatan pada tombol
  // pemanggilnya. Dibaca dari bidangnya sendiri, bukan dari `screening`, supaya
  // yang dibuka kembali tidak pernah tertukar dengan form kandidat.
  const lama = it.ujian;
  const kedaluwarsa =
    lama !== null && lama.status === 'MENUNGGU' && new Date(lama.expiresAt).getTime() <= Date.now();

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

          {lama && (
            <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Pelamar ini <strong>sudah pernah</strong> dikirimi tautan ujian. Menerbitkan yang
              baru <strong>mematikan tautan yang lama</strong> — kalau dia sedang mengisinya,
              isiannya hilang.
            </p>
          )}

          {/**
           * BUKA KEMBALI — memajukan tanggalnya tanpa tautan baru
           * (29 Agustus 2026).
           *
           * Ditawarkan di atas tombol Terbitkan, bukan di bawahnya, karena
           * inilah yang benar hampir setiap kali tautannya cuma kedaluwarsa:
           * kandidat sudah memegang tautannya, dan menerbitkan yang baru
           * memaksanya mencari pesan yang mana yang berlaku sekarang.
           *
           * Tanggalnya MUTLAK, bukan "+N hari" — sama seperti membuka kembali
           * sesi tes. HRD menjanjikan tanggal kepada orangnya; "tambah 7 hari"
           * menuntut dia menghitung sendiri dari batas lama yang tidak sedang
           * dilihatnya.
           */}
          {kedaluwarsa && (
            <div className="mt-3 rounded-xl border border-brand-300 bg-white p-3">
              <p className="text-sm font-semibold text-brand-800">
                Tautan lamanya cuma kedaluwarsa — bisa dihidupkan lagi
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Tautan yang sudah dipegang kandidat tetap berlaku; yang berubah cuma
                tanggalnya. <strong>Tidak ada pesan baru yang perlu dikirim</strong>, dan isian
                yang sedang diketiknya tidak hilang.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={tanggalBuka}
                  onChange={(e) => setTanggalBuka(e.target.value)}
                  aria-label="Berlaku sampai tanggal"
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
                />
                <button
                  onClick={() => bukaKembali(tanggalBuka)}
                  disabled={sedang || tanggalBuka === ''}
                  className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                >
                  Buka kembali sampai tanggal ini
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Kalau isinya memang harus berubah — pertanyaan ujiannya diperbarui —
                terbitkan tautan baru di bawah.
              </p>
            </div>
          )}

          {/**
           * PILIHAN SALURAN (29 Agustus 2026).
           *
           * Sebelumnya panel ini selalu berakhir di WhatsApp. Sekarang
           * ditanyakan lebih dulu, dan yang ditukar tetap disebutkan — email
           * tercatat (gagal kirim masuk "Surat belum terkirim"), WhatsApp
           * tidak tercatat sama sekali karena yang menekan kirim orang.
           */}
          <fieldset className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
            <legend className="px-1 text-xs font-semibold text-slate-700">Kirim lewat</legend>

            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="radio"
                name={`tautan-lewat-${it.id}`}
                checked={lewat === 'WA'}
                onChange={() => setLewat('WA')}
                className="mt-1 h-4 w-4 accent-brand-600"
              />
              <span>
                <strong>WhatsApp</strong> — naskahnya disiapkan, Anda yang menekan kirim.
                <span className="mt-0.5 block text-xs text-slate-500">
                  Tidak tercatat: aplikasi tidak pernah tahu pesannya sampai atau tidak.
                </span>
              </span>
            </label>

            <label
              className={`mt-2 flex items-start gap-2 text-sm ${
                it.applicantEmail ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
              }`}
            >
              <input
                type="radio"
                name={`tautan-lewat-${it.id}`}
                checked={lewat === 'EMAIL'}
                disabled={!it.applicantEmail}
                onChange={() => setLewat('EMAIL')}
                className="mt-1 h-4 w-4 accent-brand-600"
              />
              <span>
                <strong>Email</strong> — dikirim aplikasi sekarang juga ke {it.applicantEmail}.
                <span className="mt-0.5 block text-xs text-slate-500">
                  Tercatat: yang gagal masuk ke daftar “Surat belum terkirim” dan bisa dikirim
                  ulang dari sana.
                </span>
              </span>
            </label>
          </fieldset>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {/* Angka bebas, BUKAN daftar 3/7/14/30 lagi (29 Agustus 2026).
                Batas bawahnya 1 hari — HRD memang meminta tenggat sehari untuk
                ujian yang harus dikerjakan hari itu juga, dan daftar tetap
                memaksanya memilih tiga. Batas atas 90 tetap, sama dengan yang
                dijaga server. */}
            <label className="flex items-center gap-2 text-sm text-slate-700">
              Berlaku
              <input
                type="number"
                min={1}
                max={90}
                value={hari}
                onChange={(e) => setHari(Number(e.target.value))}
                aria-label="Masa berlaku tautan, dalam hari"
                className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
              />
              hari
            </label>
            <button
              onClick={() => (minta ? minta(terbitkan) : terbitkan())}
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
          {/* Kabar pengirimannya menyebut apa yang BENAR-BENAR terjadi, dan
              ketiga keadaannya berbeda arti — terkirim, gagal, dan "memang
              tidak dikirim aplikasi". Menyatukan yang ketiga dengan yang
              pertama membuat HRD mengira tautannya sudah berangkat. */}
          {hasil.email ? (
            hasil.email.terkirim ? (
              <p className="rounded-xl border border-brand-300 bg-white p-3 text-sm text-brand-800">
                Tautan diterbitkan dan <strong>sudah dikirim lewat email</strong> ke{' '}
                {it.applicantEmail}. Berlaku sampai {hasil.berlakuSampai}.
              </p>
            ) : (
              <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                Tautan diterbitkan, tetapi <strong>emailnya tidak terkirim</strong>:{' '}
                {hasil.email.alasan} Salin tautannya di bawah lalu kirim sendiri, atau kirim ulang
                dari{' '}
                <Link href="/hrd/surat" className="font-medium text-brand-700 underline">
                  Surat belum terkirim
                </Link>
                .
              </p>
            )
          ) : (
            <p className="text-sm font-medium text-brand-800">
              Tautan sudah diterbitkan, berlaku sampai {hasil.berlakuSampai}. Belum ada yang
              dikirim — langkah terakhir ada di WhatsApp Anda.
            </p>
          )}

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
 * Link psikotes yang baru terbit, siap dikirim lewat WhatsApp (29 Agustus 2026).
 *
 * Sengaja BUKAN `PanelWa` yang dipakai ulang: yang di sana melayani tautan
 * screening — panel yang bisa menerbitkan ulang, punya peringatan "tautan lama
 * mati", dan naskahnya bicara soal perjanjian. Di sini linknya sudah terbit
 * sebelum panel ini muncul, dan menerbitkan ulang bukan tindakan yang boleh
 * ditawarkan sambil lalu: link tes kedua untuk orang yang sama berarti dua
 * sesi, dan hasil yang tercatat di sesi yang salah.
 *
 * Kesamaannya cuma bentuk — kotak naskah, tombol salin, tombol buka WhatsApp —
 * dan menyatukan dua hal yang cuma sebentuk berarti tiap perubahan pada salah
 * satunya harus diperiksa terhadap yang lain.
 */
function PanelTesWa({
  hasil,
  setNaskah,
  tutup,
  salin,
}: {
  hasil: {
    id: string;
    link: string;
    berlakuSampai: string;
    naskah: string;
    nama: string | null;
    telepon: string;
  };
  setNaskah: (teks: string) => void;
  tutup: () => void;
  salin: (teks: string) => void;
}) {
  /**
   * Nomor dari yang DISALIN saat link dibuat — bukan dari baris tabel, yang
   * sudah pindah ke tab Psikotes begitu linknya terbit. Lihat catatan pada
   * state `tesHasil`.
   */
  const nomor = bacaNomor(hasil.telepon);

  return (
    <div className="space-y-4 p-5">
      <div>
        <h2 className="font-semibold text-slate-900">Link tes sudah dibuat</h2>
        <p className="mt-0.5 text-sm text-slate-600">
          {hasil.nama ?? '—'} · berlaku sampai {hasil.berlakuSampai}
        </p>
      </div>

      {/* Dikatakan terang-terangan, bukan disiratkan. HRD yang mengira
          aplikasi sudah mengirimkan sesuatu tidak akan menekan tombol
          terakhirnya, dan kandidatnya menunggu tautan yang tidak pernah
          berangkat. */}
      <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        <strong>Belum ada yang dikirim.</strong> Aplikasi tidak mengirimkan apa pun lewat
        WhatsApp — langkah terakhirnya ada di WhatsApp Anda, dan pengiriman ini{' '}
        <strong>tidak tercatat di mana pun</strong>. Kalau pesannya tidak sampai, tidak ada daftar
        yang bisa menyebutkannya.
      </p>

      <div>
        <label className="block text-xs uppercase tracking-wide text-slate-500">
          Naskah pesan (boleh disunting)
        </label>
        <textarea
          value={hasil.naskah}
          onChange={(e) => setNaskah(e.target.value)}
          rows={12}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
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
          Salin link
        </button>
      </div>

      {/* Kalimat lama "link ini tidak bisa ditampilkan lagi" DIBUANG
          (15 September 2026): sudah tidak benar sejak 7 September 2026, saat
          `rebuildCandidateLink()` dan tombol "Lihat link tes" hadir. Kalimat
          yang keliru membuat HRD menerbitkan link baru — yang MEMATIKAN link
          yang barusan dibuat — hanya karena jendelanya tertutup. */}
      <p className="text-xs text-slate-500">
        Jendela ini boleh ditutup — linknya masih bisa dilihat lagi lewat{' '}
        <strong>Lihat link tes</strong> di tab <strong>Psikotes</strong>.
      </p>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <button onClick={tutup} className="rounded-lg px-3 py-2 text-sm text-slate-500 underline">
          Tutup
        </button>
        {nomor.ok ? (
          // Tautan sungguhan, bukan window.open: pemblokir jendela sembulan
          // menghentikan yang kedua tanpa pemberitahuan, dan yang tampak rusak
          // adalah tombolnya.
          <a
            href={tautanWa(nomor.e164, hasil.naskah)}
            target="_blank"
            rel="noreferrer noopener"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            Buka WhatsApp ke {nomor.tampil} ↗
          </a>
        ) : (
          // Nomornya TIDAK ditebak — menebak berarti sesekali mengirim link tes
          // orang ini ke nomor orang lain, dan siapa pun yang memegangnya bisa
          // mengerjakan tesnya.
          <span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {nomor.alasan} Salin linknya lalu kirim sendiri.
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Peringatan tetap pada setiap jendela pengiriman massal (29 Agustus 2026).
 *
 * **Ditulis terang-terangan, bukan dihilangkan diam-diam.** Yang membaca layar
 * ini baru saja memakai tombol WhatsApp per orang di tab yang sama, jadi
 * pertanyaan "kenapa di sini tidak ada pilihan WhatsApp" pasti muncul — dan
 * layar yang tidak menjawabnya membuat orang mengira fiturnya rusak, lalu
 * mencari-carinya.
 *
 * Sebabnya bukan kemalasan: aplikasi ini tidak pernah mengirim WhatsApp
 * sendiri. Tombol kirim terakhirnya ditekan manusia, jadi "massal" di sana cuma
 * berarti membuka puluhan jendela WhatsApp sekaligus — dan itu cara paling
 * mudah mengirim tautan ke orang yang salah.
 *
 * Satu komponen, dipakai semua jendela massal: kalimat yang ditulis ulang di
 * tiap jendela suatu hari ada satu yang berbeda, dan yang berbeda di sini
 * adalah keterangan tentang hal yang tidak tercatat di mana pun.
 */
function PeringatanMassalWa() {
  return (
    <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <strong>Pengiriman massal hanya lewat email.</strong> WhatsApp tidak bisa diborong — tombol
      kirim terakhirnya ditekan orang, jadi “massal” di sana berarti membuka puluhan jendela
      sekaligus. Kalau ada satu-dua orang yang harus lewat WhatsApp, kirimkan lewat menu{' '}
      <strong>Tindakan</strong> di barisnya masing-masing.
      <span className="mt-1 block text-xs">
        Lewat email pengirimannya <strong>tercatat</strong>: yang gagal masuk ke “Surat belum
        terkirim” dan bisa dikirim ulang. Lewat WhatsApp tidak ada catatan sama sekali.
      </span>
    </p>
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

/** "10.32" menurut WIB — penanda "✓ dibuka" di kolom CV. */
function jamWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(iso))
    .replace(':', '.');
}

/** "10.32" kalau hari ini, "14 Sep 10.32" kalau lebih lama — menurut WIB. */
function waktuDibuka(iso: string): string {
  const hari = (d: Date) =>
    new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'short' }).format(d);
  const d = new Date(iso);
  if (hari(d) === hari(new Date())) return jamWib(iso);
  const tanggal = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
  }).format(d);
  return `${tanggal} ${jamWib(iso)}`;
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
      <span
        title={`${berkas.filename} — buka di sumbernya`}
        className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2 py-1 text-xs text-slate-500"
      >
        <span className="truncate">{berkas.filename}</span>
      </span>
    );
  }

  const alamat = `/api/hrd/lamaran/${lamaranId}/lampiran/${berkas.id}`;
  return (
    <span className="inline-flex max-w-full min-w-0 items-stretch overflow-hidden rounded-lg border border-slate-200">
      <a
        href={berkas.bisaDilihat ? `${alamat}?tampil=1` : alamat}
        target={berkas.bisaDilihat ? '_blank' : undefined}
        rel={berkas.bisaDilihat ? 'noreferrer noopener' : undefined}
        /* Nama UTUH beserta ukurannya ada di tooltip. Nama yang dipotong tidak
           berguna kalau tidak ada cara membaca sisanya — dan satu pelamar bisa
           mengirim beberapa berkas yang dua puluh huruf pertamanya sama. */
        title={`${berkas.filename} · ${ukuran(berkas.sizeBytes)} — ${
          berkas.bisaDilihat ? 'buka di tab baru' : 'unduh'
        }`}
        className="inline-flex min-w-0 items-center gap-1.5 px-2 py-1 text-xs text-slate-700 transition hover:bg-brand-50/60 hover:text-brand-700"
      >
        <span className="truncate">{berkas.filename}</span>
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

  /**
   * Buang pembuka yang lazim: "Lamaran Pekerjaan - Data Analyst", "CV - ...".
   *
   * `(?![a-z0-9])` menggantikan `\b` supaya **garis bawah** ikut terpotong:
   * `_` adalah huruf-kata bagi regex, jadi `\b` TIDAK ada di antara "Lamaran"
   * dan "_" — dan akibatnya "Lamaran_Data Analyst" dulu diusulkan apa adanya,
   * lengkap dengan kata "Lamaran" di depannya. Penjagaannya tetap sama: yang
   * diikuti huruf atau angka ("Lamaranku") tidak dipotong.
   */
  teks = teks.replace(
    /^(lamaran(\s+(pekerjaan|kerja))?|melamar(\s+(posisi|sebagai))?|application(\s+for)?|job\s+application|berkas\s+lamaran|cv)(?![a-z0-9])[\s:_–—-]*/i,
    '',
  );

  /**
   * Pola paling umum: "Posisi - Nama Pelamar". Ambil bagian sebelum pemisah.
   *
   * Yang BERSPASI dicoba lebih dulu, sama seperti `bacaSubjekLamaran()`: pada
   * "Data_Analyst - Ainur" pemisah sesungguhnya dikenali dari spasi di kedua
   * sisinya, jadi garis bawah di dalam posisinya tidak ikut memotong. Baru
   * kalau tidak ada pemisah berspasi sama sekali, garis bawah rapat dipakai —
   * itu bentuk "Lamaran_Posisi_Nama" yang sisanya tinggal "Posisi_Nama".
   */
  const berspasi = teks.split(/\s+[-–—|_]\s+/);
  const potong = berspasi.length > 1 ? berspasi[0] : (teks.split('_')[0] ?? '');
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
