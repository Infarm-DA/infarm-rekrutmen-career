import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/rilis9i-<WIB>/ — tidak menimpa lari sebelumnya (16 November 2026). */
const LARI = folderLari('rilis9i');

/**
 * Uji rilis 9i (alur gabung psikotes + tes teknis) ke server dev:staging — STAGING SAJA,
 * surat DITAHAN (`STAGING_ENV_BERKAS=.env.staging.audit`).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit UJI_BASE_URL=http://localhost:3400 \
 *     npx playwright test -c uji/rilis9i/playwright.config.ts
 *   UJI_AWALAN="UJI-RILIS9I —" UJI_EMAIL="uji-rilis9i." npx tsx uji/f1f2/bersihkan.ts --hapus
 *
 * Data berawalan "UJI-RILIS9I —", alamat `uji-rilis9i.…@contoh.test`. Pengamannya
 * `uji/f1f2/persiapan.ts` (ref staging, penanda, lencana, snapshot).
 */
process.env.UJI_AWALAN ??= 'UJI-RILIS9I —';
process.env.UJI_EMAIL ??= 'uji-rilis9i.';
process.env.SURAT_UJI_BERKAS ??= 'uji/hasil/surat-dev-staging.jsonl';
process.env.UJI_BASE_URL ??= 'http://127.0.0.1:3400';

export default defineConfig({
  testDir: '.',
  outputDir: join(LARI, 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 15 * 60_000,
  expect: { timeout: 30_000 },
  reporter: [['list']],
  globalSetup: '../f1f2/persiapan.ts',
  use: {
    baseURL: process.env.UJI_BASE_URL || 'http://127.0.0.1:3400',
    headless: true,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    screenshot: 'only-on-failure',
  },
});
