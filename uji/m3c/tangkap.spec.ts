/**
 * M3c — tangkapan layar jendela Tinjau hasil (dan /u) SEBELUM dan SESUDAH
 * perapian, pada lebar 1366 dan 1920, untuk SATU kandidat UJI yang sama.
 *
 *   UJI_TAHAP=sebelum npx playwright test -c uji/m3c/playwright.config.ts
 *   UJI_TAHAP=sesudah npx playwright test -c uji/m3c/playwright.config.ts
 *
 * Kandidatnya dibuat sekali (lowongan berisi kelima tes, dikerjakan lewat API
 * kandidat) dan id sesinya disimpan di uji/hasil/m3c-sesi.json; jalan kedua
 * memakai yang sama, jadi kedua set gambar menunjukkan data yang sama.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, prisma, kirim, buatLinkTes, kerjakanTes, sesiDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, kode, lolosCv, tambahUser, tindakanBaris } from '../f1f2/bantu';
import { rebuildResultLink } from '../../src/lib/hasil-token';

const TAHAP = process.env.UJI_TAHAP ?? 'sebelum';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-m3c.';
const KELUAR = `uji/hasil/tangkap-m3c/${TAHAP}`;
const SIMPAN = 'uji/hasil/m3c-sesi.json';
const LEBAR = [1366, 1920] as const;
const TAB: [RegExp, string][] = [
  [/PAPI/, 'papi'],
  [/CFIT/, 'cfit'],
  [/Kraepelin/, 'kraepelin'],
  [/DISC/, 'disc'],
  [/Belbin/, 'belbin'],
];

type Simpan = { sesiId: string; positionId: string; nama: string; lamaranId: string };

async function siapkan(admin: Parameters<typeof buatLowongan>[0], anon: Parameters<typeof kerjakanTes>[0]): Promise<Simpan> {
  if (existsSync(SIMPAN)) {
    const s = JSON.parse(readFileSync(SIMPAN, 'utf8')) as Simpan;
    if (await prisma.testSession.findUnique({ where: { id: s.sesiId }, select: { id: true } })) return s;
  }
  const L = await buatLowongan(admin, { nama: 'Tangkap layar', tes: ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'] });
  const k = await buatKandidat(admin, L.id, 'Tangkap layar', `${EMAIL}${kode()}@contoh.test`);
  await lolosCv(admin, k);
  const link = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link.link!, { nama: k.nama, email: k.email });
  const s: Simpan = { sesiId: await sesiDari(k.id), positionId: L.id, nama: k.nama, lamaranId: k.id };
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(SIMPAN, JSON.stringify(s, null, 2));
  return s;
}

async function bukaTinjau(page: Page, s: Simpan, tab: string) {
  await page.goto(`/hrd/lamaran?tab=${tab}&posisi=${s.positionId}`);
  await tindakanBaris(page, s.nama, /Tinjau hasil/);
  await page.getByRole('dialog', { name: 'Hasil psikotes' }).waitFor();
  await page.waitForTimeout(1500);
}

async function potretTab(page: Page, lebar: number, awalan: string) {
  const dlg = page.getByRole('dialog', { name: 'Hasil psikotes' });
  for (const [pola, n] of TAB) {
    await dlg.getByRole('tab', { name: pola }).first().click();
    // Status hitung ulang selesai dibaca (bentuk lama maupun bilah satu baris M3c).
    await dlg
      .getByText(/Dihitung ulang|Tidak bisa dihitung ulang|tidak terbaca/)
      .first()
      .waitFor({ timeout: 60_000 })
      .catch(() => undefined);
    await page.waitForTimeout(800);
    await dlg.locator('> div').first().screenshot({ path: `${KELUAR}/${awalan}-${n}-${lebar}.png` });
  }
}

test('Tinjau hasil & /u — tangkapan layar M3c', async ({ admin, anon, browser }) => {
  test.setTimeout(40 * 60_000);
  mkdirSync(KELUAR, { recursive: true });
  const s = await siapkan(admin, anon);
  const page = admin.page;

  // 1. Belum diputuskan (tab Psikotes): kedua lebar, kelima tab.
  //    Tinggi jendela setinggi layar — dibuat tinggi supaya isi utama terekam.
  //    Jalan kedua: keputusan jalan pertama dicabut dulu supaya keadaannya sama.
  const sesi = await prisma.testSession.findUniqueOrThrow({ where: { id: s.sesiId }, select: { hiringDecision: true } });
  if (sesi.hiringDecision !== null) {
    await kirim(admin.api, `/api/hrd/sessions/${s.sesiId}`, { action: 'DECIDE', decision: null });
  }
  for (const lebar of LEBAR) {
    await page.setViewportSize({ width: lebar, height: 1600 });
    await bukaTinjau(page, s, 'PSIKOTES');
    await potretTab(page, lebar, 'tinjau');
    await page.keyboard.press('Escape');
  }
  await kirim(admin.api, `/api/hrd/sessions/${s.sesiId}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'UJI-M3C — tangkap layar' });

  // 2. Sudah diputuskan, dibuka dari tab Interview (hanya dibaca).
  for (const lebar of LEBAR) {
    await page.setViewportSize({ width: lebar, height: 1600 });
    await bukaTinjau(page, s, 'INTERVIEW');
    await potretTab(page, lebar, 'baca-saja');
    await page.keyboard.press('Escape');
  }

  // 3. /u — tautan hasil ke user peminta (surat ditahan dev:staging).
  let tl = await prisma.resultLink.findFirst({ where: { testSessionId: s.sesiId }, select: { tokenId: true } });
  if (!tl) {
    const user = await tambahUser(admin, s.positionId, 'Pengguna M3c', `${EMAIL}user.${kode()}@contoh.test`, { terimaPsikotes: true });
    await kirim(admin.api, `/api/hrd/sessions/${s.sesiId}/kirim-hasil`, { userIds: [user.id] });
    tl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: s.sesiId }, select: { tokenId: true } });
  }
  for (const lebar of LEBAR) {
    const u = await browser.newPage({ viewport: { width: lebar, height: 1200 } });
    await u.goto(`${process.env.UJI_BASE_URL ?? 'http://127.0.0.1:3400'}${new URL(rebuildResultLink(tl.tokenId)).pathname}`);
    await u.waitForTimeout(2000);
    for (const [pola, n] of TAB) {
      const t = u.getByRole('tab', { name: pola }).first();
      if (!(await t.count())) continue;
      await t.click();
      await u.waitForTimeout(800);
      await u.screenshot({ path: `${KELUAR}/u-${n}-${lebar}.png`, fullPage: true });
    }
    await u.close();
  }
});

/**
 * Gambar berdampingan SEBELUM | SESUDAH (+ mockup untuk PAPI & CFIT) di
 * uji/hasil/tangkap-m3c/banding/. Jalan sesudah kedua set gambar ada.
 */
test('Banding SEBELUM | SESUDAH', async ({ browser }) => {
  test.skip(!existsSync('uji/hasil/tangkap-m3c/sebelum') || !existsSync('uji/hasil/tangkap-m3c/sesudah'), 'butuh kedua set');
  const { resolve } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  const keluar = 'uji/hasil/tangkap-m3c/banding';
  mkdirSync(keluar, { recursive: true });
  const img = (p: string) => (existsSync(p) ? `data:image/png;base64,${readFileSync(p).toString('base64')}` : '');
  const mockup = async (berkas: string) => {
    const p = await browser.newPage({ viewport: { width: 1360, height: 1000 } });
    await p.goto(pathToFileURL(resolve('docs/mockup/hasil-psikotes', berkas)).href);
    await p.waitForTimeout(800);
    const b = await p.screenshot({ fullPage: true });
    await p.close();
    return `data:image/png;base64,${b.toString('base64')}`;
  };
  const MOCK: Record<string, string> = { papi: 'Hasil-PAPI.dc.html', cfit: 'Hasil-CFIT.dc.html' };
  for (const awalan of ['tinjau', 'baca-saja', 'u']) {
    for (const [, n] of TAB) {
      for (const lebar of LEBAR) {
        const nama = `${awalan}-${n}-${lebar}.png`;
        const kiri = img(`uji/hasil/tangkap-m3c/sebelum/${nama}`);
        const kanan = img(`uji/hasil/tangkap-m3c/sesudah/${nama}`);
        if (!kiri || !kanan) continue;
        const mk = awalan !== 'u' && MOCK[n] ? await mockup(MOCK[n]) : '';
        const kolom = (judul: string, src: string) =>
          `<figure style="margin:0;flex:1"><figcaption style="font-weight:600;margin-bottom:6px">${judul}</figcaption><img style="width:100%;border:1px solid #e4e4e7" src="${src}"></figure>`;
        const p = await browser.newPage({ viewport: { width: mk ? 3600 : 2600, height: 1000 } });
        await p.setContent(`<!doctype html><body style="margin:0;font:14px system-ui;background:#fff">
          <p style="margin:12px 16px;color:#3f3f46">${awalan} · ${n} · lebar ${lebar} · data UJI (bukan data mockup)</p>
          <div style="display:flex;gap:24px;align-items:flex-start;padding:0 16px 16px">
            ${mk ? kolom('Mockup', mk) : ''}${kolom('SEBELUM', kiri)}${kolom('SESUDAH (M3c)', kanan)}
          </div></body>`);
        await p.waitForTimeout(300);
        await p.screenshot({ path: `${keluar}/${nama}`, fullPage: true });
        await p.close();
      }
    }
  }
});
