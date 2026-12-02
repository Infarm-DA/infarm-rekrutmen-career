import { defineConfig } from '@playwright/test';
import { join } from 'node:path';

/**
 * Uji tangan Pengaturan → Hari libur (3 Desember 2026) — ke dev:staging :3100,
 * surat ditahan. Data uji: hari libur tahun 2031 & kandidat "Libur Uji —",
 * dibersihkan `uji/hari-libur/bersihkan.ts`.
 */
export default defineConfig({
  testDir: '.',
  outputDir: join(__dirname, '..', 'hasil', 'hari-libur', 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 10 * 60_000,
  expect: { timeout: 20_000 },
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3100', locale: 'id-ID', timezoneId: 'Asia/Jakarta', actionTimeout: 30_000, navigationTimeout: 120_000 },
});
