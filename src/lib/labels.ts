import type { AttemptStatus, ResultStatus, SessionStatus, UserRole } from '@prisma/client';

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
  FLAGGED_FOR_PSYCHOLOGIST: { text: 'Ditandai untuk psikolog', cls: 'bg-violet-100 text-violet-800' },
  CALCULATION_FAILED: { text: 'Perhitungan gagal', cls: 'bg-red-100 text-red-700' },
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

export function formatDateTime(d: Date, withSeconds = false): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: withSeconds ? 'medium' : 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}
