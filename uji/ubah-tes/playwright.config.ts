import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/ubah-tes-<WIB>/ — tidak menimpa lari sebelumnya (16 November 2026). */
const LARI = folderLari('ubah-tes');

/**
 * Uji F1 + F2 SEMENTARA ke server dev:staging milik user di :3400 (22 Oktober 2026).
 * Tidak di-commit. Jalankan: npx playwright test -c uji/f1f2/playwright.config.ts
 * Pengamannya di persiapan.ts (staging, lencana, snapshot) dan zz-akhir.spec.ts.
 */
// Surat tertahan dibaca dari berkas dev:staging — sama dengan kelompok psikotes/rilis9i.
process.env.UJI_AWALAN ??= 'UJI-UT —';
process.env.UJI_EMAIL ??= 'uji-ut.';
process.env.UJI_BASE_URL ??= 'http://127.0.0.1:3400';
process.env.SURAT_UJI_BERKAS ??= 'uji/hasil/surat-dev-staging.jsonl';

export default defineConfig({
  testDir: '.',
  outputDir: join(LARI, 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 15 * 60_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['json', { outputFile: join(LARI, 'hasil.json') }]],
  globalSetup: '../f1f2/persiapan.ts',
  use: {
    baseURL: process.env.UJI_BASE_URL || 'http://127.0.0.1:3400',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    actionTimeout: 30_000,
    navigationTimeout: 120_000,
  },
});
