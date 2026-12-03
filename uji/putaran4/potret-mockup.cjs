const { chromium } = require('@playwright/test');
const path = require('node:path');
(async () => {
  const dir = path.resolve(__dirname, '..', '..', '..', 'kajian-pengaturan-2026-12-02', 'mockup-fitur-berikutnya');
  const keluar = path.resolve(__dirname, '..', '..', '..', 'putaran4-2026-12-03', 'gambar');
  const b = await chromium.launch();
  for (const [f, w, h] of [['InboxPerluDicek',1440,900],['LolosCvPeringatan',900,480],['DaftarHitam',1440,900],['TambahDaftarHitam',900,820],['TidakLolosDaftarHitam',900,900],['TinjauCatatan',1000,1020],['KandidatPrivasi',390,844],['SuratInternalTemplate',1440,1640],['SuratInternalPenanda',1000,900]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto('file:///' + path.join(dir, `${f}.dc.html`).split(path.sep).join('/'));
    await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(keluar, `mockup-${f}.png`) });
    await p.close();
  }
  await b.close();
  console.log('ok');
})();
