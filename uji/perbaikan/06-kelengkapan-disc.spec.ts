/**
 * Perbaikan 26 Oktober 2026 — butir 9: Kelengkapan DISC menyebut polanya dan
 * menaut ke Norma & tafsir → Aturan profil, bagian "Belum ada aturan".
 * HANYA MEMBACA.
 */
import { mkdirSync } from 'node:fs';
import { test, expect } from '../bantu/uji';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

test('Kelengkapan DISC → Benahi → kombinasi tanpa aturan', async ({ admin }) => {
  const { page } = admin;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/hrd/psikotes?tab=tes');
  const lencana = page.getByRole('link', { name: /kombinasi belum ada aturannya: D− I− S− C− · D\+ I\+ S\+ C\+ · Benahi/ });
  await expect(lencana).toBeVisible();
  await page.screenshot({ path: `${KELUAR}/kelengkapan-disc-1440.png` });

  await lencana.click();
  await page.waitForURL(/tab=aturan&saring=tanpa-aturan/);
  const bagian = page.locator('#tanpa-aturan');
  await expect(bagian).toBeVisible();
  await expect(bagian.getByText('D+ I+ S+ C+ · belum ada aturan')).toBeVisible();
  await expect(bagian.getByText('D− I− S− C− · belum ada aturan')).toBeVisible();
  // Saringan aktif: daftar 40 aturan disembunyikan, hanya yang belum ada.
  await expect(page.getByRole('link', { name: 'Belum ada aturan 2' })).toBeVisible();
  await page.screenshot({ path: `${KELUAR}/norma-disc-belum-ada-aturan-1440.png` });

  await page.getByRole('link', { name: 'Semua aturan' }).click();
  await page.waitForURL(/tab=aturan$/);
  await expect(page.locator('#tanpa-aturan')).toBeVisible();
});
