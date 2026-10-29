/**
 * Reproduksi & pengunci BUG-013 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * peramban sungguhan (server Next dalam proses, login akun HRD uji).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/modal-fokus.ts
 *
 * Jendela "Input lamaran", dibuka dengan PAPAN KETIK:
 *   1. fokus pindah ke dalam jendela begitu terbuka;
 *   2. 30 kali Tab (dan 10 kali Shift+Tab) tidak pernah keluar dari jendela;
 *   3. Esc menutup, lalu fokus kembali ke tombol pembukanya;
 *   4. setiap dialog di halaman punya nama yang bisa dibaca pembaca layar.
 * Tidak menulis apa pun ke database selain jam masuk akun uji.
 */
import '../../scripts/_staging-env';
import { chromium } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { BASE, nyalakanServer } from './_server';

let menyimpang = 0;
function hasil(nama: string, ok: boolean, rinci: string) {
  if (!ok) menyimpang++;
  console.log(`  ${ok ? 'sesuai ' : 'BUG    '} ${nama} — ${rinci}`);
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
  await page.goto(`${BASE}/hrd/lamaran`, { waitUntil: 'networkidle', timeout: 180_000 });

  const pembuka = page.getByRole('button', { name: /\+ Input lamaran/ });
  await pembuka.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Input lamaran' });
  await dialog.waitFor({ timeout: 60_000 });
  await page.waitForTimeout(300);

  const diDalam = () => dialog.evaluate((d) => d.contains(document.activeElement) && document.activeElement !== d);
  hasil('fokus pindah ke dalam jendela saat dibuka', await diDalam(), `activeElement di dalam = ${await diDalam()}`);

  let keluar = 0;
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    if (!(await diDalam())) keluar++;
  }
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Shift+Tab');
    if (!(await diDalam())) keluar++;
  }
  hasil('Tab/Shift+Tab tidak keluar dari jendela', keluar === 0, `${keluar}/40 tekanan membawa fokus ke halaman di belakang`);

  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached', timeout: 10_000 }).catch(() => undefined);
  const kembali = await pembuka.evaluate((b) => document.activeElement === b);
  hasil('Esc menutup & fokus kembali ke pembukanya', kembali, `fokus di pembuka = ${kembali}`);

  await peramban.close();
  server?.close();

  // 4. Nama dialog: statis, atas komponen yang menyusun dialognya.
  const { readFileSync } = await import('node:fs');
  const m = readFileSync('src/app/hrd/_ui/Modal.tsx', 'utf8');
  const bernama = m.includes('aria-labelledby') && /<h2[^>]*id=\{/.test(m);
  hasil('dialog tanpa label teks tetap bernama (aria-labelledby ke judul)', bernama, bernama ? 'ada' : 'judul ReactNode tanpa label → dialog tanpa nama');

  console.log(menyimpang ? `\n${menyimpang} pemeriksaan MENYIMPANG.` : '\nSemua sesuai.');
  await prisma.$disconnect();
  process.exit(menyimpang ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
