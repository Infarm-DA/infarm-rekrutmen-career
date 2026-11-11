/**
 * Reproduksi & pengunci BUG-030 — STAGING SAJA, surat DITAHAN, peramban ke
 * dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/hydration-waktu.ts
 * Sesi uji dibuat kedaluwarsa SESAAT setelah halamannya disusun server, lalu
 * halaman sesi dibuka. Kalau "kedaluwarsa" dihitung ulang di peramban, hasil
 * server & peramban berbeda → React melaporkan hydration mismatch di konsol.
 * Beberapa selisih waktu dicoba; keluar 1 kalau ada satu saja mismatch.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { createTestSession } from '../../src/lib/sessions';
import { BASE } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };

async function main() {
  await pastikanStaging({ server: BASE });
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });
  const { session } = await createTestSession({ testCodes: ['PAPI'], invitedEmail: `uji-audit.${Date.now()}.hidrasi@contoh.test`, validForDays: 1, createdById: admin.id });
  id.sesi.push(session.id);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));

  const peramban = await chromium.launch();
  const page = await peramban.newPage();
  await page.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByLabel('Email').fill('uji.admin@contoh.test');
  await page.getByLabel('Password', { exact: true }).fill(process.env.UJI_PASSWORD ?? '');
  await page.getByRole('button', { name: 'Masuk' }).click();
  await page.waitForURL(/\/hrd(\/)?$/, { timeout: 120_000 });
  // Pemanasan: halaman sesi dikompilasi dulu, supaya lamanya penyusunan stabil.
  await page.goto(`${BASE}/hrd/sessions/${session.id}`, { waitUntil: 'networkidle', timeout: 180_000 });

  let mismatch = 0;
  // Batas kedaluwarsa digeser ke beberapa titik; hydration ditunda 5 dtk, jadi
  // salah satunya jatuh SESUDAH server selesai menyusun dan SEBELUM hydration.
  const TUNDA = 5_000;
  for (const ms of [1_500, 2_500, 3_500, 4_500]) {
    const galat: string[] = [];
    const dengar = (m: { type(): string; text(): string }) => {
      if (m.type() === 'error' && /hydrat|did not match|server rendered/i.test(m.text())) galat.push(m.text());
    };
    page.on('console', dengar);
    // milik skrip ini: sesi uji di atas.
    await prisma.testSession.update({ where: { id: session.id }, data: { expiresAt: new Date(Date.now() + ms), status: 'PENDING' } });
    // Halaman disusun server ±1 dtk sebelum batasnya; hydration terjadi sesudahnya.
    await page.route('**/_next/static/chunks/**', async (r) => {
      await new Promise((ok) => setTimeout(ok, TUNDA));
      await r.continue();
    });
    await page.goto(`${BASE}/hrd/sessions/${session.id}`, { waitUntil: 'networkidle', timeout: 180_000 });
    await page.unroute('**/_next/static/chunks/**');
    await page.waitForTimeout(500);
    page.off('console', dengar);
    if (galat.length) mismatch++;
    console.log(`  kedaluwarsa +${ms} ms → ${galat.length ? 'MISMATCH: ' + galat[0].slice(0, 90) : 'tanpa mismatch'}`);
  }
  await peramban.close();
  console.log(`\n  ${mismatch ? 'BUG    ' : 'sesuai '} "kedaluwarsa" sama antara server & peramban — ${mismatch}/4 mismatch`);
  await prisma.$disconnect();
  process.exit(mismatch ? 1 : 0);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
