/**
 * Pesan galat yang boleh sampai ke browser (BUG-015, audit 28 Oktober 2026).
 *
 * Murni dan tanpa impor — diuji `npm run cek:lingkungan`.
 *
 * Route HRD dulu mengembalikan `error.message` apa adanya, berstatus 400. Untuk
 * galat domain itu memang maksudnya: banyak pustaka melempar `Error` biasa
 * berisi kalimat untuk HRD ("Lamaran tidak ditemukan."), jadi meneruskannya
 * tetap benar. Yang bocor adalah galat INFRASTRUKTUR — pesan Prisma memuat nama
 * model, kolom, dan potongan kueri; nodemailer/imapflow memuat host & perintah
 * SMTP/IMAP — dan statusnya terbaca "isian salah" padahal servernya yang gagal.
 *
 * Galat infrastruktur → 500 + kalimat umum, sebab aslinya ke log server.
 * Selebihnya diteruskan seperti dulu.
 */
export const PESAN_GALAT_SERVER = 'Terjadi kesalahan di server. Coba lagi; kalau berulang, hubungi administrator.';

export function galatInfrastruktur(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  // PrismaClientKnownRequestError, …UnknownRequestError, …ValidationError,
  // …InitializationError, …RustPanicError.
  if (error.name.startsWith('PrismaClient')) return true;
  // Galat jaringan Node / nodemailer / imapflow berkode ECONNREFUSED, EAUTH,
  // ETIMEDOUT, ESOCKET, … — kode domain aplikasi ini tidak pernah berbentuk itu.
  const kode = (error as { code?: unknown }).code;
  return typeof kode === 'string' && /^E[A-Z_]{2,}$/.test(kode);
}

export function galatKlien(
  error: unknown,
  cadangan: string,
  log: (pesan: string) => void = (p) => console.error(p),
): { pesan: string; internal: boolean } {
  if (galatInfrastruktur(error)) {
    const e = error as Error;
    log(`[galat-server] ${e.name}: ${e.message}`);
    return { pesan: PESAN_GALAT_SERVER, internal: true };
  }
  return { pesan: error instanceof Error && error.message ? error.message : cadangan, internal: false };
}

/**
 * Pelanggaran kunci unik dari Prisma (P2002) — dibaca dari bentuknya, tanpa
 * mengimpor @prisma/client, supaya modul ini tetap murni. Dipakai jalur yang
 * menganggap baris kembar sebagai "sudah ada" (BUG-017, BUG-018, BUG-020).
 */
export function galatUnik(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'PrismaClientKnownRequestError' &&
    (error as { code?: unknown }).code === 'P2002'
  );
}
