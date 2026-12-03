/** Konsol peramban bersih di halaman yang disentuh putaran 3 (galat & peringatan React). Baca saja. */
import type { Page } from '@playwright/test';
import { test, expect } from '../bantu/uji';

function rekam(p: Page) {
  const galat: string[] = [];
  p.on('console', (m) => {
    if (m.type() === 'error' || (m.type() === 'warning' && /React|hydrat/i.test(m.text()))) galat.push(`${p.url()} · ${m.text().slice(0, 200)}`);
  });
  p.on('pageerror', (e) => galat.push(`${p.url()} · ${e.message}`));
  return galat;
}

test('konsol bersih: admin — Jadwal interview, Kandidat, Template pesan, jendela Jadwalkan ulang', async ({ admin }) => {
  const p = admin.page;
  const galat = rekam(p);
  for (const a of ['/hrd/jadwal-interview', '/hrd/jadwal-interview?chip=hari-ini', '/hrd', '/hrd/template-pesan?tab=psikotes', '/hrd/template-pesan?tab=interview']) {
    await p.goto(a);
    await p.waitForLoadState('networkidle');
  }
  await p.goto('/hrd/lamaran?tab=INTERVIEW&cari=Putaran3%20Uji');
  const ulang = p.getByRole('button', { name: 'Jadwalkan ulang' }).first();
  if (await ulang.count()) {
    await ulang.click();
    await expect(p.getByRole('dialog').last()).toBeVisible();
    await p.keyboard.press('Escape');
  }
  await p.waitForTimeout(2000);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});

test('konsol bersih: HRD biasa — Template pesan (baca saja), Jadwal interview', async ({ hrd1 }) => {
  const p = hrd1.page;
  const galat = rekam(p);
  for (const t of ['prescreening', 'psikotes', 'interview', 'tidak-lolos', 'surat-internal']) {
    await p.goto(`/hrd/template-pesan?tab=${t}`);
    await p.waitForLoadState('networkidle');
  }
  await p.goto('/hrd/jadwal-interview');
  await p.waitForLoadState('networkidle');
  await p.waitForTimeout(2000);
  console.log('GALAT', JSON.stringify(galat));
  expect(galat).toEqual([]);
});
