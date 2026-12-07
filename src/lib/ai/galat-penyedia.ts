/**
 * Galat memanggil penyedia AI, dalam kalimat HRD (7 Desember 2026). MURNI.
 *
 * Adaptor WAJIB mengubah setiap kegagalan menjadi ini dan TIDAK membawa galat aslinya
 * (`cause`): galat mentah SDK/HTTP bisa memuat header permintaan — termasuk kunci API —
 * dan route mencatat galat yang tidak dikenal ke log server.
 */

import type { TokenDipakai } from './tarif';

export type JenisGalat = 'KUNCI' | 'IZIN' | 'SALDO' | 'MODEL' | 'DITOLAK' | 'HUBUNG' | 'MENOLAK_ISI' | 'TERPOTONG';

export const PESAN_GALAT: Record<JenisGalat, string> = {
  KUNCI: 'Kunci API salah. Ganti kunci di Pengaturan → AI.',
  IZIN: 'Kunci API ini tidak punya izin memakai model itu. Pilih model lain atau ganti kunci.',
  SALDO: 'Saldo/batas penyedia habis. Periksa saldo dan batas pemakaian di konsol penyedia, lalu coba lagi.',
  MODEL: 'Model tidak dikenal penyedia. Pilih model lain di Pengaturan → AI.',
  DITOLAK: 'Penyedia menolak permintaan ini. Coba model lain.',
  HUBUNG: 'Penyedia tidak bisa dihubungi, coba lagi.',
  MENOLAK_ISI: 'AI menolak menyusun ringkasan ini. Coba lagi atau pakai model lain.',
  TERPOTONG: 'Jawaban AI tidak lengkap. Coba lagi atau pakai model lain.',
};

export class GalatPenyedia extends Error {
  constructor(
    public readonly jenis: JenisGalat,
    /** Token yang sudah ditagih walau gagal (jawaban ditolak/terpotong) — tetap dihitung ke batas biaya. */
    public readonly token: TokenDipakai | null = null,
  ) {
    super(PESAN_GALAT[jenis]);
    this.name = 'GalatPenyedia';
  }
}

/** Status HTTP penyedia → jenis galat. `petunjuk` = kode/pesan galat, hanya untuk mengenali saldo habis. */
export function jenisDariStatus(status: number | undefined, petunjuk = ''): JenisGalat {
  if (status === 401) return 'KUNCI';
  if (status === 402 || status === 429) return 'SALDO';
  if (status === 400 && /credit balance|billing|insufficient_quota/i.test(petunjuk)) return 'SALDO';
  if (status === 403) return 'IZIN';
  if (status === 404) return 'MODEL';
  if (status === 408 || status === undefined || status >= 500) return 'HUBUNG';
  return 'DITOLAK';
}
