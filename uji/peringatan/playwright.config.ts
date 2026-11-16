import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/peringatan-<WIB>/ — tidak menimpa lari sebelumnya (16 November 2026). */
const LARI = folderLari('peringatan');

/**
 * Uji penegasan sebelum keputusan (27 Oktober 2026, permintaan HRD) — ke server
 * dev:staging di :3400.
 *
 *   npx playwright test -c uji/peringatan/playwright.config.ts
 *   UJI_AWALAN="UJI-PR —" UJI_EMAIL="uji-pr." npx tsx uji/f1f2/bersihkan.ts --hapus
 *
 * Membuat data sendiri (lowongan "Uji …", kandidat "Contoh …" @contoh.test).
 * Tangkapan layar: uji/hasil/peringatan-<WIB>/tangkap/.
 */
process.env.UJI_AWALAN ??= 'UJI-PR —';
process.env.UJI_EMAIL ??= 'uji-pr.';
process.env.SURAT_UJI_BERKAS ??= 'uji/hasil/surat-dev-staging.jsonl';
process.env.UJI_BASE_URL ??= 'http://127.0.0.1:3400';

export default defineConfig({
  testDir: '.',
  outputDir: join(LARI, 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 20 * 60_000,
  expect: { timeout: 30_000 },
  reporter: [['list']],
  globalSetup: '../f1f2/persiapan.ts',
  use: {
    baseURL: process.env.UJI_BASE_URL || 'http://127.0.0.1:3400',
    headless: true,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    actionTimeout: 30_000,
    navigationTimeout: 120_000,
  },
});
