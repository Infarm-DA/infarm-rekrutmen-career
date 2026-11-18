import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/keputusan-d-<WIB>/ — tidak menimpa lari sebelumnya. */
const LARI = folderLari('keputusan-d');

/**
 * Uji keputusan D & kategori B (18 November 2026) ke server 127.0.0.1:3400
 * (build produksi, surat DITAHAN). Bagian surat gagal (`surat.spec.ts`) butuh
 * penampung SMTP 127.0.0.1:2525 + env sementara; `keputusan.spec.ts` tidak.
 *
 *   npx playwright test -c uji/keputusan-d/playwright.config.ts keputusan
 *
 * Data: lowongan "Uji KD …", pelamar "Contoh …", alamat @contoh.test.
 * Tangkapan layar: uji/hasil/keputusan-d-<WIB>/tangkap/.
 */
process.env.SURAT_UJI_BERKAS ??= 'C:/Users/LENOVO/Downloads/Infarm All/keputusan-d-dan-b-2026-11-18/log/surat-uji.jsonl';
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
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    actionTimeout: 60_000,
    navigationTimeout: 120_000,
  },
});
