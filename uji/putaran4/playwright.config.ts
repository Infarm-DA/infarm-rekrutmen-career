import { defineConfig } from '@playwright/test';
import { join } from 'node:path';

/**
 * Uji tangan Perlu dicek Jadwal ulang · Hak ubah template · Jadwal interview (3 Desember 2026) daftar hitam · Catatan pengerjaan · Surat internal (putaran 4, 3 Desember 2026) —
 * ke dev:staging :3200 (UJI_BASE_URL), surat ditahan. Data uji: kandidat "Putaran4 Uji —"
 * @contoh.test , dibersihkan `uji/f1f2/bersihkan.ts`.
 */
export default defineConfig({
  testDir: '.',
  outputDir: join(__dirname, '..', 'hasil', 'putaran4', 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 10 * 60_000,
  expect: { timeout: 90_000 },
  reporter: [['list']],
  use: { baseURL: process.env.UJI_BASE_URL || 'http://localhost:3200', locale: 'id-ID', timezoneId: 'Asia/Jakarta', actionTimeout: 30_000, navigationTimeout: 120_000 },
});
