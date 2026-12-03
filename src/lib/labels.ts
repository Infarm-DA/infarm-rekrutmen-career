import { LABEL_TOLAK_TAWARAN_BAWAAN } from './alasan-aturan';
import type {
  AttemptStatus,
  HiringDecision,
  InterviewOutcome,
  OfferDeclineReason,
  OfferStatus,
  OnboardingStatus,
  ResultStatus,
  SessionStatus,
  UserRole,
} from '@prisma/client';
import type { KeadaanBaris, Tahap, TabLamaran } from './tahap';

/**
 * Terjemahan istilah teknis ke bahasa yang dipakai HRD sehari-hari.
 * Dikumpulkan di satu tempat supaya penyebutannya konsisten di semua halaman.
 */

export const scoreSetLabel: Record<string, string> = {
  GRAPH_I: 'Line P (Paling)',
  GRAPH_II: 'Line K (Kurang)',
  GRAPH_III: 'Line − (P dikurangi K)',
  MAIN: 'Skor utama',
};

export const scoreSetShort: Record<string, string> = {
  GRAPH_I: 'P',
  GRAPH_II: 'K',
  GRAPH_III: '−',
  MAIN: '—',
};

export const selectionLabel: Record<string, string> = {
  MOST: 'Paling',
  LEAST: 'Kurang',
  ANSWER: 'Jawaban',
};

export const resultStatusLabel: Record<ResultStatus, { text: string; cls: string }> = {
  PENDING_CALCULATION: { text: 'Belum dihitung', cls: 'bg-zinc-100 text-zinc-600' },
  CALCULATED: { text: 'Sudah dihitung, menunggu review', cls: 'bg-brand-100 text-brand-800' },
  CONFIRMED: { text: 'Dikonfirmasi benar', cls: 'bg-brand-100 text-brand-800' },
  // Nilai enum di database tetap FLAGGED_FOR_PSYCHOLOGIST — mengganti nama nilai
  // enum Postgres butuh migrasi dan memutus baris review yang sudah tercatat.
  // Yang diganti hanya tulisan di layar: peninjaunya adalah SPV HRD, yang memang
  // sarjana psikologi.
  FLAGGED_FOR_PSYCHOLOGIST: { text: 'Ditandai untuk SPV HRD', cls: 'bg-amber-100 text-amber-800' },
  CALCULATION_FAILED: { text: 'Perhitungan gagal', cls: 'bg-rose-100 text-rose-700' },
};

/**
 * Keputusan rekrutmen. Warnanya sengaja BUKAN warna status: "tidak lolos" bukan
 * kerusakan sistem, dan merah tetap disimpan untuk hal yang benar-benar salah.
 */
export const hiringDecisionLabel: Record<HiringDecision, { text: string; cls: string }> = {
  INTERVIEW: { text: 'Lanjut interview', cls: 'bg-brand-100 text-brand-800' },
  RESERVE: { text: 'Cadangan', cls: 'bg-amber-300 text-amber-950' },
  REJECTED: { text: 'Tidak lolos test', cls: 'bg-zinc-100 text-zinc-600' },
};

export const interviewOutcomeLabel: Record<InterviewOutcome, { text: string; cls: string }> = {
  PASSED: { text: 'Lolos interview', cls: 'bg-brand-100 text-brand-800' },
  NEXT_ROUND: { text: 'Perlu interview lanjutan', cls: 'bg-zinc-100 text-zinc-600' },
  FAILED: { text: 'Tidak lolos interview', cls: 'bg-zinc-100 text-zinc-600' },
  NO_SHOW: { text: 'Tidak hadir', cls: 'bg-amber-100 text-amber-800' },
};

export const offerStatusLabel: Record<OfferStatus, { text: string; cls: string }> = {
  PREPARED: { text: 'Penawaran disiapkan', cls: 'bg-zinc-100 text-zinc-600' },
  SENT: { text: 'Penawaran dikirim', cls: 'bg-zinc-100 text-zinc-600' },
  ACCEPTED: { text: 'Penawaran diterima', cls: 'bg-brand-100 text-brand-800' },
  DECLINED: { text: 'Penawaran ditolak', cls: 'bg-amber-100 text-amber-800' },
  WITHDRAWN: { text: 'Penawaran ditarik', cls: 'bg-zinc-100 text-zinc-600' },
};

/**
 * Label BAWAAN menolak tawaran. Sejak 3 Desember 2026 yang tampil di layar dibaca
 * dari Pengaturan → Alasan (`labelAlasan(daftar, 'TOLAK_TAWARAN', kode)`); satu
 * sumber teks: `LABEL_TOLAK_TAWARAN_BAWAAN` di `alasan-aturan.ts`.
 */
export const offerDeclineReasonLabel = LABEL_TOLAK_TAWARAN_BAWAAN as Record<OfferDeclineReason, string>;

export const onboardingStatusLabel: Record<OnboardingStatus, { text: string; cls: string }> = {
  SCHEDULED: { text: 'Tanggal masuk disepakati', cls: 'bg-zinc-100 text-zinc-600' },
  JOINED: { text: 'Sudah bergabung', cls: 'bg-brand-100 text-brand-800' },
  NO_SHOW: { text: 'Tidak masuk di hari pertama', cls: 'bg-rose-100 text-rose-700' },
  CANCELLED: { text: 'Batal sebelum masuk', cls: 'bg-zinc-100 text-zinc-600' },
};

/**
 * Tahap kandidat di corong rekrutmen — satu lencana yang menggantikan membaca
 * empat kolom sekaligus.
 *
 * `urut` dipakai mengurutkan dan mengelompokkan, bukan untuk ditampilkan. Yang
 * bernilai negatif berarti orangnya sudah keluar dari proses; ia sengaja tidak
 * ikut naik di daftar "sedang berjalan".
 */
export const tahapLabel: Record<Tahap, { text: string; cls: string; urut: number }> = {
  // Sebelum sesi tes ada. Urutannya negatif kecil supaya mendahului
  // BELUM_MULAI — bukan karena sudah keluar dari proses.
  MENUNGGU_PERSETUJUAN: {
    text: 'Menunggu persetujuan',
    cls: 'bg-amber-100 text-amber-800',
    urut: 0.1,
  },
  MENUNGGU_TINJAUAN: { text: 'Menunggu tinjauan HRD', cls: 'bg-brand-100 text-brand-800', urut: 0.2 },
  LOLOS_SCREENING: {
    text: 'Lolos screening, belum dibuatkan link',
    cls: 'bg-brand-100 text-brand-800',
    urut: 0.3,
  },

  BELUM_MULAI: { text: 'Belum mengerjakan', cls: 'bg-zinc-100 text-zinc-600', urut: 1 },
  TEST_BERJALAN: { text: 'Sedang test', cls: 'bg-amber-100 text-amber-800', urut: 2 },
  TEST_SELESAI: { text: 'Test selesai', cls: 'bg-brand-100 text-brand-800', urut: 3 },
  CADANGAN: { text: 'Cadangan', cls: 'bg-amber-300 text-amber-950', urut: 4 },
  INTERVIEW: { text: 'Tahap interview', cls: 'bg-brand-100 text-brand-800', urut: 5 },
  INTERVIEW_ULANG: { text: 'Interview lanjutan', cls: 'bg-brand-100 text-brand-800', urut: 6 },
  PENAWARAN: { text: 'Tahap penawaran', cls: 'bg-brand-100 text-brand-800', urut: 7 },
  DITERIMA: { text: 'Penawaran diterima', cls: 'bg-brand-200 text-brand-800', urut: 8 },
  BERGABUNG: { text: 'Bergabung', cls: 'bg-brand-600 text-white', urut: 9 },

  TIDAK_BERSEDIA: { text: 'Menyatakan tidak bersedia', cls: 'bg-amber-100 text-amber-800', urut: -0.1 },
  GAGAL_SCREENING: { text: 'Gugur setelah form screening', cls: 'bg-zinc-100 text-zinc-600', urut: -0.2 },
  SCREENING_KEDALUWARSA: {
    text: 'Link screening kedaluwarsa',
    cls: 'bg-zinc-100 text-zinc-600',
    urut: -0.3,
  },

  KEDALUWARSA: { text: 'Link kedaluwarsa', cls: 'bg-zinc-100 text-zinc-600', urut: -1 },
  DIBATALKAN: { text: 'Dibatalkan', cls: 'bg-zinc-100 text-zinc-600', urut: -2 },
  GAGAL_TEST: { text: 'Gugur setelah test', cls: 'bg-zinc-100 text-zinc-600', urut: -3 },
  GAGAL_INTERVIEW: { text: 'Gugur setelah interview', cls: 'bg-zinc-100 text-zinc-600', urut: -4 },
  MANGKIR_INTERVIEW: { text: 'Tidak hadir interview', cls: 'bg-amber-100 text-amber-800', urut: -5 },
  PENAWARAN_DITOLAK: { text: 'Menolak penawaran', cls: 'bg-amber-100 text-amber-800', urut: -6 },
  PENAWARAN_DITARIK: { text: 'Penawaran ditarik', cls: 'bg-zinc-100 text-zinc-600', urut: -7 },
  BATAL_MASUK: { text: 'Batal masuk kerja', cls: 'bg-rose-100 text-rose-700', urut: -8 },
};

export const attemptStatusLabel: Record<AttemptStatus, string> = {
  NOT_STARTED: 'Belum dimulai',
  IN_PROGRESS: 'Sedang dikerjakan',
  SUBMITTED: 'Dikirim kandidat',
  AUTO_SUBMITTED: 'Terkirim otomatis (waktu habis)',
  EXPIRED: 'Waktu habis tanpa jawaban',
};

export const sessionStatusLabel: Record<SessionStatus, { text: string; cls: string }> = {
  PENDING: { text: 'Belum dibuka', cls: 'bg-zinc-100 text-zinc-600' },
  PROFILE_COMPLETED: { text: 'Data diri terisi', cls: 'bg-zinc-100 text-zinc-600' },
  IN_PROGRESS: { text: 'Sedang test', cls: 'bg-amber-100 text-amber-800' },
  COMPLETED: { text: 'Selesai', cls: 'bg-brand-100 text-brand-800' },
  EXPIRED: { text: 'Kedaluwarsa', cls: 'bg-rose-100 text-rose-700' },
  CANCELLED: { text: 'Dibatalkan', cls: 'bg-zinc-100 text-zinc-600' },
};

export const roleLabel: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  HRD: 'HRD',
};

/** Angka gaya Indonesia dengan tanda + untuk nilai positif. */
export function signedNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return `${value > 0 ? '+' : ''}${value.toLocaleString('id-ID')}`;
}

/** Rupiah tanpa desimal — nominal gaji tidak pernah punya sen. */
export function formatRupiah(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined) return '—';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(nilai);
}

/** Tanggal saja, untuk kolom @db.Date yang memang tidak punya jam. */
export function formatTanggal(d: Date | null | undefined): string {
  if (!d) return '—';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(d);
}

export function formatDateTime(d: Date, withSeconds = false): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: withSeconds ? 'medium' : 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

/**
 * Tab pada halaman Progress rekrutmen, beserta urutan tampilnya.
 *
 * `urut` mengikuti perjalanan satu lamaran, bukan abjad dan bukan jumlah isinya.
 * Tab yang menunggu HRD tidak diberi warna berbeda di sini — itu ditentukan
 * `tabMenungguHrd()`, supaya aturannya satu tempat dan bisa diuji.
 *
 * `keterangan` muncul sebagai satu kalimat di bawah bilah tab: apa arti tab
 * yang sedang dibuka, dan apa tindakan yang diharapkan di sana. Dengan lima
 * belas tab, judul dua kata saja tidak cukup — "Form masuk" dan "Form offering"
 * berjajar dan bedanya tidak terbaca dari namanya.
 */
export const tabLamaranLabel: Record<
  TabLamaran,
  { text: string; urut: number; keterangan: string }
> = {
  /**
   * "Belum screening" berganti LABEL jadi **Inbox** (20 Oktober 2026, keputusan
   * HRD bagian 1). Kunci `BELUM_SCREENING`, nilai enum, dan alamat tetap —
   * menggantinya memutus alamat yang sudah disalin orang dan tidak ada yang
   * didapat dari itu.
   */
  BELUM_SCREENING: {
    text: 'Inbox',
    urut: 1,
    keterangan:
      'Lamaran yang CV-nya belum diputuskan. Posisinya dipilih saat dipindah ke Lolos CV.',
  },
  LOLOS_CV: {
    text: 'Lolos CV',
    urut: 2,
    keterangan:
      // T079: tidak semua lowongan ber-SoW.
      'Kirim prescreening dari sini. Lewat aplikasi: tinjau jawabannya dulu. Lewat WhatsApp: putuskan langsung dari barisnya. Tombol “Loloskan ke Psikotes” hanya memindahkan kandidat ke tab Psikotes, belum mengirim link apa pun.',
  },
  // Satu tab untuk alur gabung (9i butir 5, Tahap 7). Kunci tetap PSIKOTES.
  PSIKOTES: {
    text: 'Psikotes & Tes teknis',
    urut: 3,
    keterangan:
      'Satu link untuk data diri, psikotes, dan tes teknis. Keputusan diambil setelah psikotes dan tes teknis selesai.',
  },
  // Alur lama saja (9i Tahap 7): tab ini hanya digambar selama masih ada isinya.
  TES_TEKNIS: {
    text: 'Tes teknis (alur lama)',
    urut: 4,
    keterangan:
      'Lolos psikotes. Kirim link tes teknisnya dari sini. Yang sudah selesai ada di atas.',
  },
  INTERVIEW: {
    // "Interview" saja (20 Oktober 2026, keputusan HRD bagian 1) — form data
    // diri tetap ikut undangan interview, tapi bukan lagi yang membedakan tab.
    text: 'Interview',
    urut: 5,
    keterangan:
      // Teks mockup 9j papan 1 — tab Interview & Hasil interview digabung.
      'Atur jadwal, kirim undangan ke kandidat & penilai, lalu putuskan setelah interview. Penilaian user hanya bahan bacaan. Anda boleh memutuskan kapan saja.',
  },
  OFFERING: {
    text: 'Offering',
    urut: 7,
    keterangan:
      'Penawaran sudah disiapkan atau dikirim. Yang sudah diterima tinggal dicatat tanggal masuk kerjanya.',
  },
  BERGABUNG: {
    text: 'Bergabung',
    urut: 8,
    keterangan: 'Sudah masuk kerja. Perjalanannya selesai.',
  },

  // ---- Yang sudah berhenti: di belakang satu tombol, tidak berjajar di bilah ----
  CADANGAN: {
    text: 'Cadangan',
    urut: 9,
    // Sejak 29 Agustus 2026 tab ini juga menampung yang DITUNDA di tahap CV —
    // tab "Tunda" tersendiri dibuang. Keterangannya menyebut keduanya, supaya
    // yang membukanya tidak mengira isinya cuma pembanding setelah tes.
    keterangan:
      'Ditahan di tahap mana pun, belum ditutup. Bisa dikembalikan kapan saja lewat “Batalkan cadangan” di menu ⋯.',
  },
  MENGUNDURKAN_DIRI: {
    text: 'Mengundurkan diri',
    urut: 10,
    keterangan:
      'Kandidat yang mundur di tahap mana pun, termasuk yang menolak penawaran. Tahapnya tertulis di tiap baris.',
  },
  TIDAK_LOLOS: {
    text: 'Tidak lolos',
    urut: 11,
    keterangan: 'Sudah ditutup, gugur di tahap mana pun. Sebab gugurnya tertulis di tiap baris.',
  },
};

/**
 * Keterangan keadaan di tiap baris tabel.
 *
 * Inilah yang menggantikan tab-tab yang digabung (29 Agustus 2026): bedanya
 * "sudah dikirimkan link" dan "selesai" tidak hilang, ia cuma pindah dari nama
 * tab ke kolom di barisnya sendiri.
 *
 * `TERTUTUP` sengaja tanpa tulisan — di tab yang memang sudah berhenti, lencana
 * "tertutup" pada tiap baris cuma mengulang judul tabnya.
 */
export const keadaanBarisLabel: Record<KeadaanBaris, { text: string; cls: string } | null> = {
  BELUM_DIKIRIM: { text: 'Belum dikirim', cls: 'bg-amber-100 text-amber-800' },
  MENUNGGU_KANDIDAT: { text: 'Sudah dikirimkan link', cls: 'bg-zinc-100 text-zinc-600' },
  MENUNGGU_WA: { text: 'Dikirim lewat WA · menunggu jawaban', cls: 'bg-zinc-100 text-zinc-600' },
  SIAP_DITINJAU: { text: 'Selesai', cls: 'bg-brand-100 text-brand-800' },
  TERJADWAL: { text: 'Terjadwal', cls: 'bg-daun-100 text-daun-800' },
  // Tab Interview gabungan (9j). Sejak 5 November 2026 (keputusan pemilik) warna
  // mockup: Perlu keputusan BIRU (pengecualian tertulis atas larangan biru),
  // Tidak hadir BATA.
  BELUM_DIJADWALKAN: { text: 'Belum dijadwalkan', cls: 'bg-amber-100 text-amber-800' },
  PERLU_KEPUTUSAN: { text: 'Perlu keputusan', cls: 'bg-biru-100 text-biru-800' },
  TIDAK_HADIR: { text: 'Tidak hadir', cls: 'bg-bata-100 text-bata-800' },
  PERLU_TINDAKAN: { text: 'Perlu ditindaklanjuti', cls: 'bg-amber-100 text-amber-800' },
  KEDALUWARSA: { text: 'Kedaluwarsa', cls: 'bg-rose-100 text-rose-700' },
  LINK_BARU_BELUM_DIKIRIM: { text: 'Link baru belum dikirim', cls: 'bg-rose-100 text-rose-700' },
  SURAT_TERTAHAN: { text: 'Surat tertahan · jatah habis', cls: 'bg-amber-100 text-amber-800' },
  TERTUTUP: null,
};

/** Tanggal WIB berbentuk dd/mm/yyyy (aturan teks layar, November 2026). */
export function formatTanggalAngka(d: Date | string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(d));
}
