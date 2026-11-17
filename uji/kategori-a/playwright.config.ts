import { defineConfig } from '@playwright/test';
import { join } from 'node:path';
import { folderLari } from '../bantu/keluaran';

/** Keluaran lari ini: uji/hasil/kategori-a-<WIB>/ — tidak menimpa lari sebelumnya. */
const LARI = folderLari('kategori-a');

/**
 * Uji kategori A (17 November 2026): T001, T002, T009, T010, T030 (k01-k04) dan
 * T019 (kirim massal saat koneksi putus) ke server 127.0.0.1:3400 (build produksi).
 * k01-k04 butuh penampung SMTP 127.0.0.1:2525 + env sementara (surat sungguhan
 * ke penampung); di mode TAHAN surat tidak pernah gagal, jadi T001 tidak teruji.
 *
 *   npx playwright test -c uji/kategori-a/playwright.config.ts
 *
 * Data: lowongan & pelamar berawalan "UJI-KA —", alamat uji-ka.*@contoh.test.
 * Tangkapan layar: uji/hasil/kategori-a-<WIB>/tangkap/.
 */
process.env.UJI_AWALAN ??= 'UJI-KA —';
process.env.UJI_EMAIL ??= 'uji-ka.';
process.env.SURAT_UJI_BERKAS ??= 'uji/hasil/surat-dev-staging.jsonl';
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
