/**
 * Lencana keadaan baris di tab Lolos CV (prescreening mode aplikasi), Psikotes,
 * dan Tes teknis (keputusan HRD 30 Oktober 2026, 9h butir 6 + jawaban 4 & 9).
 *
 * MURNI — dipakai layar Progress rekrutmen, diuji `npm run cek:tahap`. Yang
 * menentukan TAB dan KEADAAN tetap `tahapLamaran()` / `keadaanBaris()`; modul ini
 * hanya memecah keadaan "di tangan kandidat" jadi tahap yang terbaca:
 *
 *   Psikotes   Belum dikirim · Terkirim · Dibuka · Mengerjakan · Selesai · Kedaluwarsa
 *   /s/        Belum dikirim · Terkirim · Dijawab · Kedaluwarsa
 *
 * "Dibuka" psikotes = kandidat sudah MENGISI DATA DIRI (9h jawaban 4) — halaman
 * yang sekadar diakses tidak dihitung, karena pemindai antivirus membuka tautan
 * otomatis. Tautan `/s/` tidak punya data diri, jadi belum punya "Dibuka" sama
 * sekali (jawaban 9): sampai tanda "mulai mengisi" dibangun, langsung Terkirim →
 * Dijawab. Akses halaman (`firstAccessAt`) TIDAK dipakai di sini.
 *
 * Alur gabung 9i menambah "Psikotes selesai, tes teknis belum" di sini juga.
 */
import type { KeadaanBaris } from './tahap';

export type LencanaPsikotes =
  | 'BELUM_DIKIRIM'
  | 'TERKIRIM'
  | 'DIBUKA'
  | 'MENGERJAKAN'
  | 'SELESAI'
  | 'KEDALUWARSA'
  | 'LINK_BARU_BELUM_DIKIRIM';

export type LencanaTautan = 'BELUM_DIKIRIM' | 'TERKIRIM' | 'DIJAWAB' | 'KEDALUWARSA';

export const LABEL_LENCANA: Record<LencanaPsikotes | LencanaTautan, string> = {
  BELUM_DIKIRIM: 'Belum dikirim',
  TERKIRIM: 'Terkirim',
  DIBUKA: 'Dibuka',
  MENGERJAKAN: 'Mengerjakan',
  SELESAI: 'Selesai',
  KEDALUWARSA: 'Kedaluwarsa',
  LINK_BARU_BELUM_DIKIRIM: 'Link baru belum dikirim',
  DIJAWAB: 'Dijawab',
};

/** Psikotes: keadaan baris + data diri + ada tes yang sudah dimulai. */
export function lencanaPsikotes(d: {
  keadaan: KeadaanBaris;
  dataDiriDiisi: boolean;
  tesDimulai: boolean;
}): LencanaPsikotes {
  switch (d.keadaan) {
    case 'BELUM_DIKIRIM':
      return 'BELUM_DIKIRIM';
    case 'KEDALUWARSA':
      return 'KEDALUWARSA';
    case 'SIAP_DITINJAU':
      return 'SELESAI';
    case 'LINK_BARU_BELUM_DIKIRIM':
      return 'LINK_BARU_BELUM_DIKIRIM';
    default:
      return d.tesDimulai ? 'MENGERJAKAN' : d.dataDiriDiisi ? 'DIBUKA' : 'TERKIRIM';
  }
}

/** Tautan `/s/` (prescreening mode aplikasi, tes teknis). */
export function lencanaTautan(d: { keadaan: KeadaanBaris; dijawab: boolean }): LencanaTautan {
  if (d.keadaan === 'BELUM_DIKIRIM') return 'BELUM_DIKIRIM';
  if (d.dijawab || d.keadaan === 'SIAP_DITINJAU') return 'DIJAWAB';
  if (d.keadaan === 'KEDALUWARSA') return 'KEDALUWARSA';
  return 'TERKIRIM';
}

/**
 * Kanal pengiriman yang tercatat: email TERKIRIM dan/atau WhatsApp yang dibuka HRD.
 * Kosong = tidak ada catatan (dikirim sebelum pencatatan kiriman ada, atau link
 * disalin lalu dikirim sendiri) — tidak ditebak.
 */
export function kanalKirim(d: { email: boolean; whatsapp: boolean }): string | null {
  if (d.email && d.whatsapp) return 'Email & WhatsApp';
  if (d.email) return 'Email';
  if (d.whatsapp) return 'WhatsApp';
  return null;
}
