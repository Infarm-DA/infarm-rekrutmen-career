/** Potret cepat ketiga tab (admin & HRD biasa) — tanpa mengubah apa pun. */
import { join } from 'node:path';
import { test, expect } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'jam-kerja-2026-12-03', 'gambar');

test('lihat tiga tab', async ({ admin, hrd1 }) => {
  for (const [siapa, h] of [['admin', admin], ['hrd', hrd1]] as const) {
    for (const tab of ['jam-kerja', 'batas-waktu', 'batas-diam']) {
      await h.page.setViewportSize({ width: 1440, height: 900 });
      await h.page.goto(`/hrd/pengaturan?tab=${tab}`);
      await expect(h.page.getByRole('heading', { name: 'Pengaturan' })).toBeVisible();
      await h.page.waitForTimeout(500);
      await h.page.screenshot({ path: join(GAMBAR, `cek-${siapa}-${tab}.png`) });
    }
  }
});
