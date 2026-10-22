/**
 * Batas waktu SMTP & aturan percobaan ulang (22 Oktober 2026, temuan uji F1/F2).
 * MURNI — diuji `npm run cek:surat`.
 *
 * Login ke kotak surat Infarm terukur 0,3–15,4 detik dari laptop, sementara
 * batas sambungan lama 15 detik: sebagian surat gagal "Connection timeout"
 * padahal servernya hidup. Batasnya dinaikkan, dan kegagalan SEBELUM surat
 * mulai dikirim diulang SEKALI.
 *
 * Yang diulang hanya fase SAMBUNG (TCP, TLS, salam 220, EHLO) dan LOGIN (AUTH).
 * Di fase KIRIM (MAIL FROM, RCPT TO, DATA, isi surat) TIDAK PERNAH diulang:
 * nodemailer menandai SEMUA timeout soket sebagai `CONN`, termasuk yang
 * terjadi sesudah DATA — server mungkin sudah menerima suratnya, dan mengulang
 * di sana berarti kandidat menerima surat dobel. Karena itu fasenya dicatat
 * sendiri oleh pengirim (`mailer.ts`), bukan dibaca dari galat.
 *
 * Anggarannya di bawah `maxDuration` 60 detik route pengirim surat: satu surat
 * paling lama `totalMs`, dan percobaan ulang hanya dimulai kalau waktu yang
 * terpakai masih ≤ `ulangSebelumMs`.
 */

export type FaseSmtp = 'SAMBUNG' | 'LOGIN' | 'KIRIM';

export const BATAS_SMTP = {
  /** TCP + TLS (port 465). Sebelumnya 15 detik. */
  sambungMs: 20_000,
  /** Menunggu salam 220. Sebelumnya 10 detik. */
  salamMs: 15_000,
  /** Diam di tengah percakapan. Tetap. */
  soketMs: 20_000,
  /** Satu surat, termasuk percobaan ulang — sambungan ditutup paksa sesudahnya. */
  totalMs: 45_000,
  /** Percobaan ulang hanya kalau waktu terpakai masih segini atau kurang. */
  ulangSebelumMs: 20_000,
} as const;

/** Kode galat nodemailer yang menandai gangguan SAMBUNGAN, bukan penolakan server. */
export const KODE_SEMENTARA = ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'EDNS', 'ETLS'] as const;

/**
 * Boleh diulang atau tidak. `percobaan` = nomor percobaan yang barusan gagal
 * (1 = yang pertama). `EAUTH` (password salah) dan penolakan server
 * (`EENVELOPE`, `EMESSAGE`, `EPROTOCOL`) tidak pernah diulang.
 */
export function bolehUlangSmtp(a: {
  fase: FaseSmtp;
  kode: string | undefined;
  terpakaiMs: number;
  percobaan: number;
}): boolean {
  if (a.percobaan !== 1) return false;
  if (a.fase === 'KIRIM') return false;
  if (!a.kode || !(KODE_SEMENTARA as readonly string[]).includes(a.kode)) return false;
  return a.terpakaiMs <= BATAS_SMTP.ulangSebelumMs;
}
