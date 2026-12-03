/** Potret ulang Pengaturan → Alasan (sesudah kolom Dipakai & Tindakan dirapatkan kanan, mengikuti mockup). Tanpa menulis apa pun. */
import { join } from 'node:path';
import { test, expect } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'lanjutan-2026-12-03', 'gambar');

test('potret Alasan 1440 & 1366', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=alasan');
  await expect(p.getByRole('heading', { name: 'Alasan Tidak lolos' })).toBeVisible();
  for (const w of [1440, 1366]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(400);
    await p.screenshot({ path: join(GAMBAR, `hasil-Alasan-${w}.png`), fullPage: true });
  }
});
