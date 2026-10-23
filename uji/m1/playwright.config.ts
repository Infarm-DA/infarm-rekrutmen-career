import { defineConfig } from '@playwright/test';

/**
 * Uji M1 (23 Oktober 2026) — penyunting dokumen halaman penuh & lowongan ditutup,
 * ke server dev:staging di :3200.
 *
 *   npx playwright test -c uji/m1/playwright.config.ts
 *   UJI_AWALAN="UJI-M1 —" UJI_EMAIL="uji-m1." npx tsx uji/f1f2/bersihkan.ts --hapus
 *   npx tsx uji/m1/bersihkan-jenis.ts --hapus
 *
 * Pengamannya `uji/f1f2/persiapan.ts` (ref staging, penanda, lencana, snapshot);
 * spek `zz-akhir` membandingkan snapshot sebelum = sesudah SETELAH dibersihkan.
 */
process.env.UJI_AWALAN ??= 'UJI-M1 —';
process.env.UJI_EMAIL ??= 'uji-m1.';
process.env.SURAT_UJI_BERKAS ??= 'uji/hasil/surat-dev-staging.jsonl';
process.env.UJI_BASE_URL ??= 'http://localhost:3200';

export default defineConfig({
  testDir: '.',
  outputDir: '../hasil/m1-artefak',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 15 * 60_000,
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
