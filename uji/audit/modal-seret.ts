/**
 * Reproduksi & pengunci BUG-012 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * peramban sungguhan (server Next dalam proses, login akun HRD uji).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/modal-seret.ts
 *
 * Buka jendela "Input lamaran", ketik di kotak isian, lalu:
 *   1. tekan tetikus DI DALAM kotak isian dan lepaskan di latar gelap
 *      (gerakan memilih teks yang kebablasan) → jendela HARUS tetap terbuka;
 *   2. klik biasa di latar gelap → jendela BOLEH tertutup (kontrol).
 * Tidak menulis apa pun ke database selain jam masuk akun uji.
 */
import '../../scripts/_staging-env';
import { chromium, type Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { BASE, nyalakanServer } from './_server';

async function bukaJendela(page: Page) {
  await page.goto(`${BASE}/hrd/lamaran`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByRole('button', { name: /\+ Input lamaran/ }).click({ timeout: 120_000 });
  const dialog = page.getByRole('dialog', { name: 'Input lamaran' });
  await dialog.waitFor({ timeout: 60_000 });
  // Tab bawaannya "Tarik email" — pindah ke "Ketik manual". Tombol "Tarik
  // email sekarang" sengaja TIDAK disentuh.
  await dialog.getByText('Ketik manual', { exact: true }).click();
  const kotak = dialog.getByPlaceholder('Budi Santoso');
  await kotak.fill('UJI-AUDIT — teks yang sedang diketik');
  return { dialog, kotak };
}

async function main() {
  const server = await nyalakanServer();
  const peramban = await chromium.launch();
  const page = await peramban.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.locator('input[name="email"]').fill('uji.admin@contoh.test');
  await page.locator('input[name="password"]').fill(process.env.UJI_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/hrd/login'), { timeout: 120_000 });

  let menyimpang = 0;
  {
    const { dialog, kotak } = await bukaJendela(page);
    const b = (await kotak.boundingBox())!;
    await page.mouse.move(b.x + b.width - 5, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(8, 8, { steps: 8 }); // pojok kiri atas = latar gelap
    await page.mouse.up();
    await page.waitForTimeout(500);
    const masihBuka = await dialog.isVisible();
    if (!masihBuka) menyimpang++;
    console.log(`  ${masihBuka ? 'sesuai ' : 'BUG    '} seret dari kotak isian, lepas di latar — jendela ${masihBuka ? 'tetap terbuka' : 'TERTUTUP, isian hilang'}`);
  }
  {
    const { dialog } = await bukaJendela(page);
    await page.mouse.click(8, 8);
    await page.waitForTimeout(500);
    const tertutup = !(await dialog.isVisible());
    if (!tertutup) menyimpang++;
    console.log(`  ${tertutup ? 'sesuai ' : 'BUG    '} kontrol: klik biasa di latar menutup jendela — ${tertutup ? 'tertutup' : 'TIDAK tertutup'}`);
  }

  await peramban.close();
  server?.close();
  console.log(menyimpang ? `\n${menyimpang} pemeriksaan MENYIMPANG.` : '\nSemua sesuai.');
  await prisma.$disconnect();
  process.exit(menyimpang ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
