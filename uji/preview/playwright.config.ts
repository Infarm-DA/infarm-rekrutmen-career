import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/p2-<WIB>/ — tidak menimpa lari sebelumnya (16 November 2026). */
const LARI = folderLari("preview");

/**
 * Uji putaran 4 (20 November 2026): jendela J01, J03, J04, J08, J09 sesudah mockup. Ke
 * server lokal :3400 (next start, .env.staging.audit) dengan surat DITAHAN.
 * 
 *
 *   npx playwright test -c uji/p2/playwright.config.ts
 *   UJI_AWALAN="Uji Preview —" UJI_EMAIL="uji-preview." npx tsx uji/f1f2/bersihkan.ts          (lihat)
 *   UJI_AWALAN="Uji Preview —" UJI_EMAIL="uji-preview." npx tsx uji/f1f2/bersihkan.ts --hapus  (hapus)
 *
 * Data: lowongan & pelamar berawalan "Uji Preview —", alamat uji-preview.*@contoh.test.
 * Tangkapan layar: uji/hasil/p2-<WIB>/tangkap/.
 */
process.env.UJI_AWALAN ??= 'Uji Preview —';
process.env.UJI_EMAIL ??= 'uji-preview.';
process.env.SURAT_UJI_BERKAS ??= 'C:/Users/LENOVO/Downloads/Infarm All/perbaikan-putaran-3-2026-11-20/log/surat-uji.jsonl';
process.env.UJI_BASE_URL ??= 'http://127.0.0.1:3400';

export default defineConfig({
  testDir: '.',
  outputDir: join(LARI, 'artefak'),
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 12 * 60_000,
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
