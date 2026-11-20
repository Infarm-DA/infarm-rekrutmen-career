/**
 * Sebab surat gagal dalam kalimat Indonesia (T004, 18 November 2026).
 *
 * Galat SMTP disimpan APA ADANYA (`mail_delivery`, log server) — itu jejak
 * teknis yang dibutuhkan saat menelusuri. Yang diterjemahkan cuma yang dibaca
 * HRD di layar: "550 5.1.1 … User unknown" berarti alamatnya tidak ada, dan
 * HRD tidak perlu tahu kode itu untuk bertindak. Galat aslinya tetap bisa
 * dibuka di "Rincian teknis". Murni, diuji `npm run cek:surat`.
 *
 * Alasan yang memang ditulis aplikasi dalam bahasa Indonesia (SMTP belum
 * diatur, jatah habis, lingkungan uji) diteruskan apa adanya: penerjemahan
 * hanya untuk `sebab === 'GAGAL'`.
 */
export const SEBAB_SURAT = {
  PENUH: 'Kotak masuk penerima penuh.',
  TIDAK_ADA: 'Alamat email tidak ditemukan.',
  TAK_TERHUBUNG: 'Server email tidak bisa dihubungi.',
  SIBUK: 'Server email sedang sibuk. Coba lagi nanti.',
  DITOLAK: 'Server email menolak surat ini.',
  /** A8: tujuan di luar daftar izin kirim langsung STAGING — tidak ada server yang disambungi. */
  DITAHAN_UJI: 'Ditahan (staging).',
} as const;

export function sebabSuratGagal(
  alasan: string | null | undefined,
  sebab?: string | null,
): { ringkas: string; teknis: string | null } {
  const mentah = (alasan ?? '').trim();
  // Ditahan staging: labelnya tetap, kalimat aplikasinya (siapa ditahan, daftar
  // izin yang berlaku) ditampilkan sebagai rinciannya — bukan galat SMTP.
  if (sebab === 'DITAHAN_UJI') return { ringkas: SEBAB_SURAT.DITAHAN_UJI, teknis: mentah || null };
  if (sebab && sebab !== 'GAGAL') return { ringkas: mentah || SEBAB_SURAT.DITOLAK, teknis: null };
  if (!mentah) return { ringkas: SEBAB_SURAT.DITOLAK, teknis: null };
  const ke = (ringkas: string) => ({ ringkas, teknis: mentah });
  if (/\b552\b|5\.2\.2|quota|mailbox (is )?full|over ?quota/i.test(mentah)) return ke(SEBAB_SURAT.PENUH);
  if (/\b55[013]\b|5\.1\.[0-9]|user unknown|does not exist|no such user|recipient (address )?rejected|mailbox unavailable|invalid recipient/i.test(mentah)) {
    return ke(SEBAB_SURAT.TIDAK_ADA);
  }
  if (/ECONNREFUSED|ETIMEDOUT|ENOTFOUND|ECONNRESET|EAI_AGAIN|ESOCKET|ETIMEOUT|timed? ?out|greeting never received|connection closed/i.test(mentah)) {
    return ke(SEBAB_SURAT.TAK_TERHUBUNG);
  }
  if (/\b4[2-5]\d\b|\b4\.\d\.\d\b|try again later|temporar/i.test(mentah)) return ke(SEBAB_SURAT.SIBUK);
  return ke(SEBAB_SURAT.DITOLAK);
}
