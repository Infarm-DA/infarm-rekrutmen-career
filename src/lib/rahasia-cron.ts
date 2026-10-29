import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Pemeriksa header `Authorization: Bearer <CRON_SECRET>` untuk route cron
 * (BUG-027, audit 28 Oktober 2026). Dulu `!==` biasa — perbandingan string
 * berhenti di huruf pertama yang berbeda, jadi waktunya bocor sedikit demi
 * sedikit. Kedua sisi di-hash dulu supaya panjangnya sama (`timingSafeEqual`
 * melempar kalau panjang berbeda, dan panjang itu sendiri keterangan).
 */
export function cocokBearer(header: string | null, rahasia: string): boolean {
  const sidik = (s: string) => createHash('sha256').update(s, 'utf8').digest();
  return timingSafeEqual(sidik(header ?? ''), sidik(`Bearer ${rahasia}`));
}
