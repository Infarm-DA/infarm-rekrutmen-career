import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/psikotes-<WIB>/ — tidak menimpa lari sebelumnya (16 November 2026). */
const LARI = folderLari('psikotes');

/**
 * Uji tampilan hasil psikotes ke server dev:staging di :3400 (audit 22 Oktober 2026).
 *
 *   npx playwright test -c uji/psikotes/playwright.config.ts
 *   UJI_AWALAN="UJI-PSIKOTES —" UJI_EMAIL="uji-psikotes." npx tsx uji/f1f2/bersihkan.ts --hapus
 *
 * Pengamannya `uji/f1f2/persiapan.ts` (ref staging, penanda, lencana, snapshot).
 * Datanya berawalan "UJI-PSIKOTES —" dan beralamat `uji-psikotes.…@contoh.test`.
 * Tidak mengirim surat: tautan /u disusun ulang dari database (`rebuildResultLink`).
 */
process.env.UJI_AWALAN ??= 'UJI-PSIKOTES —';
process.env.UJI_EMAIL ??= 'uji-psikotes.';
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
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    actionTimeout: 30_000,
    navigationTimeout: 120_000,
  },
});
