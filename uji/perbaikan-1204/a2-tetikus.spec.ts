/** A2: pilihan TETIKUS lalu tombol B — baca saja (TIDAK menyimpan). */
import type { Locator, Page } from '@playwright/test';
import { test } from '../bantu/uji';

async function kotakHuruf(kotak: Locator, cari: string, ke: number) {
  return kotak.evaluate((el, [cari, ke]) => {
    const jalan = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = jalan.nextNode(); n; n = jalan.nextNode()) {
      const i = (n.textContent ?? '').indexOf(cari as string);
      if (i < 0) continue;
      const r = document.createRange();
      r.setStart(n, i + (ke as number));
      r.setEnd(n, i + (ke as number) + 1);
      const b = r.getBoundingClientRect();
      return { x: b.left, y: b.top + b.height / 2, w: b.width };
    }
    throw new Error('tidak ada');
  }, [cari, ke] as const);
}

test('pilihan tetikus', async ({ admin }) => {
  const p: Page = admin.page;
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=batal');
  const kotak = p.getByRole('textbox', { name: 'Isi surat' });
  const B = p.getByRole('button', { name: 'B', exact: true }).first();
  const teks = 'Kalau berhalangan, segera kabari tim supaya dijadwalkan ulang.\nBaris dua.';
  const cari = 'dijadwalkan ulang.';
  for (const cara of ['seret-dari-kiri', 'seret-dari-kanan', 'klikganda-shift']) {
    await kotak.click();
    await p.keyboard.press('Control+A');
    await p.keyboard.press('Delete');
    await p.keyboard.insertText(teks);
    const a = await kotakHuruf(kotak, cari, 0);
    const z = await kotakHuruf(kotak, cari, cari.length - 1);
    if (cara === 'seret-dari-kiri') {
      await p.mouse.move(a.x + 1, a.y); await p.mouse.down(); await p.mouse.move(z.x + z.w + 2, z.y, { steps: 8 }); await p.mouse.up();
    } else if (cara === 'seret-dari-kanan') {
      await p.mouse.move(z.x + z.w + 2, z.y); await p.mouse.down(); await p.mouse.move(a.x + 1, a.y, { steps: 8 }); await p.mouse.up();
    } else {
      await p.mouse.dblclick(a.x + 4, a.y); await p.keyboard.down('Shift'); await p.mouse.click(z.x + z.w + 2, z.y); await p.keyboard.up('Shift');
    }
    console.log(`[${cara}] terpilih: "${await p.evaluate(() => document.getSelection()?.toString())}"`);
    await B.click();
    await p.waitForTimeout(300);
    console.log(`[${cara}] kotak:`, (await kotak.innerHTML()).replace(/class="[^"]*"/g, '').slice(0, 120));
  }
});
