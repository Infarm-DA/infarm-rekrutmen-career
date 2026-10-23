import { defineConfig } from '@playwright/test';

/**
 * Tangkapan layar jendela Tinjau hasil (M3c, 23 Oktober 2026) ke server dev:staging di :3200.
 *
 *   npx playwright test -c uji/m3c/playwright.config.ts
 *   UJI_AWALAN="UJI-M3C —" UJI_EMAIL="uji-m3c." npx tsx uji/f1f2/bersihkan.ts --hapus
 *
 * Pengamannya `uji/f1f2/persiapan.ts` (ref staging, penanda, lencana, snapshot).
 * Datanya berawalan "UJI-M3C —" dan beralamat `uji-m3c.…@contoh.test`. Surat
 * ditahan dev:staging; tautan dibaca dari berkas surat tertahan.
 */
process.env.UJI_AWALAN ??= 'UJI-M3C —';
process.env.UJI_EMAIL ??= 'uji-m3c.';
process.env.SURAT_UJI_BERKAS ??= 'uji/hasil/surat-dev-staging.jsonl';
process.env.UJI_BASE_URL ??= 'http://localhost:3200';

export default defineConfig({
  testDir: '.',
  outputDir: '../hasil/m3c-artefak',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30 * 60_000,
  expect: { timeout: 30_000 },
  reporter: [['list']],
  globalSetup: '../f1f2/persiapan.ts',
  use: {
    baseURL: process.env.UJI_BASE_URL || 'http://localhost:3200',
    headless: true,
    trace: 'retain-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    actionTimeout: 30_000,
    navigationTimeout: 120_000,
  },
});
