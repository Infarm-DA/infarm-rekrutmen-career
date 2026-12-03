/** Konsol peramban bersih di halaman yang disentuh fitur ini (galat & peringatan React) + potret Surat hasil. */
import { join } from 'node:path';
import { test, expect } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'lanjutan-2026-12-03', 'gambar');

test('konsol bersih: Pengaturan (Batas waktu, Alasan), Template pesan → Surat internal (3), Progress + jendela jadwal & Tidak lolos', async ({ admin }) => {
  const p = admin.page;
  const galat: string[] = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /React|hydrat/i.test(m.text()))) galat.push(`${p.url()} · ${m.text().slice(0, 200)}`);
  });
  p.on('pageerror', (e) => galat.push(`${p.url()} · ${e.message}`));
  for (const t of ['batas-waktu', 'alasan']) {
    await p.goto(`/hrd/pengaturan?tab=${t}`);
    await expect(p.getByRole('heading', { name: 'Pengaturan' })).toBeVisible();
  }
  for (const s of ['jadwal', 'batal', 'hasil']) {
    await p.goto(`/hrd/template-pesan?tab=surat-internal&surat=${s}`);
    await expect(p.getByRole('button', { name: 'Ubah surat' })).toBeVisible();
    if (s === 'hasil') {
      for (const w of [1440, 1366]) {
        await p.setViewportSize({ width: w, height: 900 });
        await p.waitForTimeout(300);
        await p.screenshot({ path: join(GAMBAR, `hasil-SuratHasil-${w}.png`), fullPage: true });
      }
      await p.setViewportSize({ width: 1440, height: 900 });
    }
  }
  await p.getByRole('button', { name: 'Ubah surat' }).click();
  await p.getByRole('button', { name: 'Batal' }).click();
  await p.goto('/hrd/lamaran?tab=INTERVIEW&cari=Lanjut%20Uji');
  await p.getByRole('row').filter({ hasText: 'Lanjut Uji —' }).first().getByRole('button', { name: /^Atur jadwal/ }).first().click();
  await expect(p.getByRole('dialog').last()).toBeVisible();
  await p.keyboard.press('Escape');
  await p.goto('/hrd/lamaran?tab=TIDAK_LOLOS');
  await expect(p.getByRole('heading', { name: 'Progress rekrutmen' })).toBeVisible();
  await p.waitForTimeout(2000);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});
