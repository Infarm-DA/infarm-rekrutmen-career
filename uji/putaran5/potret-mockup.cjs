const { chromium } = require('@playwright/test');
const path = require('node:path');
(async () => {
  const dir = path.resolve(__dirname, '..', '..', '..', 'kajian-pengaturan-2026-12-02', 'mockup-fitur-berikutnya');
  const keluar = path.resolve(__dirname, '..', '..', '..', 'akhir-2026-12-03', 'gambar');
  const b = await chromium.launch();
  for (const [f, w, h] of [['AiPengaturan',1440,1100],['AiTinjauRingkasan',1000,1400],['AiUserRingkasan',900,460],['PenegasanDaftar',1440,1500],['PenegasanContoh',1000,1240]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto('file:///' + path.join(dir, `${f}.dc.html`).split(path.sep).join('/'));
    await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(keluar, `mockup-${f}.png`) });
    await p.close();
  }
  await b.close();
  console.log('ok');
})();
