/** A2: tombol B di Surat internal membungkus potongan yang dipilih — baca saja (TIDAK menyimpan). */
import type { Locator, Page } from '@playwright/test';
import { test } from '../bantu/uji';

async function pilihTeks(kotak: Locator, cari: string) {
  await kotak.evaluate((el, cari) => {
    const jalan = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = jalan.nextNode(); n; n = jalan.nextNode()) {
      const i = (n.textContent ?? '').indexOf(cari);
      if (i < 0) continue;
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + cari.length);
      const s = document.getSelection()!;
      s.removeAllRanges();
      s.addRange(r);
      return;
    }
    throw new Error('teks tidak ada: ' + cari);
  }, cari);
}

async function isiBersih(p: Page, kotak: Locator, teks: string) {
  await kotak.click();
  await p.keyboard.press('Control+A');
  await p.keyboard.press('Delete');
  await p.keyboard.insertText(teks);
}

test('tombol B membungkus pilihan yang tepat', async ({ admin }) => {
  const p = admin.page;
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=batal');
  const kotak = p.getByRole('textbox', { name: 'Isi surat' });
  const pr = p.locator('text=Pratinjau — surat pembatalan').locator('..');
  for (const [cara, potong] of [
    ['tengah', 'dijadwalkan ulang'],
    ['akhir', 'dijadwalkan ulang.'],
    ['awal', 'Kalau berhalangan'],
    ['bergeser (kejadian pemilik)', 'n ulang.'],
    ['awal bergeser', 'au berhalangan'],
  ] as const) {
    // Halaman segar tiap kasus: sesudah Ctrl+A → Delete, gaya tebal kasus sebelumnya terbawa ke ketikan baru.
    await p.goto('/hrd/template-pesan?tab=surat-internal&surat=batal');
    await isiBersih(p, kotak, 'Kalau berhalangan, segera kabari tim supaya dijadwalkan ulang.\nBaris dua.');
    await pilihTeks(kotak, potong);
    await p.getByRole('button', { name: 'B', exact: true }).first().click();
    await p.waitForTimeout(300);
    await kotak.evaluate((el) => (el as HTMLElement).blur());
    await p.waitForTimeout(300);
    console.log(`[${cara}] kotak:`, (await kotak.innerHTML()).replace(/class="[^"]*"/g, ''));
    console.log(`[${cara}] pratinjau:`, (await pr.innerText()).match(/Kalau[^\n]*/)?.[0], '| tebal:', (await pr.locator('strong').allInnerTexts()).join(' / '));
    await pr.screenshot({ path: `../perbaikan-uji-2026-12-04/gambar/sesudah-u3-pratinjau-${cara.split(' ').join('-').replace(/[()]/g, '')}-1440.png` });
  }
});
