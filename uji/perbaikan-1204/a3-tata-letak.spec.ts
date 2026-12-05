/** A3: tata letak Surat internal = template lain (baca saja). Potret ke perbaikan-uji-2026-12-04/gambar. */
import { join } from 'node:path';
import { test } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'perbaikan-uji-2026-12-04', 'gambar');
const AWALAN = process.env.POTRET_AWALAN ?? 'sesudah';

test('tata letak surat internal', async ({ admin }) => {
  const p = admin.page;
  for (const w of [1440, 1366]) {
    await p.setViewportSize({ width: w, height: 900 });
    for (const [nama, url] of [
      ['a3-surat-internal', '/hrd/template-pesan?tab=surat-internal&surat=jadwal'],
      ['a3-pembanding-psikotes', '/hrd/template-pesan?tab=psikotes'],
    ]) {
      await p.goto(url);
      await p.waitForTimeout(1500);
      const kartu = await p.locator('main .grid').first().evaluate((el) => {
        const anak = Array.from(el.children).map((c) => c.getBoundingClientRect());
        return anak.map((b) => `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}w`).join(' | ');
      }).catch(() => 'tanpa grid');
      console.log(`${w} ${nama}: ${kartu}`);
      await p.screenshot({ path: join(GAMBAR, `${AWALAN}-${nama}-${w}.png`), fullPage: true });
    }
  }
});
