/**
 * Tampilan Jawaban di HALAMAN HASIL per tes, dan `/u` tanpa tampilan Jawaban
 * (M4, 23 Oktober 2026) — ke dev:staging :3200. Memakai sesi yang dibuat spek 07
 * (lima kandidat "UJI-M4 — Kandidat …"); jalankan 07 lebih dulu.
 *
 *   UJI_AWALAN="UJI-M4 —" UJI_EMAIL="uji-m4." npx playwright test -c uji/psikotes/playwright.config.ts 08
 *
 * Satu-satunya penulisan: satu user peminta "UJI-M4 —" dan kirim hasil CFIT ke
 * alamat @contoh.test (surat ditahan di dev:staging) supaya ada tautan `/u`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { test, expect, prisma, kirim } from '../bantu/uji';
import { kode, tambahUser } from '../f1f2/bantu';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import type { DataJawaban } from '../../src/lib/jawaban-audit';

const AWALAN = process.env.UJI_AWALAN ?? 'UJI-M4 —';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-m4.';
const KELUAR = 'uji/hasil/tangkap-m4';

test('Halaman hasil memakai tampilan Jawaban yang sama; /u tidak', async ({ admin, browser }) => {
  test.setTimeout(10 * 60_000);
  mkdirSync(KELUAR, { recursive: true });

  // Hasil terbaru per tes dari kandidat UJI-M4.
  const hasil = await prisma.testResult.findMany({
    where: { status: 'CALCULATED', testAttempt: { testSession: { applications: { some: { applicantName: { startsWith: AWALAN } } } } } },
    orderBy: { createdAt: 'desc' },
    select: { id: true, testAttempt: { select: { testSessionId: true, testDefinition: { select: { code: true } }, testSession: { select: { positionId: true } } } } },
  });
  const per = new Map<string, (typeof hasil)[number]>();
  for (const h of hasil) if (!per.has(h.testAttempt.testDefinition.code)) per.set(h.testAttempt.testDefinition.code, h);
  expect([...per.keys()].sort()).toEqual(['BELBIN', 'CFIT', 'DISC', 'KRAEPELIN_KOTAK', 'PAPI']);

  // Ringkasan bukti per tes (status hitung ulang dari route yang sama dengan layar).
  const laporan: Record<string, unknown> = {};
  for (const [kodeTes, h] of per) {
    const d = (await (await admin.api.get(`/api/hrd/hasil/${h.id}/jawaban`)).json()) as DataJawaban;
    expect(d.hitungUlang.status, `${kodeTes}: hitung ulang`).toBe('COCOK');
    laporan[kodeTes] = { hasil: h.id, hitungUlang: d.hitungUlang, jenis: d.jawaban.jenis };
  }

  const page = admin.page;
  await page.setViewportSize({ width: 1360, height: 1000 });
  const cfit = per.get('CFIT')!;
  await page.goto(`/hrd/results/${cfit.id}`);
  await page.getByRole('button', { name: 'Tampilkan jawaban per soal' }).click();
  await expect(page.getByRole('button', { name: /Kunci ganda kurang huruf/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Dihitung ulang dari \d+ jawaban: cocok/)).toBeVisible();
  const t = (await page.locator('body').textContent()) ?? '';
  expect(t, 'bagian lama sudah tidak ada').not.toContain('Jawaban asli kandidat');
  expect(t).not.toMatch(/Unhandled Runtime Error|Application error/);
  await page.getByText('Jawaban kandidat').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${KELUAR}/CFIT-halaman-hasil.png`, fullPage: true });

  // /u: tidak ada apa pun dari tampilan Jawaban.
  const sesiId = cfit.testAttempt.testSessionId;
  const user = await tambahUser(admin, cfit.testAttempt.testSession.positionId!, 'Pengguna M4', `${EMAIL}user.${kode()}@contoh.test`, { terimaPsikotes: true });
  await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [user.id] });
  await expect.poll(() => prisma.resultLink.count({ where: { testSessionId: sesiId } }), { timeout: 60_000 }).toBeGreaterThan(0);
  const tl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { tokenId: true } });
  const u = await browser.newPage({ viewport: { width: 1360, height: 1000 } });
  const diminta: string[] = [];
  u.on('request', (q) => diminta.push(q.url()));
  await u.goto(`${process.env.UJI_BASE_URL ?? 'http://localhost:3200'}${new URL(rebuildResultLink(tl.tokenId)).pathname}`);
  await u.waitForTimeout(2000);
  const tu = (await u.locator('body').textContent()) ?? '';
  expect(tu.length, '/u terbuka').toBeGreaterThan(200);
  for (const tak of ['Hanya untuk HRD', 'Dihitung ulang dari', 'Kunci ganda kurang huruf', 'Tampilkan jawaban per soal', 'Ringkasan | Jawaban']) {
    expect(tu, `/u tidak memuat "${tak}"`).not.toContain(tak);
  }
  expect(diminta.some((x) => x.includes('/jawaban')), '/u tidak memanggil route Jawaban').toBe(false);
  await u.screenshot({ path: `${KELUAR}/u-tanpa-jawaban.png`, fullPage: false });
  await u.close();

  writeFileSync('uji/hasil/jawaban-audit.json', JSON.stringify(laporan, null, 2));
  console.log(JSON.stringify(laporan, null, 2));
});
