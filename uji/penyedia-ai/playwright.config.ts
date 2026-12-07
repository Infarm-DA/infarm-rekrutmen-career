import { defineConfig } from '@playwright/test';
import { join } from 'node:path';

/**
 * Uji tangan penyedia AI (7 Desember 2026), penyedia = TIRUAN HTTP di 127.0.0.1:3999
 * ke dev:staging :3200 (UJI_BASE_URL), surat ditahan. Tidak membuat kandidat; pengaturan AI dikembalikan
 * `uji/penyedia-ai/kembalikan.ts`.
 */
export default defineConfig({
  testDir: '.',
  outputDir: join(__dirname, '..', 'hasil', 'penyedia-ai', 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 10 * 60_000,
  expect: { timeout: 90_000 },
  reporter: [['list']],
  use: { baseURL: process.env.UJI_BASE_URL || 'http://localhost:3200', locale: 'id-ID', timezoneId: 'Asia/Jakarta', actionTimeout: 30_000, navigationTimeout: 120_000 },
});
