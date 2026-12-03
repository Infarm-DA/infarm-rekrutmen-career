/** Potret cepat halaman baru — tanpa mengubah apa pun. */
import { join } from 'node:path';
import { test, expect } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'lanjutan-2026-12-03', 'gambar');

test('lihat', async ({ admin, hrd1 }) => {
  for (const [siapa, h] of [['admin', admin], ['hrd', hrd1]] as const) {
    await h.page.setViewportSize({ width: 1440, height: 900 });
    await h.page.goto('/hrd/pengaturan?tab=alasan');
    await expect(h.page.getByRole('heading', { name: 'Alasan Tidak lolos' })).toBeVisible();
    await h.page.screenshot({ path: join(GAMBAR, `cek-${siapa}-alasan.png`), fullPage: true });
    for (const s of ['jadwal', 'batal', 'hasil']) {
      await h.page.goto(`/hrd/template-pesan?tab=surat-internal&surat=${s}`);
      await expect(h.page.getByText('Template pesan → Surat internal')).toBeVisible();
      await h.page.screenshot({ path: join(GAMBAR, `cek-${siapa}-surat-${s}.png`), fullPage: true });
    }
  }
});
