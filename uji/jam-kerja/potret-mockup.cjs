const { chromium } = require('@playwright/test');
const path = require('node:path');
(async () => {
  const dir = path.resolve(__dirname, '..', '..', '..', 'kajian-pengaturan-2026-12-02', 'mockup-jam-kerja');
  const keluar = path.resolve(__dirname, '..', '..', '..', 'jam-kerja-2026-12-03', 'gambar');
  const b = await chromium.launch();
  for (const [f, w, h] of [['Main', 1440, 900], ['JamKerjaUbah', 1000, 760], ['BatasWaktu', 1440, 900], ['BatasDiam', 1440, 900], ['HrdBiasa', 1440, 700]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto('file:///' + path.join(dir, `${f}.dc.html`).split(path.sep).join('/'));
    await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(keluar, `mockup-${f}.png`) });
    await p.close();
  }
  await b.close();
  console.log('ok');
})();
