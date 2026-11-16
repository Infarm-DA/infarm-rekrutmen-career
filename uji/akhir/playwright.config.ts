import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/akhir-<WIB>/ — tidak menimpa lari sebelumnya (16 November 2026). */
const LARI = folderLari('akhir');

/**
 * Uji sesi gabungan terakhir (24 Oktober 2026) — gerbang G1–G5/I14/P15, M1b,
 * M3b, M2b, putaran 3–8 — ke server dev:staging di :3400.
 *
 *   npx playwright test -c uji/akhir/playwright.config.ts
 *   UJI_AWALAN="UJI-AKHIR —" UJI_EMAIL="uji-akhir." npx tsx uji/f1f2/bersihkan.ts --hapus
 *   UJI_AWALAN="UJI-AKHIR —" npx tsx uji/m1/bersihkan-jenis.ts --hapus
 *
 * Pengamannya `uji/f1f2/persiapan.ts` (ref staging, penanda, lencana, snapshot);
 * pembandingan snapshot sebelum = sesudah dijalankan SETELAH dibersihkan.
 */
process.env.UJI_AWALAN ??= 'UJI-AKHIR —';
process.env.UJI_EMAIL ??= 'uji-akhir.';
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
    trace: 'retain-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    actionTimeout: 30_000,
    navigationTimeout: 120_000,
  },
});
