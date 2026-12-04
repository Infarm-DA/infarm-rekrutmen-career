/**
 * Uji asap BACA SAJA ke Preview `interview-ringkas` (UJI_BASE_URL = alamat Preview),
 * putaran 5–6. Tidak menekan satu pun tombol "Ya, …" atau Simpan: membuka Pengaturan → AI,
 * Tinjau hasil (tab Ringkasan tidak ada selama fitur Mati), satu tingkat 1 (Loloskan di baris,
 * Batal) dan satu tingkat 2 (Nonaktifkan akun, Batal), lalu memeriksa konsol.
 */
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'akhir-2026-12-03', 'gambar');

function rekam(p: Page) {
  const galat: string[] = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /React|hydrat/i.test(m.text()))) galat.push(`${p.url()} · ${m.text().slice(0, 200)}`);
  });
  p.on('pageerror', (e) => galat.push(`${p.url()} · ${e.message}`));
  return galat;
}

test('asap Preview putaran 5–6: admin', async ({ admin }) => {
  const p = admin.page;
  const galat = rekam(p);
  console.log('VERSI', JSON.stringify(await (await admin.api.get('/api/versi')).json()));
  // Pengaturan → AI.
  await p.goto('/hrd/pengaturan?tab=ai');
  await expect(p.getByRole('heading', { name: 'Ringkasan psikotes untuk user' })).toBeVisible();
  await expect(p.getByText('Chatbot HRD')).toBeVisible();
  await expect(p.getByText(/Versi 1 · aktif sejak .* · sementara — menunggu teks HRD \(psikolog\)/)).toBeVisible();
  await p.screenshot({ path: join(GAMBAR, 'preview-AiPengaturan.png'), fullPage: true });
  // Tinjau hasil (kalau ada kandidat di Psikotes): tab Ringkasan tidak ada selama fitur Mati.
  await p.goto('/hrd/lamaran?tab=PSIKOTES');
  const tinjau = p.getByRole('button', { name: /^Tinjau hasil/ }).first();
  if (await tinjau.isVisible().catch(() => false)) {
    await tinjau.click();
    await expect(p.getByRole('dialog').last()).toBeVisible();
    await expect(p.getByRole('dialog').last().getByRole('tab', { name: 'Ringkasan untuk user' })).toHaveCount(0);
    await p.screenshot({ path: join(GAMBAR, 'preview-TinjauHasil.png') });
    await p.keyboard.press('Escape');
  } else console.log('CATATAN tidak ada Tinjau hasil di tab Psikotes Preview');
  // Tingkat 1 di baris: Loloskan ke Psikotes → Batal (tidak menekan Ya).
  await p.goto('/hrd/lamaran?tab=LOLOS_CV');
  const menuBaris = p.getByRole('button', { name: /^Tindakan lain untuk/ }).first();
  if (await menuBaris.isVisible().catch(() => false)) {
    await menuBaris.click();
    const lolos = p.getByRole('menu').getByRole('button', { name: /^(Loloskan|Pindahkan) ke/ }).first();
    if (await lolos.isVisible().catch(() => false)) {
      await lolos.click();
      await expect(p.getByRole('dialog')).toHaveCount(0);
      const q = p.getByRole('group', { name: 'Penegasan' });
      await expect(q).toContainText('Tidak bisa dikembalikan ke Lolos CV.');
      await p.screenshot({ path: join(GAMBAR, 'preview-Tingkat1.png') });
      await q.getByRole('button', { name: 'Batal' }).click();
    } else console.log('CATATAN baris Lolos CV tanpa tombol Loloskan');
  } else console.log('CATATAN tab Lolos CV Preview kosong');
  // Tingkat 2: Nonaktifkan akun → Ya mati sampai dicentang → Batal.
  await p.goto('/hrd/pengguna');
  await p.getByRole('row').filter({ hasText: 'uji.hrd2@contoh.test' }).getByRole('button', { name: /Nonaktifkan/ }).click();
  const d = p.getByRole('dialog').last();
  await expect(d.getByRole('button', { name: 'Ya, nonaktifkan' })).toBeDisabled();
  await p.screenshot({ path: join(GAMBAR, 'preview-Tingkat2.png') });
  await d.getByRole('button', { name: 'Batal' }).click();
  await p.waitForTimeout(1500);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});
