/**
 * Screenshot pembanding /u (Tahap 2 rencana 9j) — mockup vs hasil, 390×844.
 * STAGING SAJA, surat DITAHAN. Tidak menekan tombol kirim apa pun.
 *
 *   UJI_BASE=http://localhost:3500 STAGING_ENV_BERKAS=.env.staging.audit \
 *   PAPAN_DIR=<folder berisi papan-5.png & papan-6.png> npx tsx uji/mockup-banding/foto-u.ts
 *
 * Papan mockup dirender dari `docs/mockup/interview/Mockup Tab Interview.html`
 * (satu iframe per papan, lebar aslinya). Hasil: `NN-…-hasil.png` (aplikasi),
 * `NN-…-mockup.png` (papan), dan `NN-…-banding.png` (keduanya berdampingan).
 */
import { buka, diam, mulai, selesai } from '../screenshot/_bersama';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const AKAR = 'uji/hasil/mockup-banding';
const data = JSON.parse(readFileSync(join(AKAR, '_data.json'), 'utf8')) as {
  users: { email: string }[];
  kandidat: Record<string, { uLink: Record<string, string> }>;
};
const PAPAN = process.env.PAPAN_DIR ?? '';

async function main() {
  const browser = await mulai();
  // Perilaku PONSEL (bilah gulir melayang): Chromium desktop mencadangkan 15px
  // untuk bilah gulir karena `scrollbar-gutter: stable` di globals.css, sehingga
  // isi /u terpotret 15px lebih sempit daripada di ponsel sungguhan.
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  });
  const p = await ctx.newPage();
  const layar: [string, string, string, number][] = [
    ['01-u-ponsel-formulir-kosong', 'hendra', data.users[1].email, 5],
    ['02-u-ponsel-sesudah-mengisi', 'dewi', data.users[0].email, 6],
  ];
  for (const [nama, kandidat, email, papan] of layar) {
    const url = data.kandidat[kandidat].uLink[email];
    await buka(p, new URL(url).pathname);
    await p.getByRole('tab', { name: /Penilaian interview/ }).first().click();
    await diam(p, 800);
    await p.evaluate(() => window.scrollTo(0, 0));
    const hasil = join(AKAR, `${nama}-hasil.png`);
    await p.screenshot({ path: hasil, fullPage: true });
    const sumber = join(PAPAN, `papan-${papan}.png`);
    if (!existsSync(sumber)) throw new Error(`papan mockup tidak ada: ${sumber}`);
    const mockup = join(AKAR, `${nama}-mockup.png`);
    copyFileSync(sumber, mockup);
    // Berdampingan: kiri mockup, kanan hasil, sama-sama 390px, rata atas.
    const html = resolve(AKAR, `_${nama}.html`);
    writeFileSync(
      html,
      `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff;font:13px system-ui">
<div style="display:flex;gap:24px;padding:16px;align-items:flex-start">
<figure style="margin:0"><figcaption style="margin-bottom:6px"><b>Mockup</b> — papan ${papan}</figcaption><img src="${pathToFileURL(resolve(mockup)).href}" style="width:390px;border:1px solid #ddd"></figure>
<figure style="margin:0"><figcaption style="margin-bottom:6px"><b>Hasil</b> — staging, 390×844</figcaption><img src="${pathToFileURL(resolve(hasil)).href}" style="width:390px;border:1px solid #ddd"></figure>
</div></body>`,
    );
    const b = await ctx.newPage();
    await b.setViewportSize({ width: 860, height: 900 });
    await b.goto(pathToFileURL(html).href);
    await diam(b, 500);
    await b.screenshot({ path: join(AKAR, `${nama}-banding.png`), fullPage: true });
    await b.close();
    console.log(`  ✓ ${nama}`);
  }
  await ctx.close();
  await selesai();
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
