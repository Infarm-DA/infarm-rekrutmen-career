/**
 * Tangkapan layar SEBELUM/SESUDAH (perbaikan 26 Oktober 2026) — HANYA MEMBACA,
 * tidak membuat data apa pun.
 *
 *   TAHAP=sebelum npx playwright test -c uji/perbaikan/playwright.config.ts 03-tangkap
 *   TAHAP=sesudah …
 *
 * Hasil: uji/hasil/tangkap-perbaikan/<tahap>/.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test } from '../bantu/uji';

const TAHAP = process.env.TAHAP ?? 'sesudah';
const KELUAR = `uji/hasil/tangkap-perbaikan/${TAHAP}`;
mkdirSync(KELUAR, { recursive: true });

const TAB = [
  'BELUM_SCREENING',
  'LOLOS_CV',
  'PSIKOTES',
  'TES_TEKNIS',
  'INTERVIEW',
  // 'HASIL_INTERVIEW' digabung ke Interview (9j).
  'OFFERING',
  'BERGABUNG',
  'CADANGAN',
  'MENGUNDURKAN_DIRI',
  'TIDAK_LOLOS',
];

async function foto(page: Page, nama: string, lebar: number, penuh = false) {
  await page.setViewportSize({ width: lebar, height: 900 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${KELUAR}/${nama}-${lebar}.png`, fullPage: penuh });
}

test('tangkap Progress rekrutmen per sub-tab, saringan, kosong', async ({ admin }) => {
  test.setTimeout(20 * 60_000);
  const { page } = admin;
  for (const lebar of [1440, 1280]) {
    for (const t of TAB) {
      await page.setViewportSize({ width: lebar, height: 900 });
      await page.goto(`/hrd/lamaran?tab=${t}`);
      await foto(page, `progress-${t}`, lebar);
    }
    await page.goto('/hrd/lamaran?posisi=belum-dipetakan');
    await foto(page, 'progress-saring-belum-dipetakan', lebar);
    await page.goto('/hrd/lamaran?tab=PSIKOTES&posisi=lowongan-ditutup');
    await foto(page, 'progress-saring-kosong', lebar);
  }
});

test('tangkap dropdown & Surat belum terkirim', async ({ admin }) => {
  test.setTimeout(10 * 60_000);
  const { page } = admin;
  await page.goto('/hrd');
  await foto(page, 'dropdown-kandidat-saring', 1440);
  await page.goto('/hrd/lamaran');
  await foto(page, 'dropdown-progress-posisi', 1440);
  await page.goto('/hrd/pengguna');
  await foto(page, 'dropdown-pengguna', 1440, true);
  const low = await page.goto('/hrd/pengaturan-lowongan?tab=lowongan');
  void low;
  const tautan = page.locator('a[href^="/hrd/pengaturan-lowongan/c"]').first();
  if (await tautan.count()) {
    await tautan.click();
    await page.waitForLoadState('networkidle');
    await foto(page, 'dropdown-rincian-lowongan', 1440, true);
  }
  await page.goto('/hrd/psikotes/norma/disc?tab=aturan');
  await foto(page, 'dropdown-norma-disc-aturan', 1440);
  await page.goto('/hrd/surat');
  await foto(page, 'surat-belum-terkirim', 1440, true);
});
