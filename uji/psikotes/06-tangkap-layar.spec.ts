/**
 * Tangkapan layar hasil psikotes berdampingan dengan mockup-nya (M3, 23 Oktober
 * 2026). Bukan uji lolos/gagal — bahan tinjauan tata letak.
 *
 *   UJI_TANGKAP=1 npx playwright test -c uji/psikotes/playwright.config.ts 06
 *
 * Memakai sesi kandidat yang dibuat spek 05 (`uji/hasil/urutan-tafsir.json`).
 * Satu-satunya penulisan: keputusan "lanjut interview" atas sesi UJI itu, untuk
 * memotret kepala jendela baca-saja. Tidak mengirim surat apa pun.
 * Keluaran: `uji/hasil/tangkap-m3/*.png`.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser, Page } from '@playwright/test';
import { test, prisma, kirim } from '../bantu/uji';
import { tindakanBaris } from '../f1f2/bantu';
import { rebuildResultLink } from '../../src/lib/hasil-token';

const KELUAR = 'uji/hasil/tangkap-m3';
const MOCKUP = 'docs/mockup/hasil-psikotes';

async function mockup(browser: Browser, berkas: string): Promise<Buffer> {
  const p = await browser.newPage({ viewport: { width: 1360, height: 1000 } });
  await p.goto(pathToFileURL(resolve(MOCKUP, berkas)).href);
  await p.waitForTimeout(800);
  const b = await p.screenshot({ fullPage: true });
  await p.close();
  return b;
}

/** Dua gambar berdampingan: mockup kiri, aplikasi kanan. */
async function berdampingan(browser: Browser, nama: string, kiri: Buffer | null, kanan: Buffer, catatan: string) {
  const p = await browser.newPage({ viewport: { width: 2800, height: 1000 } });
  const img = (b: Buffer) => `data:image/png;base64,${b.toString('base64')}`;
  await p.setContent(`<!doctype html><body style="margin:0;font:14px system-ui;background:#fff">
    <p style="margin:12px 16px;color:#3f3f46">${catatan}</p>
    <div style="display:flex;gap:24px;align-items:flex-start;padding:0 16px 16px">
      <figure style="margin:0;flex:1"><figcaption style="font-weight:600;margin-bottom:6px">Mockup</figcaption>${
        kiri ? `<img style="width:100%;border:1px solid #e4e4e7" src="${img(kiri)}">` : '<p>(tidak ada mockup untuk layar ini)</p>'
      }</figure>
      <figure style="margin:0;flex:1"><figcaption style="font-weight:600;margin-bottom:6px">Aplikasi</figcaption><img style="width:100%;border:1px solid #e4e4e7" src="${img(kanan)}"></figure>
    </div></body>`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: true });
  await p.close();
}

async function bukaTinjau(page: Page, posisi: string, tab: string, nama: string) {
  await page.goto(`/hrd/lamaran?tab=${tab}&posisi=${posisi}`);
  await tindakanBaris(page, nama, /Tinjau hasil/);
  await page.getByRole('dialog', { name: 'Hasil psikotes' }).waitFor();
  await page.waitForTimeout(1500);
}

test('Tangkapan layar M3 berdampingan dengan mockup', async ({ admin, browser }) => {
  test.skip(!process.env.UJI_TANGKAP, 'UJI_TANGKAP belum diisi.');
  test.setTimeout(15 * 60_000);
  mkdirSync(KELUAR, { recursive: true });

  const { sesiId } = JSON.parse(readFileSync('uji/hasil/urutan-tafsir.json', 'utf8')) as { sesiId: string };
  const sesi = await prisma.testSession.findUniqueOrThrow({
    where: { id: sesiId },
    select: { positionId: true, applications: { select: { applicantName: true }, take: 1 } },
  });
  const nama = sesi.applications[0].applicantName!;
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 2600 });

  // ---- Tinjau hasil, tab Psikotes (keputusan bisa diambil) ----
  await bukaTinjau(page, sesi.positionId!, 'PSIKOTES', nama);
  const dlg = page.getByRole('dialog', { name: 'Hasil psikotes' });
  const pasangan: [RegExp, string | null, string][] = [
    [/PAPI/, 'Hasil-PAPI.dc.html', 'papi'],
    [/CFIT/, 'Hasil-CFIT.dc.html', 'cfit'],
    [/Kraepelin/, null, 'kraepelin'],
    [/DISC/, 'Hasil-DISC.dc.html', 'disc'],
    [/Belbin/, 'Hasil-Belbin.dc.html', 'belbin'],
  ];
  for (const [pola, mk, n] of pasangan) {
    await dlg.getByRole('tab', { name: pola }).first().click();
    await page.waitForTimeout(1200);
    const isi = await dlg.locator('> div').first().screenshot();
    await berdampingan(browser, `tinjau-${n}`, mk ? await mockup(browser, mk) : null, isi, `Tinjau hasil · tab ${n} · data UJI (bukan data mockup)`);
  }

  // ---- Pop-up Kirim hasil ke user ----
  await dlg.getByRole('button', { name: /^Kirim hasil ke user$/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${KELUAR}/kirim-hasil-popup.png` });
  await page.keyboard.press('Escape');

  // ---- Kepala baca-saja (sudah diputuskan, tab Interview) ----
  await kirim(admin.api, `/api/hrd/sessions/${sesiId}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'UJI-PSIKOTES — tangkap layar' });
  await bukaTinjau(page, sesi.positionId!, 'INTERVIEW', nama);
  await berdampingan(
    browser,
    'tinjau-baca-saja',
    await mockup(browser, 'Hasil-PAPI.dc.html'),
    await page.getByRole('dialog', { name: 'Hasil psikotes' }).locator('> div').first().screenshot(),
    'Tinjau hasil dibuka dari tab Interview — keputusan di kepala, tanpa bilah keputusan, tanpa tautan',
  );

  // ---- /u ----
  const tl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { tokenId: true } });
  const u = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  await u.goto(new URL(rebuildResultLink(tl.tokenId)).pathname.replace(/^/, process.env.UJI_BASE_URL || 'http://localhost:3200'));
  await u.waitForTimeout(1200);
  await berdampingan(browser, 'u-papi', await mockup(browser, 'Hasil-User.dc.html'), await u.screenshot({ fullPage: true }), '/u — tab PAPI (salinan beku)');
  await u.mouse.wheel(0, 1600);
  await u.waitForTimeout(500);
  await u.screenshot({ path: `${KELUAR}/u-bilah-menempel.png` });
  await u.emulateMedia({ media: 'print' });
  // `beforeprint` peramban sungguhan — penangan PanelTab membuka setiap lipatan.
  await u.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const tertutup = await u.evaluate(() => Array.from(document.querySelectorAll('details')).filter((d) => !d.open).length);
  console.log(`/u cetak: ${tertutup} <details> masih tertutup sesudah beforeprint`);
  await u.waitForTimeout(500);
  await u.screenshot({ path: `${KELUAR}/u-cetak.png`, fullPage: true });
  await u.pdf({ path: `${KELUAR}/u-cetak.pdf`, format: 'A4' }).catch(() => undefined);
  await u.close();
});
