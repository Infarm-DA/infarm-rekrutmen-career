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
 * Alur gabung 9i (Tahap 7, 31 Oktober 2026) — tab "Psikotes & Tes teknis":
 *
 *   Belum dikirim · Terkirim · Dibuka · Mengerjakan psikotes ·
 *   Psikotes selesai, tes teknis belum · Selesai · Kedaluwarsa
 *
 * "Selesai" sesi gabung = psikotes DAN tes teknis (`sesiSelesai()` — keadaan
 * SIAP_DITINJAU). Chip penyaring tab ini memakai lencana yang SAMA
 * (`LENCANA_BERCHIP`, dihitung server lewat `lencanaPsikotesLamaran()`).
 */
import type { KeadaanBaris, LamaranUntukTab } from './tahap';
import { isAttemptFinished } from './attempt-status';

export type LencanaPsikotes =
  | 'BELUM_DIKIRIM'
  | 'TERKIRIM'
  | 'DIBUKA'
  | 'MENGERJAKAN'
  /** Alur gabung: semua psikotes selesai, tes teknis belum dijawab. */
  | 'PSIKOTES_SELESAI'
  | 'SELESAI'
  | 'KEDALUWARSA'
  | 'LINK_BARU_BELUM_DIKIRIM'
  | 'SURAT_TERTAHAN';

export type LencanaTautan = 'BELUM_DIKIRIM' | 'TERKIRIM' | 'DIJAWAB' | 'KEDALUWARSA' | 'SURAT_TERTAHAN';

export const LABEL_LENCANA: Record<LencanaPsikotes | LencanaTautan, string> = {
  BELUM_DIKIRIM: 'Belum dikirim',
  TERKIRIM: 'Terkirim',
  DIBUKA: 'Dibuka',
  MENGERJAKAN: 'Mengerjakan psikotes',
  PSIKOTES_SELESAI: 'Psikotes selesai, tes teknis belum',
  SELESAI: 'Selesai',
  KEDALUWARSA: 'Kedaluwarsa',
  LINK_BARU_BELUM_DIKIRIM: 'Link baru belum dikirim',
  DIJAWAB: 'Dijawab',
  SURAT_TERTAHAN: 'Surat tertahan · jatah habis',
};

/** Psikotes: keadaan baris + data diri + ada tes yang sudah dimulai (+ alur gabung). */
export function lencanaPsikotes(d: {
  keadaan: KeadaanBaris;
  dataDiriDiisi: boolean;
  tesDimulai: boolean;
  /** Sesi alur gabung: keadaan psikotes & tes teknisnya. Kosong = sesi lama. */
  gabung?: { adaPsikotes: boolean; psikotesSelesai: boolean; tesTeknis: 'TIDAK_ADA' | 'BELUM' | 'DIJAWAB' } | null;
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
    case 'SURAT_TERTAHAN':
      return 'SURAT_TERTAHAN';
    default:
      if (d.gabung && d.gabung.adaPsikotes && d.gabung.psikotesSelesai && d.gabung.tesTeknis === 'BELUM') {
        return 'PSIKOTES_SELESAI';
      }
      return d.tesDimulai ? 'MENGERJAKAN' : d.dataDiriDiisi ? 'DIBUKA' : 'TERKIRIM';
  }
}

/**
 * Lencana baris tab "Psikotes & Tes teknis" langsung dari bahan tab — SATU
 * penyusun untuk baris, chip penyaring (server), dan `cek:tahap`.
 */
export function lencanaPsikotesLamaran(l: LamaranUntukTab, keadaan: KeadaanBaris): LencanaPsikotes {
  const s = l.sesi;
  return lencanaPsikotes({
    keadaan,
    dataDiriDiisi: s?.dataDiri ?? false,
    tesDimulai: s?.attempts.some((a) => a.status !== 'NOT_STARTED') ?? false,
    gabung: s && s.alur === 'GABUNG'
      ? {
          adaPsikotes: s.attempts.length > 0,
          psikotesSelesai: s.attempts.every((a) => isAttemptFinished(a.status)),
          tesTeknis: l.ujian === null ? 'TIDAK_ADA' : l.ujian.status === 'MENUNGGU' ? 'BELUM' : 'DIJAWAB',
        }
      : null,
  });
}

/** Chip penyaring tab "Psikotes & Tes teknis" — urut seperti lencananya (9i jawaban 7). */
export const LENCANA_BERCHIP = [
  'BELUM_DIKIRIM',
  'TERKIRIM',
  'DIBUKA',
  'MENGERJAKAN',
  'PSIKOTES_SELESAI',
  'SELESAI',
  'KEDALUWARSA',
  'LINK_BARU_BELUM_DIKIRIM',
  'SURAT_TERTAHAN',
] as const satisfies readonly LencanaPsikotes[];

/** Tautan `/s/` (prescreening mode aplikasi, tes teknis). */
export function lencanaTautan(d: { keadaan: KeadaanBaris; dijawab: boolean }): LencanaTautan {
  if (d.keadaan === 'BELUM_DIKIRIM') return 'BELUM_DIKIRIM';
  if (d.keadaan === 'SURAT_TERTAHAN') return 'SURAT_TERTAHAN';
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
