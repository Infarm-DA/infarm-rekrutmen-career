/** Konsol peramban bersih di halaman yang disentuh fitur ini (galat & peringatan React). */
import { test, expect } from '../bantu/uji';

test('konsol bersih: Pengaturan, Kandidat → Laporan, Progress rekrutmen Interview + jendela jadwal', async ({ admin }) => {
  const p = admin.page;
  const galat: string[] = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /React|hydrat/i.test(m.text()))) galat.push(`${p.url()} · ${m.text().slice(0, 200)}`);
  });
  p.on('pageerror', (e) => galat.push(`${p.url()} · ${e.message}`));
  await p.goto('/hrd/pengaturan?tahun=2027');
  await p.getByRole('button', { name: '+ Tambah hari libur' }).click();
  await p.getByRole('dialog').last().getByRole('button', { name: 'Batal' }).click();
  await p.goto('/hrd?tampil=laporan&periode=90');
  await expect(p.getByText(/Jam kerja & hari libur menurut Pengaturan per/)).toBeVisible({ timeout: 120_000 });
  await p.goto('/hrd/lamaran?tab=INTERVIEW&ukuran=100');
  await p.getByRole('row').filter({ hasText: 'Libur Uji — Kandidat' }).getByRole('button', { name: 'Jadwalkan ulang' }).first().click();
  await expect(p.getByRole('dialog').last().getByRole('heading', { name: 'Jadwalkan ulang interview' })).toBeVisible();
  await p.waitForTimeout(1500);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});
