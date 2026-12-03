/**
 * Uji asap BACA SAJA ke Preview `interview-ringkas` (UJI_BASE_URL = alamat Preview),
 * putaran 4. Tidak menekan satu pun tombol yang menyimpan atau mengirim; hanya membuka
 * halaman (Inbox chip Perlu dicek, Pengaturan → Daftar hitam, Template pesan → Surat
 * internal) dan memeriksa konsol. Login lewat akun uji staging (fixture yang sama).
 */
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'putaran4-2026-12-03', 'gambar');

function rekam(p: Page) {
  const galat: string[] = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /React|hydrat/i.test(m.text()))) galat.push(`${p.url()} · ${m.text().slice(0, 200)}`);
  });
  p.on('pageerror', (e) => galat.push(`${p.url()} · ${e.message}`));
  return galat;
}

test('asap Preview putaran 4: admin', async ({ admin }) => {
  const p = admin.page;
  const galat = rekam(p);
  console.log('VERSI', JSON.stringify(await (await admin.api.get('/api/versi')).json()));
  await p.goto('/hrd/lamaran?tab=BELUM_SCREENING');
  await expect(p.getByRole('link', { name: /^Perlu dicek · \d+$/ })).toBeVisible();
  await expect(p.getByText('Lamaran ganda, cocok daftar hitam, atau pernah melamar — belum ditandai "Sudah dicek".')).toBeVisible();
  await p.screenshot({ path: join(GAMBAR, 'preview-Inbox.png') });
  await p.goto('/hrd/pengaturan?tab=daftar-hitam');
  await expect(p.getByRole('heading', { name: 'Daftar hitam' })).toBeVisible();
  await expect(p.getByRole('button', { name: /^Aktif · \d+$/ })).toBeVisible();
  await p.screenshot({ path: join(GAMBAR, 'preview-DaftarHitam.png') });
  for (const s of ['jadwal', 'batal', 'hasil']) {
    await p.goto(`/hrd/template-pesan?tab=surat-internal&surat=${s}`);
    await expect(p.getByText('Sisipkan:')).toBeVisible();
    await expect(p.getByText('Pemeriksaan sebelum disimpan')).toBeVisible();
  }
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=jadwal');
  await expect(p.getByRole('button', { name: 'Jadwal berubah' })).toBeVisible();
  await p.screenshot({ path: join(GAMBAR, 'preview-SuratInternal.png'), fullPage: true });
  await p.waitForTimeout(1500);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});

test('asap Preview putaran 4: HRD biasa — tanpa tab Daftar hitam', async ({ hrd1 }) => {
  const p = hrd1.page;
  const galat = rekam(p);
  await p.goto('/hrd/pengaturan?tab=daftar-hitam');
  await expect(p.getByRole('heading', { name: 'Pengaturan' })).toBeVisible();
  await expect(p.getByRole('heading', { name: 'Daftar hitam' })).toHaveCount(0);
  await p.goto('/hrd/lamaran?tab=BELUM_SCREENING');
  await expect(p.getByRole('link', { name: /^Perlu dicek · \d+$/ })).toBeVisible();
  await p.waitForTimeout(1500);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});
