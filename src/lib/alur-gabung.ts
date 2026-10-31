import { AttemptStatus, SessionStatus } from '@prisma/client';
import { isAttemptFinished } from './attempt-status';
import { KUNCI_DATA_DIRI } from './info-tes-kandidat';

/**
 * Alur gabung psikotes + tes teknis (9i, keputusan HRD 30–31 Oktober 2026).
 *
 * Satu link `/t/` untuk keduanya: data diri (sekali) → psikotes → tes teknis. Tes
 * teknis TERKUNCI sampai semua tes psikotes selesai — dijaga SERVER lewat
 * `gerbangTesTeknis()`, bukan cuma tampilan. Satu masa berlaku: milik sesi.
 *
 * Penyimpanannya tetap terpisah: psikotes di `test_attempts`, tes teknis di
 * `screening_submissions` jenis UJIAN yang `test_session_id`-nya menunjuk sesi ini
 * (tanpa token sendiri — tidak bisa dibuka lewat `/s/`).
 *
 * MURNI — dipakai halaman kandidat, route, dan `cek:sesi`.
 */

/** Nilai `test_sessions.alur` untuk sesi alur baru. NULL = sesi lama. */
export const ALUR_GABUNG = 'GABUNG';

export function alurGabung(sesi: { alur: string | null }): boolean {
  return sesi.alur === ALUR_GABUNG;
}

/** Semua tes psikotes selesai — termasuk yang waktunya habis. Tanpa tes = selesai. */
export function psikotesSelesaiSemua(attempts: readonly { status: AttemptStatus }[]): boolean {
  return attempts.every((a) => isAttemptFinished(a.status));
}

/**
 * Sesi SELESAI (status COMPLETED) — untuk sesi gabung baru kalau psikotes selesai
 * DAN tes teknisnya sudah dijawab. Sebelum itu sesinya tetap terbuka, supaya
 * kandidat masih bisa masuk lewat link yang sama untuk mengerjakan tes teknis.
 *
 * Sesi lama (dan sesi gabung tanpa tes teknis) tetap aturan lama: semua attempt
 * selesai, dan minimal satu attempt.
 */
export function sesiSelesai(d: {
  gabung: boolean;
  attempts: readonly { status: AttemptStatus }[];
  /** Tautan tes teknis milik sesi ini; null = tidak ada. */
  tesTeknis: { dijawab: boolean } | null;
}): boolean {
  if (d.gabung && d.tesTeknis) return psikotesSelesaiSemua(d.attempts) && d.tesTeknis.dijawab;
  return d.attempts.length > 0 && psikotesSelesaiSemua(d.attempts);
}

export type TolakTesTeknis =
  | 'TIDAK_ADA'
  | 'BELUM_DATA_DIRI'
  | 'PSIKOTES_BELUM_SELESAI'
  | 'SUDAH_DIJAWAB'
  | 'KEDALUWARSA'
  | 'DIBATALKAN';

/**
 * Gerbang halaman & route tes teknis (9i butir 2–3). Urutannya disengaja: yang
 * tidak bisa diperbaiki kandidat lebih dulu. Masa berlakunya MILIK SESI (satu
 * masa berlaku), bukan kolom `expiresAt` tautannya.
 */
export function gerbangTesTeknis(d: {
  sesiStatus: SessionStatus;
  sesiExpiresAt: Date;
  dataDiri: boolean;
  attempts: readonly { status: AttemptStatus }[];
  tautan: { dijawab: boolean } | null;
  sekarang: Date;
}): { boleh: true } | { boleh: false; alasan: TolakTesTeknis } {
  if (!d.tautan) return { boleh: false, alasan: 'TIDAK_ADA' };
  if (d.sesiStatus === SessionStatus.CANCELLED) return { boleh: false, alasan: 'DIBATALKAN' };
  if (d.tautan.dijawab) return { boleh: false, alasan: 'SUDAH_DIJAWAB' };
  if (d.sesiStatus === SessionStatus.EXPIRED || d.sesiExpiresAt.getTime() <= d.sekarang.getTime()) {
    return { boleh: false, alasan: 'KEDALUWARSA' };
  }
  if (!d.dataDiri) return { boleh: false, alasan: 'BELUM_DATA_DIRI' };
  if (!psikotesSelesaiSemua(d.attempts)) return { boleh: false, alasan: 'PSIKOTES_BELUM_SELESAI' };
  return { boleh: true };
}

export const PESAN_TOLAK_TES_TEKNIS: Record<TolakTesTeknis, string> = {
  TIDAK_ADA: 'Tidak ada tes teknis untuk link ini.',
  // Disamakan dengan baris tes lain di daftar tes (9i butir 27).
  BELUM_DATA_DIRI: KUNCI_DATA_DIRI,
  PSIKOTES_BELUM_SELESAI: 'Tes teknis terbuka setelah semua tes sebelumnya selesai.',
  SUDAH_DIJAWAB: 'Tes teknis sudah dikirim. Terima kasih.',
  KEDALUWARSA: 'Masa berlaku link ini sudah habis. Hubungi tim rekrutmen kalau Anda masih ingin melanjutkan.',
  DIBATALKAN: 'Link ini sudah tidak berlaku.',
};

/**
 * Keterangan di daftar tes saat tes teknis terbuka (9i butir 19). TANPA tanggal
 * (31 Oktober 2026, keputusan user): email menyebut "24 jam" berapa pun masa
 * berlaku sebenarnya, jadi tanggal di layar kandidat akan membantahnya.
 */
export function keteranganTesTeknis(): string {
  return 'Satu tes lagi: Tes teknis. Selesaikan sebelum masa berlaku link habis.';
}

/** Pesan kunci keputusan sesi gabung (9i butir 17). */
export const PESAN_TES_TEKNIS_BELUM = 'Tes teknis belum dikerjakan.';

/**
 * Isian baku tes teknis diisi SERVER dari data diri dan lowongan sesi (9i butir 2:
 * tes teknis tidak menanyakan nama/email lagi). Bentuknya sama dengan isian yang
 * diketik kandidat di `/s/`, jadi diperiksa `periksaIsianKandidat()` yang sama.
 */
export function isianBakuDariDataDiri(d: {
  nama: string | null;
  email: string | null;
  jabatan: string | null;
  posisi: string | null;
}): { nama: string; email: string; jabatan: string; posisi: string } {
  return {
    nama: d.nama?.trim() ?? '',
    email: d.email?.trim().toLowerCase() ?? '',
    jabatan: d.jabatan?.trim() ?? '',
    posisi: d.posisi?.trim() ?? '',
  };
}
