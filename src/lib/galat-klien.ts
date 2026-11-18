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

/**
 * Set pesan galat umum yang dipakai layar (audit copywriting, November 2026).
 * Sebelumnya tiap layar menulis bunyinya sendiri ("Tindakan gagal.", "Gagal
 * memuat.", "Jaringan terputus."), dan tidak satu pun menyebut apa yang harus
 * dilakukan. Pesan yang menyebut hal KHUSUS (mis. "Jawaban belum terkirim")
 * tetap ditulis di tempatnya; set ini hanya untuk keadaan yang memang umum.
 * Galat server tetap `PESAN_GALAT_SERVER` di atas.
 */
/** 401 dari route HRD: token login habis atau akunnya dinonaktifkan. */
export const PESAN_SESI_HABIS = 'Sesi login Anda sudah berakhir atau akun Anda nonaktif. Masuk lagi, lalu ulangi.';
/** `fetch` gagal sebelum ada jawaban dari server. */
export const PESAN_KONEKSI_PUTUS = 'Koneksi terputus. Periksa internet Anda, lalu coba lagi.';
/** `fetch` gagal saat MENYIMPAN — permintaannya mungkin sudah sampai ke server (C1/C2, 18 November 2026). */
export const PESAN_KONEKSI_SIMPAN = 'Koneksi terputus. Muat ulang untuk melihat apakah sudah tersimpan.';
/** Data untuk jendela atau panel tidak bisa dibaca. */
export const PESAN_GAGAL_MEMUAT = 'Data gagal dimuat. Muat ulang halaman, lalu coba lagi.';
/** Simpan atau kirim ditolak tanpa pesan yang lebih jelas dari server. */
export const PESAN_GAGAL_MENYIMPAN = 'Belum tersimpan. Coba lagi, dan muat ulang halaman kalau tetap gagal.';
/** Kirim (surat, link, pesan) ditolak tanpa pesan yang lebih jelas dari server. */
export const PESAN_GAGAL_MENGIRIM = 'Belum terkirim. Coba lagi, dan muat ulang halaman kalau tetap gagal.';
/** Tindakan campuran (ubah status, tandai, aktif/nonaktif) ditolak tanpa pesan yang lebih jelas. */
export const PESAN_GAGAL_TINDAKAN = 'Belum berhasil. Coba lagi, dan muat ulang halaman kalau tetap gagal.';

/**
 * Pesan isian dari zod yang boleh diteruskan ke layar (audit copywriting,
 * batch 2). Skema route menulis sebagian pesannya sendiri dalam bahasa
 * Indonesia ("Alamat tamu tidak sah."); kolom lain di skema yang sama memakai
 * pesan bawaan zod yang berbahasa Inggris ("String must contain at most …").
 * Yang diteruskan hanya pesan yang BERBEDA dari pesan bawaan; selebihnya
 * `cadangan`.
 *
 * Peta bawaan zod diterima sebagai argumen (`z.defaultErrorMap`), bukan
 * diimpor: modul ini tetap tanpa impor, dan dipakai juga oleh layar.
 */
export function pesanIsian<I extends { message: string }>(
  error: { issues: readonly I[] },
  cadangan: string,
  petaBawaan: (isu: I, ctx: { defaultError: string; data: unknown }) => { message: string },
): string {
  const sendiri = error.issues.find(
    (isu) => isu.message && isu.message !== petaBawaan(isu, { defaultError: '', data: undefined }).message,
  );
  return sendiri ? sendiri.message : cadangan;
}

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

/** B1 (audit 18 November 2026): transaksi kehabisan waktu (P2028) atau pool sambungan penuh (P2024). */
export const PESAN_SERVER_SIBUK = 'Server sedang sibuk. Coba lagi.';

/**
 * Galat Prisma karena server/pooler SIBUK, bukan karena datanya: P2028 (transaksi
 * melewati batas waktu / sudah ditutup) dan P2024 (menunggu sambungan dari pool).
 * Dibaca dari bentuknya, tanpa mengimpor @prisma/client.
 */
export function galatSibuk(error: unknown): boolean {
  if (!(error instanceof Error) || !error.name.startsWith('PrismaClient')) return false;
  const kode = (error as { code?: unknown }).code;
  return kode === 'P2028' || kode === 'P2024';
}

export function galatKlien(
  error: unknown,
  cadangan: string,
  log: (pesan: string) => void = (p) => console.error(p),
): { pesan: string; internal: boolean } {
  if (galatSibuk(error)) {
    const e = error as Error;
    log(`[galat-server] sibuk ${e.name}: ${e.message}`);
    return { pesan: PESAN_SERVER_SIBUK, internal: true };
  }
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
