/**
 * Pengunci BUG-031 — STAGING SAJA, surat DITAHAN, baca saja, peramban ke
 * dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/aria-terpilih.ts
 * Halaman Kandidat: baris yang sedang dipilih diumumkan ke pembaca layar
 * (`aria-current`), bukan hanya ditandai warna bingkai — tepat satu baris.
 */
import { pastikanStaging } from './_pengaman';
import { chromium } from 'playwright-core';
import { BASE } from './_server';

async function main() {
  await pastikanStaging({ server: BASE });
  const peramban = await chromium.launch();
  const page = await peramban.newPage();
  await page.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByLabel('Email').fill('uji.admin@contoh.test');
  await page.getByLabel('Password', { exact: true }).fill(process.env.UJI_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await page.waitForURL(/\/hrd(\/)?$/, { timeout: 120_000 });
  await page.goto(`${BASE}/hrd`, { waitUntil: 'networkidle', timeout: 180_000 });
  const tombolBaris = page.locator('button.border-l-4');
  const n = await tombolBaris.count();
  if (n > 1) await tombolBaris.nth(1).click();
  await page.waitForTimeout(500);
  const terpilih = await page.locator('button.border-l-4[aria-current="true"]').count();
  await peramban.close();
  const ok = n === 0 || terpilih === 1;
  console.log(`  ${ok ? 'sesuai ' : 'BUG    '} baris terpilih ber-aria-current — ${terpilih} dari ${n} baris`);
  process.exit(ok ? 0 : 1);
}
main().catch((e) => {
  console.error(e);
  process.exit(2);
});
