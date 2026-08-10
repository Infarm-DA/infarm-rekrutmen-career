import { z } from 'zod';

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
});

export type MailEnv = z.infer<typeof mailSchema>;

/** null berarti belum dikonfigurasi — halaman lamaran menampilkan petunjuk, bukan error. */
export function readMailEnv(): MailEnv | null {
  const result = mailSchema.safeParse(process.env);
  return result.success ? result.data : null;
}

/** Secret untuk memicu penarikan lewat cron. Kosong = pemicu cron dimatikan. */
export function readCronSecret(): string | null {
  const value = process.env.CRON_SECRET;
  return value && value.length >= 16 ? value : null;
}
