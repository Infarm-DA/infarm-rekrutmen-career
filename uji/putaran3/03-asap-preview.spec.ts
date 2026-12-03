/**
 * Uji asap BACA SAJA ke Preview `interview-ringkas` (UJI_BASE_URL = alamat Preview).
 * Tidak menekan satu pun tombol yang menyimpan atau mengirim; hanya membuka halaman.
 * Login lewat akun uji staging (fixture yang sama).
 */
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'putaran3-2026-12-03', 'gambar');

function rekam(p: Page) {
  const galat: string[] = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /React|hydrat/i.test(m.text()))) galat.push(`${p.url()} · ${m.text().slice(0, 200)}`);
  });
  p.on('pageerror', (e) => galat.push(`${p.url()} · ${e.message}`));
  return galat;
}

test('asap Preview: admin — Pengaturan (4 tab), Template pesan → Surat internal, Jadwal interview, Kandidat', async ({ admin }) => {
  const p = admin.page;
  const galat = rekam(p);
  const versi = await (await admin.api.get('/api/versi')).json();
  console.log('VERSI', JSON.stringify(versi));
  for (const [tab, teks] of [
    ['jam-kerja', 'Jam kerja'],
    ['batas-waktu', 'Batas waktu'],
    ['batas-diam', 'diam'],
    ['alasan', 'Alasan Tidak lolos'],
  ] as const) {
    await p.goto(`/hrd/pengaturan?tab=${tab}`);
    await expect(p.getByRole('heading', { name: 'Pengaturan' })).toBeVisible();
    await expect(p.getByRole('main')).toContainText(teks);
  }
  for (const s of ['jadwal', 'batal', 'hasil']) {
    await p.goto(`/hrd/template-pesan?tab=surat-internal&surat=${s}`);
    await expect(p.getByRole('button', { name: 'Ubah surat' })).toBeVisible();
  }
  await p.goto('/hrd/jadwal-interview');
  await expect(p.getByRole('heading', { name: 'Jadwal interview' })).toBeVisible();
  await expect(p.getByRole('link', { name: /^Semua mendatang · \d+$/ })).toBeVisible();
  await p.screenshot({ path: join(GAMBAR, 'preview-JadwalInterview.png'), fullPage: true });
  await p.goto('/hrd');
  await expect(p.getByText(/Interview hari ini|Tidak ada interview hari ini\./).first()).toBeVisible();
  await p.screenshot({ path: join(GAMBAR, 'preview-Kandidat.png') });
  await p.waitForTimeout(1500);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});

test('asap Preview: HRD biasa — Template pesan baca saja + lencana Admin', async ({ hrd1 }) => {
  const p = hrd1.page;
  const galat = rekam(p);
  await p.goto('/hrd/template-pesan?tab=psikotes');
  await expect(p.getByText('Hanya admin yang bisa mengubah template ini.')).toBeVisible();
  await expect(p.getByRole('navigation', { name: 'Jenis pesan' })).toContainText('Admin');
  await p.goto('/hrd/jadwal-interview');
  await expect(p.getByRole('heading', { name: 'Jadwal interview' })).toBeVisible();
  await p.waitForTimeout(1500);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});
