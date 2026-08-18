import {
  AttemptStatus,
  HiringDecision,
  InterviewOutcome,
  OfferStatus,
  OnboardingStatus,
  SessionStatus,
} from '@prisma/client';

/**
 * Posisi satu kandidat di corong rekrutmen.
 *
 * Berdiri di berkasnya sendiri, terpisah dari `pipeline.ts`, karena fungsi ini
 * MURNI — tanpa database, tanpa env, tanpa I/O. Itulah yang membuat
 * `npm run cek:tahap` bisa mengujinya tanpa `.env` dan tanpa koneksi, prinsip
 * yang sama dengan engine scoring.
 *
 * SENGAJA TIDAK DISIMPAN sebagai kolom. Kalau disimpan, ia akan menyimpang dari
 * data yang menjadi dasarnya begitu ada satu jalur yang lupa memperbaruinya —
 * dan penyimpangan seperti itu tidak menimbulkan error, hanya angka yang salah.
 */
export type Tahap =
  | 'BELUM_MULAI'
  | 'TEST_BERJALAN'
  | 'TEST_SELESAI'
  | 'KEDALUWARSA'
  | 'DIBATALKAN'
  | 'GAGAL_TEST'
  | 'CADANGAN'
  | 'INTERVIEW'
  | 'INTERVIEW_ULANG'
  | 'GAGAL_INTERVIEW'
  | 'MANGKIR_INTERVIEW'
  | 'PENAWARAN'
  | 'PENAWARAN_DITOLAK'
  | 'PENAWARAN_DITARIK'
  | 'DITERIMA'
  | 'BERGABUNG'
  | 'BATAL_MASUK';

/** Bentuk minimum yang dibutuhkan `tahapRekrutmen()`. */
export type SesiUntukTahap = {
  status: SessionStatus;
  hiringDecision: HiringDecision | null;
  attempts: { status: AttemptStatus }[];
  progress: {
    interviewOutcome: InterviewOutcome | null;
    offerStatus: OfferStatus | null;
    onboardingStatus: OnboardingStatus | null;
  } | null;
};

/**
 * Dibaca dari tahap paling jauh ke tahap paling awal.
 *
 * Arahnya penting: kandidat yang sudah masuk kerja tetap punya sesi berstatus
 * COMPLETED dan keputusan INTERVIEW. Kalau dibaca dari awal, ia akan berhenti
 * di "sudah test" dan tidak pernah sampai ke "bergabung".
 */
export function tahapRekrutmen(sesi: SesiUntukTahap): Tahap {
  const p = sesi.progress;

  if (p?.onboardingStatus === OnboardingStatus.JOINED) return 'BERGABUNG';
  if (
    p?.onboardingStatus === OnboardingStatus.NO_SHOW ||
    p?.onboardingStatus === OnboardingStatus.CANCELLED
  ) {
    return 'BATAL_MASUK';
  }

  if (p?.offerStatus === OfferStatus.ACCEPTED) return 'DITERIMA';
  if (p?.offerStatus === OfferStatus.DECLINED) return 'PENAWARAN_DITOLAK';
  if (p?.offerStatus === OfferStatus.WITHDRAWN) return 'PENAWARAN_DITARIK';
  if (p?.offerStatus === OfferStatus.PREPARED || p?.offerStatus === OfferStatus.SENT) {
    return 'PENAWARAN';
  }

  if (p?.interviewOutcome === InterviewOutcome.FAILED) return 'GAGAL_INTERVIEW';
  if (p?.interviewOutcome === InterviewOutcome.NO_SHOW) return 'MANGKIR_INTERVIEW';
  if (p?.interviewOutcome === InterviewOutcome.NEXT_ROUND) return 'INTERVIEW_ULANG';
  // PASSED tanpa penawaran: sudah lolos, penawarannya belum disiapkan.
  if (p?.interviewOutcome === InterviewOutcome.PASSED) return 'INTERVIEW';

  if (sesi.hiringDecision === HiringDecision.INTERVIEW) return 'INTERVIEW';
  if (sesi.hiringDecision === HiringDecision.REJECTED) return 'GAGAL_TEST';
  if (sesi.hiringDecision === HiringDecision.RESERVE) return 'CADANGAN';

  // Sesi yang dibatalkan/kedaluwarsa diperiksa SETELAH keputusan: kandidat yang
  // sudah diputuskan lanjut tetap ada di corong walau masa berlaku linknya
  // sudah lewat — linknya memang tidak dibutuhkan lagi.
  if (sesi.status === SessionStatus.CANCELLED) return 'DIBATALKAN';
  if (sesi.status === SessionStatus.EXPIRED) return 'KEDALUWARSA';
  if (sesi.status === SessionStatus.COMPLETED) return 'TEST_SELESAI';
  if (sesi.attempts.some((a) => a.status !== AttemptStatus.NOT_STARTED)) return 'TEST_BERJALAN';
  return 'BELUM_MULAI';
}

/**
 * Tahap yang berarti orang ini sudah keluar dari proses, apa pun sebabnya.
 * Dipakai memisahkan "sedang berjalan" dari "sudah selesai" tanpa menulis ulang
 * daftarnya di tiap halaman.
 */
const TAHAP_SELESAI: ReadonlySet<Tahap> = new Set<Tahap>([
  'KEDALUWARSA',
  'DIBATALKAN',
  'GAGAL_TEST',
  'GAGAL_INTERVIEW',
  'MANGKIR_INTERVIEW',
  'PENAWARAN_DITOLAK',
  'PENAWARAN_DITARIK',
  'BERGABUNG',
  'BATAL_MASUK',
]);

export function tahapSudahSelesai(tahap: Tahap): boolean {
  return TAHAP_SELESAI.has(tahap);
}
