const { chromium } = require('@playwright/test');
const path = require('node:path');
(async () => {
  const dir = path.resolve(__dirname, '..', '..', '..', 'kajian-pengaturan-2026-12-02', 'mockup-fitur-berikutnya');
  const keluar = path.resolve(__dirname, '..', '..', '..', 'lanjutan-2026-12-03', 'gambar');
  const b = await chromium.launch();
  for (const [f, w, h] of [['RingkasanPenerima',1000,1180],['Alasan',1440,1640],['UbahAlasan',900,640],['SuratJadwal',900,1320],['SuratBatal',900,900],['SuratHasil',900,1320]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto('file:///' + path.join(dir, `${f}.dc.html`).split(path.sep).join('/'));
    await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(keluar, `mockup-${f}.png`) });
    await p.close();
  }
  await b.close();
  console.log('ok');
})();
