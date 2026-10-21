import { defineConfig } from '@playwright/test';

/**
 * Uji alur ujung ke ujung — HANYA ke staging (keputusan HRD 21 Oktober 2026).
 *
 * Jalankan lewat `npm run uji:alur`, bukan `npx playwright test` langsung:
 * runnernya yang memasang env staging, mengisi ulang data contoh, dan
 * menyalakan server. Kalau dipanggil langsung pun, `bantu/db.ts` tetap
 * memuat `_staging-env` lebih dulu — yang menunjuk produksi berhenti di situ.
 *
 * SATU pekerja, berurutan: skenario saling berbagi definisi tes dan norma
 * (tes dimatikan, norma baru), dan yang berjalan bersamaan akan saling
 * mengubah keadaan di tengah jalan.
 */
export default defineConfig({
  testDir: './alur',
  outputDir: './hasil/artefak',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  // Longgar untuk jalur internet ke Supabase; satu permintaan yang macet tetap gagal dalam 60 detik (uji.ts).
  timeout: 20 * 60_000,
  expect: { timeout: 15_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: './hasil/hasil.json' }],
    ['html', { outputFolder: './hasil/laporan-html', open: 'never' }],
  ],
  globalSetup: './bantu/persiapan.ts',
  use: {
    baseURL: process.env.UJI_BASE_URL || 'http://localhost:3100',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  },
});
