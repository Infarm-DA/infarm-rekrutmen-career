/**
 * Pemberitahuan "versi baru tersedia" (26 Oktober 2026) — ke dev:staging :3200
 * yang dijalankan dengan DUA versi berbeda lewat env SEMENTARA (bukan
 * `.env.staging`):
 *
 *   NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA=ujilama VERCEL_GIT_COMMIT_SHA=ujibaru npm run dev:staging
 *   UJI_AWALAN="UJI-VERSI —" UJI_EMAIL="uji-versi." npx playwright test -c uji/psikotes/playwright.config.ts 09
 *   UJI_AWALAN="UJI-VERSI —" UJI_EMAIL="uji-versi." npx tsx uji/f1f2/bersihkan.ts --hapus
 *
 * Bundel halaman = "ujilama", `/api/versi` = "ujibaru": seolah deployment baru
 * aktif selagi halaman lama terbuka. Pemeriksaan dipicu dengan peristiwa
 * `focus` (pemicu yang sama dengan kembali ke tab), bukan menunggu 5 menit.
 *
 * Yang diperiksa: banner di HRD, halaman pembuka /t, petunjuk tes, dan halaman
 * selesai; TIDAK ada di runner selama attempt berjalan (dan runner tidak
 * memanggil /api/versi sama sekali); "Tutup" menyembunyikannya; "Muat ulang"
 * memuat ulang, dan versi yang sama tidak memunculkannya. Jawaban & submit
 * lewat API kandidat tetap jalan. Tidak mengirim surat: alamat @contoh.test.
 */
import type { Page } from '@playwright/test';
import { test, expect, prisma, buatLinkTes, isiProfil, kirim, sesiDari, tokenDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, kode, lolosCv } from '../f1f2/bantu';

const EMAIL = process.env.UJI_EMAIL ?? 'uji-versi.';
const BASE = process.env.UJI_BASE_URL ?? 'http://localhost:3200';
const banner = (p: Page) => p.locator('[data-uji="banner-versi"]');
/** Pemicu pemeriksaan: sama dengan kembali memfokuskan tab. */
const fokus = (p: Page) => p.evaluate(() => window.dispatchEvent(new Event('focus')));

test('Banner versi baru: HRD & halaman kandidat, tidak di runner', async ({ admin, anon, browser }) => {
  test.setTimeout(8 * 60_000);

  // Prasyarat: server memang dijalankan dengan versi berbeda.
  const v = (await (await anon.get('/api/versi')).json()) as { versi: string | null };
  expect(v.versi, 'jalankan dev:staging dengan VERCEL_GIT_COMMIT_SHA (lihat kepala berkas)').toBeTruthy();

  // ── HRD ────────────────────────────────────────────────────────────────
  const hrd = admin.page;
  await hrd.goto('/hrd');
  await expect(banner(hrd)).toHaveCount(0); // belum ada pemeriksaan
  await fokus(hrd);
  await expect(banner(hrd)).toBeVisible();
  await expect(banner(hrd)).toContainText('Versi baru aplikasi sudah tersedia. Simpan pekerjaan Anda, lalu muat ulang halaman.');
  await banner(hrd).getByRole('button', { name: 'Tutup' }).click();
  await expect(banner(hrd)).toHaveCount(0);
  // Ditutup sampai pemeriksaan berikutnya (5 menit): fokus berulang tidak memunculkannya.
  await fokus(hrd);
  await expect(banner(hrd)).toHaveCount(0);

  // ── Kandidat ───────────────────────────────────────────────────────────
  const L = await buatLowongan(admin, { nama: 'Versi baru', tes: ['PAPI'] });
  const k = await buatKandidat(admin, L.id, 'Kandidat versi', `${EMAIL}${kode()}@contoh.test`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  const sesiId = await sesiDari(k.id);
  const token = tokenDari(link!);
  await isiProfil(anon, link!, k.nama, k.email);
  const a = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { id: true, testDefinitionId: true } });

  const ctx = await browser.newContext({ baseURL: BASE });
  const t = await ctx.newPage();

  // Halaman pembuka (antar tes).
  await t.goto(`/t/${token}`);
  await fokus(t);
  await expect(banner(t)).toBeVisible();

  // Petunjuk tes (attempt belum dimulai).
  await t.goto(`/t/${token}/test/${a.id}`);
  await expect(t.getByRole('button', { name: /Mulai/ }).first()).toBeVisible();
  await fokus(t);
  await expect(banner(t)).toBeVisible();

  // Runner: attempt berjalan → tidak ada banner, dan tidak ada pemeriksaan.
  const api = `/api/candidate/${token}`;
  await kirim(anon, `${api}/attempt/${a.id}/start`, {});
  const dimintaVersi: string[] = [];
  t.on('request', (q) => {
    if (q.url().includes('/api/versi')) dimintaVersi.push(q.url());
  });
  await t.goto(`/t/${token}/test/${a.id}`);
  await expect(t.getByRole('button', { name: /Mulai/ })).toHaveCount(0);
  await fokus(t);
  await t.waitForTimeout(2000);
  await expect(banner(t)).toHaveCount(0);
  expect(dimintaVersi, 'runner tidak memanggil /api/versi').toEqual([]);

  // API kandidat tetap melayani attempt yang sudah berjalan: jawab semua + kirim.
  const soal = await prisma.testItem.findMany({
    where: { testDefinitionId: a.testDefinitionId, isActive: true },
    orderBy: { itemNumber: 'asc' },
    select: { id: true },
  });
  for (const s of soal) await kirim(anon, `${api}/attempt/${a.id}/answer`, { testItemId: s.id, answer: { choice: 'A' }, timeSpentMs: 800 });
  await kirim(anon, `${api}/attempt/${a.id}/submit`, {});

  // Halaman selesai.
  await t.goto(`/t/${token}/done`);
  await fokus(t);
  await expect(banner(t)).toBeVisible();
  await ctx.close();

  // ── Muat ulang ─────────────────────────────────────────────────────────
  // Halaman HRD baru dimuat: muncul lagi (versi masih beda), lalu "Muat ulang".
  await hrd.goto('/hrd/lamaran');
  await fokus(hrd);
  await expect(banner(hrd)).toBeVisible();
  // Halaman yang dimuat ulang membawa bundel deployment yang aktif; di sini
  // ditiru dengan /api/versi yang menjawab versi bundel ini ("ujilama").
  await hrd.route('**/api/versi**', (r) => r.fulfill({ json: { versi: 'ujilama' } }));
  await Promise.all([hrd.waitForEvent('load'), banner(hrd).getByRole('button', { name: 'Muat ulang' }).click()]);
  await expect(banner(hrd)).toHaveCount(0);
  await fokus(hrd);
  await hrd.waitForTimeout(1500);
  await expect(banner(hrd)).toHaveCount(0);
  await hrd.unroute('**/api/versi**');
});
