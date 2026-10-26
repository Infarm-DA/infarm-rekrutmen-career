/**
 * Perbaikan 26 Oktober 2026 — butir 7: penyunting tebal/miring di Template
 * pesan. TIDAK menyimpan apa pun (template tidak ditekan Simpan) — data
 * staging tidak berubah.
 */
import { mkdirSync } from 'node:fs';
import { test, expect } from '../bantu/uji';

const KELUAR = process.env.UJI_TANGKAP ?? 'uji/hasil/tangkap-perbaikan';
mkdirSync(KELUAR, { recursive: true });

test('penyunting: Ctrl+B, tombol I, tempel HTML, chip penanda, pratinjau berformat', async ({ admin }) => {
  const { page } = admin;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/hrd/template-pesan?tab=tidak-lolos');
  const buat = page.getByRole('button', { name: 'Buat template' });
  if (await buat.count()) await buat.first().click();

  const kotak = page.getByRole('textbox', { name: 'Isi template' });
  await expect(kotak).toBeVisible();
  // Bersihkan, lalu ketik dengan gaya.
  await kotak.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.type('Halo ');
  await page.keyboard.press('Control+B');
  await page.keyboard.type('penting');
  await page.keyboard.press('Control+B');
  await page.keyboard.type(' lalu ');
  await page.getByRole('button', { name: 'I', exact: true }).click();
  await page.keyboard.type('miring');
  await page.getByRole('button', { name: 'I', exact: true }).click();
  await page.keyboard.type(' biasa.');
  await page.keyboard.press('Enter');

  // Tempel HTML berwarna & berukuran: hanya teks + tebal/miring yang tersisa.
  await kotak.evaluate((el) => {
    const dt = new DataTransfer();
    dt.setData(
      'text/html',
      '<p style="color:red;font-size:30px">Dari <b>Word</b> dan <span style="font-style:italic">Docs</span> <u>garis</u></p>',
    );
    dt.setData('text/plain', 'Dari Word dan Docs garis');
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });

  // Chip penanda lewat tombol Sisipkan.
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '{{nama}}' }).click();

  // DOM penyunting: tidak ada * atau _ yang tampil; ada b/i; chip tidak bisa disunting.
  const html = await kotak.innerHTML();
  expect(html).toContain('<b>penting</b>');
  expect(html).toContain('<i>miring</i>');
  expect(html).toContain('<b>Word</b>');
  expect(html).not.toMatch(/color|font-size|<u>/);
  expect(await kotak.innerText()).not.toMatch(/[*_]/);
  await expect(kotak.locator('[data-penanda="nama"][contenteditable="false"]')).toHaveCount(1);

  // Pratinjau: berformat, tanpa tanda bintang/garis bawah.
  const pratinjau = page.locator('p', { hasText: 'Pratinjau · kandidat contoh' }).locator('xpath=..');
  await expect(pratinjau.locator('strong', { hasText: 'penting' })).toBeVisible();
  await expect(pratinjau.locator('em', { hasText: 'miring' })).toBeVisible();
  await expect(pratinjau.locator('em', { hasText: 'Docs' })).toBeVisible();
  const teksPratinjau = await pratinjau.innerText();
  expect(teksPratinjau).not.toContain('*penting*');

  // Tombol B tampak aktif saat kursor di teks tebal.
  await kotak.locator('b', { hasText: 'penting' }).click();
  await expect(page.getByRole('button', { name: 'B', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: `${KELUAR}/penyunting-template-1440.png` });

  // Saat kursor keluar, isi digambar ulang dari teks tersimpan — tetap sama.
  await page.locator('h1').first().click();
  expect(await kotak.innerHTML()).toContain('<b>penting</b>');
});
