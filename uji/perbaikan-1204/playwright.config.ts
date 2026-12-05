import { defineConfig } from '@playwright/test';
import { join } from 'node:path';

/**
 * Uji tangan perbaikan hasil uji Preview pemilik (4 Desember 2026) —
 * ke dev:staging :3200 (UJI_BASE_URL), surat ditahan. Data uji: "Perbaikan Uji —" @contoh.test (perbaikan.uji.*), dihapus
 * `uji/perbaikan-1204/bersihkan.ts`. Data "Preview Cek —" TIDAK disentuh.
 */
export default defineConfig({
  testDir: '.',
  outputDir: join(__dirname, '..', 'hasil', 'perbaikan-1204', 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 10 * 60_000,
  expect: { timeout: 90_000 },
  reporter: [['list']],
  use: { baseURL: process.env.UJI_BASE_URL || 'http://localhost:3200', locale: 'id-ID', timezoneId: 'Asia/Jakarta', actionTimeout: 30_000, navigationTimeout: 120_000 },
});
