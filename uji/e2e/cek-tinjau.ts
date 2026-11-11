/**
 * Pemeriksa ulang langkah 5 alur-psikotes.ts (Tinjau hasil) atas kandidat E2E
 * terakhir — STAGING SAJA, surat DIALIHKAN. Akun HRD uji sendiri, dicatat di
 * uji/hasil/e2e-ids.json (dibuang `npm run uji:e2e:bersihkan -- --hapus`).
 */
import { pastikanStaging } from '../audit/_pengaman';
import { readFileSync, writeFileSync } from 'node:fs';
import { hash } from 'bcryptjs';
import { chromium } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { BASE } from '../audit/_server';

async function main() {
  await pastikanStaging({ server: BASE, surat: 'ALIHKAN' });
  const ids = JSON.parse(readFileSync('uji/hasil/e2e-ids.json', 'utf8'));
  const sandi = `E2E-cek-${Date.now()}!`;
  const akun = await prisma.hrdUser.create({ data: { email: `uji-audit.e2e.cek${Date.now()}@contoh.test`, name: 'UJI-AUDIT — Cek', role: 'ADMIN', passwordHash: await hash(sandi, 12), isActive: true } });
  ids.hrd.push(akun.id);
  writeFileSync('uji/hasil/e2e-ids.json', JSON.stringify(ids, null, 2));
  const lam = await prisma.application.findFirstOrThrow({ where: { id: { in: ids.lamaran } }, orderBy: { receivedAt: 'desc' }, select: { applicantName: true, positionId: true, testSessionId: true } });
  // Soal CFIT yang tidak tersimpan.
  const cfit = await prisma.testAttempt.findFirst({ where: { testSessionId: lam.testSessionId!, testDefinition: { code: 'CFIT' } }, select: { id: true, testDefinitionId: true } });
  if (cfit) {
    const ada = new Set((await prisma.rawResponse.findMany({ where: { testAttemptId: cfit.id }, select: { itemNumber: true } })).map((r) => r.itemNumber));
    const semua = await prisma.testItem.findMany({ where: { testDefinitionId: cfit.testDefinitionId, isActive: true }, select: { itemNumber: true } });
    console.log(`  CFIT tidak tersimpan: soal ${semua.map((s) => s.itemNumber).filter((n) => !ada.has(n)).join(', ')}`);
  }
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByLabel('Email').fill(akun.email);
  await page.getByLabel('Password', { exact: true }).fill(sandi);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await page.waitForURL(/\/hrd(\/)?$/, { timeout: 120_000 });
  await page.goto(`${BASE}/hrd/lamaran?tab=PSIKOTES&posisi=${lam.positionId}`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByRole('row', { name: new RegExp(lam.applicantName!) }).getByRole('button', { name: /Tinjau hasil/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText(/Membaca hasil/).waitFor({ state: 'detached', timeout: 120_000 }).catch(() => undefined);
  let gagal = 0;
  for (const nama of ['PAPI', 'DISC', 'Belbin', 'Kraepelin', 'CFIT']) {
    const ok = await dialog.getByText(new RegExp(nama)).first().isVisible();
    if (!ok) gagal++;
    console.log(`  ${ok ? 'sesuai ' : 'GAGAL  '} Tinjau hasil memuat ${nama}`);
  }
  await page.screenshot({ path: 'uji/hasil/e2e-psikotes/tinjau-hasil.png', fullPage: true });
  await browser.close();
  await prisma.$disconnect();
  process.exit(gagal ? 1 : 0);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
