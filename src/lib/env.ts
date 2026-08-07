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
