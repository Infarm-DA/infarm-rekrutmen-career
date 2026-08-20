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
import type { Tahap, TabLamaran } from './tahap';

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
  PENDING_CALCULATION: { text: 'Belum dihitung', cls: 'bg-slate-100 text-slate-700' },
  CALCULATED: { text: 'Sudah dihitung, menunggu review', cls: 'bg-sky-100 text-sky-800' },
  CONFIRMED: { text: 'Dikonfirmasi benar', cls: 'bg-brand-100 text-brand-700' },
  // Nilai enum di database tetap FLAGGED_FOR_PSYCHOLOGIST — mengganti nama nilai
  // enum Postgres butuh migrasi dan memutus baris review yang sudah tercatat.
  // Yang diganti hanya tulisan di layar: peninjaunya adalah SPV HRD, yang memang
  // sarjana psikologi.
  FLAGGED_FOR_PSYCHOLOGIST: { text: 'Ditandai untuk SPV HRD', cls: 'bg-amber-100 text-amber-800' },
  CALCULATION_FAILED: { text: 'Perhitungan gagal', cls: 'bg-red-100 text-red-700' },
};

/**
 * Keputusan rekrutmen. Warnanya sengaja BUKAN warna status: "tidak lolos" bukan
 * kerusakan sistem, dan merah tetap disimpan untuk hal yang benar-benar salah.
 */
export const hiringDecisionLabel: Record<HiringDecision, { text: string; cls: string }> = {
  INTERVIEW: { text: 'Lanjut interview', cls: 'bg-brand-100 text-brand-700' },
  RESERVE: { text: 'Cadangan', cls: 'bg-sky-100 text-sky-800' },
  REJECTED: { text: 'Tidak lolos test', cls: 'bg-slate-200 text-slate-600' },
};

export const interviewOutcomeLabel: Record<InterviewOutcome, { text: string; cls: string }> = {
  PASSED: { text: 'Lolos interview', cls: 'bg-brand-100 text-brand-700' },
  NEXT_ROUND: { text: 'Perlu interview lanjutan', cls: 'bg-sky-100 text-sky-800' },
  FAILED: { text: 'Tidak lolos interview', cls: 'bg-slate-200 text-slate-600' },
  NO_SHOW: { text: 'Tidak hadir', cls: 'bg-amber-100 text-amber-800' },
};

export const offerStatusLabel: Record<OfferStatus, { text: string; cls: string }> = {
  PREPARED: { text: 'Penawaran disiapkan', cls: 'bg-slate-100 text-slate-700' },
  SENT: { text: 'Penawaran dikirim', cls: 'bg-sky-100 text-sky-800' },
  ACCEPTED: { text: 'Penawaran diterima', cls: 'bg-brand-100 text-brand-700' },
  DECLINED: { text: 'Penawaran ditolak', cls: 'bg-amber-100 text-amber-800' },
  WITHDRAWN: { text: 'Penawaran ditarik', cls: 'bg-slate-200 text-slate-600' },
};

export const offerDeclineReasonLabel: Record<OfferDeclineReason, string> = {
  SALARY: 'Gaji tidak sesuai',
  LOCATION: 'Lokasi kerja',
  OTHER_OFFER: 'Menerima tawaran lain',
  FAMILY: 'Alasan keluarga',
  ROLE_MISMATCH: 'Lingkup pekerjaan tidak sesuai',
  OTHER: 'Lainnya',
};

export const onboardingStatusLabel: Record<OnboardingStatus, { text: string; cls: string }> = {
  SCHEDULED: { text: 'Tanggal masuk disepakati', cls: 'bg-sky-100 text-sky-800' },
  JOINED: { text: 'Sudah bergabung', cls: 'bg-brand-100 text-brand-700' },
  NO_SHOW: { text: 'Tidak masuk di hari pertama', cls: 'bg-red-100 text-status-critical' },
  CANCELLED: { text: 'Batal sebelum masuk', cls: 'bg-slate-200 text-slate-600' },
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
  MENUNGGU_TINJAUAN: { text: 'Menunggu tinjauan HRD', cls: 'bg-sky-100 text-sky-800', urut: 0.2 },
  LOLOS_SCREENING: {
    text: 'Lolos screening — belum dibuatkan link',
    cls: 'bg-brand-100 text-brand-700',
    urut: 0.3,
  },

  BELUM_MULAI: { text: 'Belum mengerjakan', cls: 'bg-slate-100 text-slate-600', urut: 1 },
  TEST_BERJALAN: { text: 'Sedang test', cls: 'bg-amber-100 text-amber-800', urut: 2 },
  TEST_SELESAI: { text: 'Test selesai', cls: 'bg-sky-100 text-sky-800', urut: 3 },
  CADANGAN: { text: 'Cadangan', cls: 'bg-sky-100 text-sky-700', urut: 4 },
  INTERVIEW: { text: 'Tahap interview', cls: 'bg-brand-100 text-brand-700', urut: 5 },
  INTERVIEW_ULANG: { text: 'Interview lanjutan', cls: 'bg-brand-100 text-brand-700', urut: 6 },
  PENAWARAN: { text: 'Tahap penawaran', cls: 'bg-brand-100 text-brand-700', urut: 7 },
  DITERIMA: { text: 'Penawaran diterima', cls: 'bg-brand-200 text-brand-800', urut: 8 },
  BERGABUNG: { text: 'Bergabung', cls: 'bg-brand-600 text-white', urut: 9 },

  TIDAK_BERSEDIA: { text: 'Menyatakan tidak bersedia', cls: 'bg-amber-100 text-amber-800', urut: -0.1 },
  GAGAL_SCREENING: { text: 'Gugur setelah form screening', cls: 'bg-slate-200 text-slate-600', urut: -0.2 },
  SCREENING_KEDALUWARSA: {
    text: 'Tautan screening kedaluwarsa',
    cls: 'bg-slate-200 text-slate-500',
    urut: -0.3,
  },

  KEDALUWARSA: { text: 'Link kedaluwarsa', cls: 'bg-slate-200 text-slate-500', urut: -1 },
  DIBATALKAN: { text: 'Dibatalkan', cls: 'bg-slate-200 text-slate-500', urut: -2 },
  GAGAL_TEST: { text: 'Gugur setelah test', cls: 'bg-slate-200 text-slate-600', urut: -3 },
  GAGAL_INTERVIEW: { text: 'Gugur setelah interview', cls: 'bg-slate-200 text-slate-600', urut: -4 },
  MANGKIR_INTERVIEW: { text: 'Tidak hadir interview', cls: 'bg-amber-100 text-amber-800', urut: -5 },
  PENAWARAN_DITOLAK: { text: 'Menolak penawaran', cls: 'bg-amber-100 text-amber-800', urut: -6 },
  PENAWARAN_DITARIK: { text: 'Penawaran ditarik', cls: 'bg-slate-200 text-slate-600', urut: -7 },
  BATAL_MASUK: { text: 'Batal masuk kerja', cls: 'bg-red-100 text-status-critical', urut: -8 },
};

export const attemptStatusLabel: Record<AttemptStatus, string> = {
  NOT_STARTED: 'Belum dimulai',
  IN_PROGRESS: 'Sedang dikerjakan',
  SUBMITTED: 'Dikirim kandidat',
  AUTO_SUBMITTED: 'Terkirim otomatis (waktu habis)',
  EXPIRED: 'Waktu habis tanpa jawaban',
};

export const sessionStatusLabel: Record<SessionStatus, { text: string; cls: string }> = {
  PENDING: { text: 'Belum dibuka', cls: 'bg-slate-100 text-slate-600' },
  PROFILE_COMPLETED: { text: 'Data diri terisi', cls: 'bg-sky-100 text-sky-700' },
  IN_PROGRESS: { text: 'Sedang test', cls: 'bg-amber-100 text-amber-800' },
  COMPLETED: { text: 'Selesai', cls: 'bg-brand-100 text-brand-700' },
  EXPIRED: { text: 'Kedaluwarsa', cls: 'bg-red-100 text-red-700' },
  CANCELLED: { text: 'Dibatalkan', cls: 'bg-slate-200 text-slate-500' },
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
 * Tab pada halaman Lamaran masuk, beserta urutan tampilnya.
 *
 * `urut` mengikuti perjalanan satu lamaran, bukan abjad dan bukan jumlah isinya.
 * Tab yang menunggu HRD tidak diberi warna berbeda di sini — itu ditentukan
 * `tabMenungguHrd()`, supaya aturannya satu tempat dan bisa diuji.
 */
export const tabLamaranLabel: Record<TabLamaran, { text: string; urut: number }> = {
  BELUM_SCREENING: { text: 'Belum screening', urut: 1 },
  LOLOS_CV: { text: 'Lolos CV', urut: 2 },
  DIKIRIM_WA: { text: 'Dikirim WA', urut: 3 },
  FORM_MASUK: { text: 'Form masuk', urut: 4 },
  SIAP_TES: { text: 'Siap dikirim tes', urut: 5 },
  DIKIRIM_TES: { text: 'Dikirim tes', urut: 6 },
  TES_SELESAI: { text: 'Tes selesai', urut: 7 },
  SETELAH_TES: { text: 'Interview & sesudahnya', urut: 8 },
  CADANGAN: { text: 'Cadangan', urut: 9 },
  TUNDA: { text: 'Tunda', urut: 10 },
  TIDAK_LOLOS: { text: 'Tidak lolos', urut: 11 },
};
