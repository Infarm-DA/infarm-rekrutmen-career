import { z } from 'zod';
import {
  alamatAlihan,
  kirimLangsungUji,
  imapUjiDiizinkan,
  lingkunganUji,
  periksaLingkungan,
  refSupabase,
  smtpUjiKotakProduksi,
  PRODUKSI_REF,
} from './lingkungan';

/**
 * Validasi env sekali di boot. Kalau ada yang kurang, app gagal start dengan
 * pesan jelas — lebih baik daripada error misterius saat kandidat sedang test.
 */
const schema = z.object({
  DATABASE_URL: z.string().url(),
  // DIRECT_URL sengaja TIDAK divalidasi di sini: hanya dibaca Prisma CLI saat
  // migrasi, tidak pernah dipakai aplikasi yang berjalan.
  NEXTAUTH_SECRET: z.string().min(16),
  NEXTAUTH_URL: z.string().url().optional(),
  CANDIDATE_TOKEN_SECRET: z.string().min(16),
  APP_BASE_URL: z.string().url().default('http://localhost:3000'),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const missing = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Konfigurasi env tidak valid:\n${missing}\n\nSalin .env.example ke .env dan lengkapi.`);
}

export const env = parsed.data;

/**
 * Lingkungan uji yang menunjuk produksi TIDAK BOLEH start (21 Oktober 2026).
 *
 * Dilempar saat boot, bukan dicatat: staging yang berjalan di atas database
 * pelamar sungguhan adalah persis keadaan yang hendak dicegah, dan peringatan
 * di log tidak dibaca siapa pun. Akibat yang disengaja: Preview Vercel yang
 * masih mewarisi `DATABASE_URL` produksi berhenti bisa dibuka.
 */
const tolakLingkungan = periksaLingkungan(process.env);
if (tolakLingkungan.length) {
  throw new Error(`Lingkungan uji ditolak:\n${tolakLingkungan.map((t) => `  - ${t}`).join('\n')}`);
}

/**
 * Konfigurasi mailbox lamaran — SENGAJA tidak divalidasi saat boot.
 *
 * Fitur tarik-lamaran bersifat tambahan: aplikasi harus tetap bisa berjalan
 * penuh tanpanya. Kalau ini ikut divalidasi di atas, satu env yang belum diisi
 * akan membuat seluruh aplikasi gagal start — termasuk halaman test kandidat
 * yang tidak ada hubungannya dengan email.
 */
const mailSchema = z.object({
  IMAP_HOST: z.string().min(1),
  IMAP_PORT: z.coerce.number().int().min(1).max(65535).default(993),
  IMAP_USER: z.string().min(1),
  IMAP_PASSWORD: z.string().min(1),
  IMAP_MAILBOX: z.string().min(1).default('INBOX'),
  /**
   * Kalau "true", yang ditarik hanya email yang DIBERI BENDERA di webmail —
   * sisanya diabaikan walau ada di folder yang sama.
   *
   * Dibuat karena memindahkan lamaran satu per satu ke folder tersendiri terlalu
   * merepotkan. Menandai bendera cukup satu klik, dan tandanya tersimpan di
   * server sehingga terbaca aplikasi.
   *
   * Sengaja bukan z.coerce.boolean(): fungsi itu menganggap "false" sebagai
   * benar karena teksnya tidak kosong. Hanya tulisan "true" persis yang menyala.
   */
  IMAP_HANYA_BERTANDA: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  /**
   * Kalau "true", email yang subjeknya berformat `Lamaran - Posisi - Nama` ikut
   * ditarik walau tidak diberi bendera.
   *
   * Hanya berlaku saat IMAP_HANYA_BERTANDA menyala — kalau seluruh folder sudah
   * ditarik, aturan subjek tidak menambah apa pun.
   */
  IMAP_SUBJEK_LAMARAN: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  /**
   * Batas awal: email yang diterima SEBELUM tanggal ini tidak pernah ditarik.
   *
   * Dibuat karena mailbox HRD yang sesungguhnya sudah berisi ribuan email,
   * termasuk puluhan yang diberi bendera bertahun-tahun lalu untuk keperluan
   * lain. Tanpa batas ini, menyalakan mode bendera akan menyeret semuanya masuk
   * sebagai "lamaran" — dan membersihkannya harus satu per satu.
   *
   * Format YYYY-MM-DD. Kosong berarti tanpa batas.
   *
   * Sengaja divalidasi ketat: tanggal yang salah ketik lebih baik membuat fitur
   * ini berhenti dengan jelas daripada diam-diam berubah jadi "tanpa batas",
   * karena akibat yang kedua justru persis yang ingin dicegah.
   */
  IMAP_SEJAK: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'IMAP_SEJAK harus berformat YYYY-MM-DD')
    .optional()
    .transform((v) => (v ? new Date(`${v}T00:00:00Z`) : null))
    .refine((d) => d === null || !Number.isNaN(d.getTime()), 'IMAP_SEJAK bukan tanggal yang sah'),
});

export type MailEnv = z.infer<typeof mailSchema>;

/** null berarti belum dikonfigurasi — halaman lamaran menampilkan petunjuk, bukan error. */
export function readMailEnv(): MailEnv | null {
  // Lingkungan uji hanya menarik dari kotak UJI-nya sendiri ("email B",
  // kandidat tipu-tipu) — tidak pernah dari kotak produksi, yang berisi
  // pelamar sungguhan. Kotak produksi bahkan ditolak saat boot.
  if (lingkunganUji() && !imapUjiDiizinkan()) return null;
  const result = mailSchema.safeParse(process.env);
  return result.success ? result.data : null;
}

/**
 * Konfigurasi pengiriman email — sama seperti IMAP, TIDAK divalidasi saat boot.
 *
 * Servernya sama dengan mailbox lamaran (cPanel/Dovecot di mail.infarm.co.id),
 * hanya port dan protokolnya berbeda: 993 untuk membaca, 465 untuk mengirim.
 * Kredensialnya ditulis terpisah dan tidak dipinjam dari IMAP_* dengan sengaja
 * — supaya akun pengirim bisa diganti tanpa mematikan penarikan lamaran, dan
 * sebaliknya.
 */
const smtpSchema = z.object({
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_USER: z.string().min(1),
  SMTP_PASSWORD: z.string().min(1),
  /** Nama yang muncul di kotak masuk pelamar, mis. "Rekrutmen Infarm". */
  SMTP_FROM_NAME: z.string().min(1).default('Rekrutmen Infarm'),
  /**
   * Alamat pengirim. Harus alamat di domain yang sama dengan SMTP_USER —
   * server menolak mengirim atas nama domain lain, dan surat yang lolos pun
   * akan masuk folder spam karena tidak cocok dengan catatan SPF domain.
   */
  SMTP_FROM_EMAIL: z.string().email(),
  /** Alamat tujuan balasan pelamar. Kosong = memakai SMTP_FROM_EMAIL. */
  SMTP_REPLY_TO: z.string().email().optional(),
});

export type SmtpEnv = z.infer<typeof smtpSchema>;

/** SMTP sungguhan apa adanya, tanpa memandang lingkungan. Dipakai `mailer.ts`. */
export function readSmtpEnvAsli(): SmtpEnv | null {
  // Tanpa SMTP sungguhan, surat lingkungan uji ditahan (`suratDitahan()`).
  if (smtpUjiKotakProduksi()) return null;
  const result = smtpSchema.safeParse(process.env);
  return result.success ? result.data : null;
}

/**
 * Pengganti SMTP di lingkungan uji yang suratnya DITAHAN. Bukan server
 * sungguhan — `mailer.ts` memakai `jsonTransport` untuknya, jadi tidak ada satu
 * sambungan pun yang dibuka.
 */
export const SMTP_TAHAN_UJI: SmtpEnv = {
  SMTP_HOST: '(ditahan — lingkungan uji)',
  SMTP_PORT: 465,
  SMTP_USER: 'staging',
  SMTP_PASSWORD: '-',
  SMTP_FROM_NAME: 'Rekrutmen Infarm (STAGING)',
  SMTP_FROM_EMAIL: 'staging@contoh.test',
};

/**
 * Apakah surat di lingkungan ini DITAHAN (tidak berangkat ke mana pun).
 * Dikirim sungguhan di lingkungan uji hanya kalau alamat alihan DAN SMTP
 * sungguhan sama-sama ada — keduanya, bukan salah satu.
 */
export function suratDitahan(): boolean {
  return lingkunganUji() && !((alamatAlihan() || kirimLangsungUji()) && readSmtpEnvAsli());
}

/**
 * null berarti belum dikonfigurasi — pengiriman dilewati, bukan menggagalkan aksi.
 *
 * Di lingkungan uji yang suratnya ditahan, yang dikembalikan `SMTP_TAHAN_UJI`:
 * layar dan alur berperilaku seperti SMTP siap, supaya jalur pengiriman ikut
 * teruji — tanpa satu surat pun yang berangkat.
 */
export function readSmtpEnv(): SmtpEnv | null {
  if (suratDitahan()) return SMTP_TAHAN_UJI;
  return readSmtpEnvAsli();
}

/**
 * Saklar surat penolakan.
 *
 * Suratnya sudah dibangun tetapi DORMAN: selama env ini bukan "true", tidak ada
 * surat penolakan yang terkirim, dan tombolnya di layar tampil mati beserta
 * penjelasannya. Menyalakan berarti pelamar yang tidak lolos akan menerima
 * kabar — keputusan kebijakan, bukan keputusan teknis, jadi harus disengaja.
 */
export function penolakanAktif(): boolean {
  return process.env.MAIL_PENOLAKAN_AKTIF === 'true';
}

/**
 * Supabase Storage untuk video instruksi — TIDAK divalidasi saat boot.
 *
 * Alasannya sama dengan IMAP & SMTP: video itu tambahan. Env yang belum diisi
 * berarti halaman tes tampil tanpa video, bukan aplikasi yang gagal start.
 *
 * `SUPABASE_SERVICE_ROLE_KEY` hanya dibaca server (`video-storage.ts`) dan
 * TIDAK boleh diberi awalan `NEXT_PUBLIC_` — awalan itu menyalinnya ke setiap
 * browser, dan kunci ini membuka seluruh penyimpanan proyek.
 */
const videoSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
});

export type VideoEnv = z.infer<typeof videoSchema>;

/** null berarti belum dikonfigurasi — video tidak ditampilkan, tanpa error. */
export function readVideoEnv(): VideoEnv | null {
  const result = videoSchema.safeParse(process.env);
  if (!result.success) return null;
  // Kunci produksi di lingkungan uji berarti unggahan gambar CFIT dari staging
  // mendarat di bucket produksi. Boot sudah menolaknya; ini lapis kedua.
  if (lingkunganUji() && refSupabase(result.data.SUPABASE_URL) === PRODUKSI_REF) return null;
  return result.data;
}

/** Secret untuk memicu penarikan lewat cron. Kosong = pemicu cron dimatikan. */
export function readCronSecret(): string | null {
  // Cron hanya menarik lamaran — ikut mati di lingkungan uji.
  if (lingkunganUji()) return null;
  const value = process.env.CRON_SECRET;
  return value && value.length >= 16 ? value : null;
}
