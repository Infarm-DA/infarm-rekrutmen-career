/** Konsol peramban bersih di halaman yang disentuh fitur ini (galat & peringatan React). */
import { test, expect } from '../bantu/uji';

test('konsol bersih: Pengaturan (3 tab), Kandidat → Laporan, Progress + jendela kirim & jadwal', async ({ admin }) => {
  const p = admin.page;
  const galat: string[] = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /React|hydrat/i.test(m.text()))) galat.push(`${p.url()} · ${m.text().slice(0, 200)}`);
  });
  p.on('pageerror', (e) => galat.push(`${p.url()} · ${e.message}`));
  for (const t of ['jam-kerja', 'batas-waktu', 'batas-diam']) {
    await p.goto(`/hrd/pengaturan?tab=${t}`);
    await expect(p.getByRole('heading', { name: 'Pengaturan' })).toBeVisible();
  }
  await p.getByLabel('Baris tanpa kemajuan').fill('6');
  await p.getByRole('button', { name: 'Batal' }).click();
  await p.goto('/hrd?tampil=laporan&periode=90');
  await expect(p.getByText(/Jam kerja & hari libur menurut Pengaturan/)).toBeVisible({ timeout: 120_000 });
  await p.goto('/hrd/lamaran?tab=PSIKOTES&cari=Jam%20Uji');
  await p.getByRole('row').filter({ hasText: 'Jam Uji —' }).first().waitFor();
  await p.goto('/hrd/lamaran?tab=INTERVIEW&cari=Jam%20Uji');
  await p.getByRole('row').filter({ hasText: 'Jam Uji — Interview' }).getByRole('button', { name: 'Atur jadwal & kirim' }).click();
  await expect(p.getByRole('dialog').last()).toBeVisible();
  await p.waitForTimeout(2000);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});
