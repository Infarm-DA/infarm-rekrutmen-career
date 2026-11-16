import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/b1-<WIB>/ — tidak menimpa lari sebelumnya (16 November 2026). */
const LARI = folderLari('b1');

/**
 * Uji B1 (12 November 2026): kirim link psikotes massal lewat email, halaman
 * dimuat ulang di tengah jalan, pengiriman dilanjutkan otomatis. Ke server
 * dev:staging di :3400 dengan surat DITAHAN (.env.staging.audit).
 *
 *   npx playwright test -c uji/b1/playwright.config.ts
 *   UJI_AWALAN="UJI-B1 —" UJI_EMAIL="uji-b1." npx tsx uji/f1f2/bersihkan.ts          (lihat)
 *   UJI_AWALAN="UJI-B1 —" UJI_EMAIL="uji-b1." npx tsx uji/f1f2/bersihkan.ts --hapus  (hapus)
 *
 * Data: lowongan & pelamar berawalan "UJI-B1 —", alamat uji-b1.*@contoh.test.
 * Tangkapan layar: uji/hasil/b1-<WIB>/tangkap/.
 */
process.env.UJI_AWALAN ??= 'UJI-B1 —';
process.env.UJI_EMAIL ??= 'uji-b1.';
process.env.SURAT_UJI_BERKAS ??= 'uji/hasil/surat-dev-staging.jsonl';
process.env.UJI_BASE_URL ??= 'http://127.0.0.1:3400';

export default defineConfig({
  testDir: '.',
  outputDir: join(LARI, 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 8 * 60_000,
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
    actionTimeout: 60_000,
    navigationTimeout: 120_000,
  },
});
