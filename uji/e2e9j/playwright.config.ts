import { defineConfig } from '@playwright/test';

/**
 * Uji end-to-end Inbox → Interview (9j, 5 November 2026) — STAGING SAJA, surat
 * DITAHAN. Data "UJI-E2E —", alamat `uji-e2e.*@contoh.test`; dibiarkan sesudah
 * selesai (pembersih: `uji/e2e9j/bersihkan.md`).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit UJI_BASE_URL=http://localhost:3500 \
 *   npx playwright test -c uji/e2e9j/playwright.config.ts
 *
 * `E2E_CABANG` membedakan hasil dua branch (interview / ringkas) — bagian A–C
 * juga dijalankan di `progress-rekrutmen-ringkas`.
 */
process.env.UJI_AWALAN ??= 'UJI-E2E —';
process.env.UJI_EMAIL ??= 'uji-e2e.';
process.env.SURAT_UJI_BERKAS ??= 'uji/hasil/surat-dev-staging.jsonl';
process.env.E2E_CABANG ??= 'interview';

export default defineConfig({
  testDir: '.',
  outputDir: `../hasil/e2e/artefak-${process.env.E2E_CABANG}`,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 20 * 60_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['./_progres.ts'], ['json', { outputFile: `../hasil/e2e/playwright-${process.env.E2E_CABANG}.json` }]],
  globalSetup: '../f1f2/persiapan.ts',
  use: {
    baseURL: process.env.UJI_BASE_URL || 'http://localhost:3500',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    actionTimeout: 30_000,
    navigationTimeout: 120_000,
  },
});
