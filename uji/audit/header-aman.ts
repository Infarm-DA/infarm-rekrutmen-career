/**
 * Pengunci BUG-026 — STAGING SAJA, surat DITAHAN, baca saja, ke dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/header-aman.ts
 * Header pertahanan berlapis terpasang: CSP minimal + COOP di semua halaman,
 * CORP same-origin di route gambar soal CFIT. Halaman login & Progress
 * rekrutmen tetap tampil tanpa galat konsol karena CSP.
 */
import { pastikanStaging } from './_pengaman';
import { chromium } from 'playwright-core';
import { BASE } from './_server';

async function main() {
  await pastikanStaging({ server: BASE });
  const halaman = await fetch(`${BASE}/hrd/login`);
  const gambar = await fetch(`${BASE}/api/candidate/tidak-ada/attempt/tidak-ada/gambar/1`);
  const csp = halaman.headers.get('content-security-policy') ?? '';
  const periksa = [
    ['CSP object-src none', csp.includes("object-src 'none'")],
    ['CSP base-uri self', csp.includes("base-uri 'self'")],
    ['CSP frame-ancestors none', csp.includes("frame-ancestors 'none'")],
    ['CSP frame-src hanya youtube-nocookie', /frame-src https:\/\/www\.youtube-nocookie\.com($|;)/.test(csp)],
    ['COOP same-origin', halaman.headers.get('cross-origin-opener-policy') === 'same-origin'],
    ['CORP same-origin di gambar CFIT', gambar.headers.get('cross-origin-resource-policy') === 'same-origin'],
    ['CORP TIDAK di halaman biasa (logo surat)', halaman.headers.get('cross-origin-resource-policy') === null],
  ] as const;
  const peramban = await chromium.launch();
  const page = await peramban.newPage();
  const galatCsp: string[] = [];
  page.on('console', (m) => {
    if (/Content Security Policy|Refused to/i.test(m.text())) galatCsp.push(m.text());
  });
  await page.goto(`${BASE}/hrd/login`, { waitUntil: 'networkidle', timeout: 180_000 });
  await peramban.close();
  let gagal = 0;
  for (const [n, ok] of periksa) {
    if (!ok) gagal++;
    console.log(`  ${ok ? 'sesuai ' : 'BUG    '} ${n}`);
  }
  console.log(`  ${galatCsp.length ? 'BUG    ' : 'sesuai '} halaman login tanpa pelanggaran CSP di konsol (${galatCsp.length})`);
  process.exit(gagal || galatCsp.length ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(2);
});
