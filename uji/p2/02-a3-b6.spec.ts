/**
 * Putaran 2 — bukti A3 (menu HP 360 px) dan B6/U4 (penilai hanya melihat STATUS
 * penilai lain; isinya tidak dikirim server ke /u). Server lokal :3400, staging.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLamaran, sesiDari } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { lowonganKasus } from '../e2e9j/_kasus';
import { kandidatBaru } from '../e2e9j/_e2e';

const KELUAR = diLari('tangkap', 'uji/hasil/p2');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string, penuh = false) => page.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: penuh });
const jamWib = (hari: number, jam: string) =>
  `${new Date(Date.now() + 7 * 3600_000 + hari * 86_400_000).toISOString().slice(0, 10)}T${jam}`;

test('A3: di 360 px setiap menu bilah atas bisa disentuh dan digeser', async ({ browser }) => {
  // Konteks ponsel tersendiri, masuk lewat route NextAuth yang sama dengan FormMasuk.
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const csrf = (await (await ctx.request.get('/api/auth/csrf')).json()) as { csrfToken: string };
  await ctx.request.post('/api/auth/callback/credentials', {
    form: { email: 'uji.admin@contoh.test', password: process.env.UJI_PASSWORD ?? '', csrfToken: csrf.csrfToken, callbackUrl: '/hrd', json: 'true' },
  });
  const page = await ctx.newPage();
  await page.goto('/hrd');
  const nav = page.getByRole('navigation', { name: 'Menu utama' });
  const lebarNav = await nav.evaluate((el) => el.getBoundingClientRect().width);
  console.log(`[A3] lebar menu di 360 px: ${Math.round(lebarNav)} px`);
  expect(lebarNav, 'menu mendapat lebar yang bisa disentuh').toBeGreaterThan(120);
  await foto(page, 'A3-360-awal');
  const tautan = await nav.getByRole('link').all();
  const hasil: { teks: string; bisa: boolean }[] = [];
  for (const t of tautan) {
    await t.scrollIntoViewIfNeeded();
    const teks = (await t.innerText()).trim();
    // Titik tengah pil benar-benar milik pil itu (tidak tertutup / lebar nol).
    const bisa = await t.evaluate((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 10) return false;
      const atas = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return atas !== null && (atas === el || el.contains(atas));
    });
    hasil.push({ teks, bisa });
  }
  console.log('[A3] tiap menu:', JSON.stringify(hasil));
  expect(hasil.every((h) => h.bisa), 'semua menu bisa disentuh').toBe(true);
  // Digeser sampai ujung kanan, lalu menu terakhir disentuh.
  await nav.evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await foto(page, 'A3-360-digeser-ke-kanan');
  await tautan[tautan.length - 1].tap();
  await page.waitForLoadState('domcontentloaded');
  await foto(page, 'A3-360-menu-terakhir-terbuka');
  await page.goto('/hrd/lamaran');
  await foto(page, 'A3-360-progress-rekrutmen');
  await ctx.close();
});

test('B6: penilai melihat STATUS penilai lain, isinya tidak terkirim ke /u', async ({ admin, anon }) => {
  const L = await lowonganKasus(admin, 'B6', 'L4');
  const k = await kandidatBaru(admin, L, 'B6 kandidat');
  await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: L.id });
  const penilai = await prisma.positionUser.findMany({ where: { positionId: L.id, ikutInterview: true }, select: { id: true, email: true }, orderBy: { createdAt: 'asc' } });
  await kirim(admin.api, `/api/hrd/lamaran/${k.id}`, {
    action: 'INTERVIEW_LANGSUNG', mulai: jamWib(2, '10:00'), menit: 60, jenis: 'OFFLINE',
    lokasi: 'Kantor Infarm Bogor', kabar: 'EMAIL', userIds: penilai.map((p) => p.id), tamu: [], sertakanForm: true,
  });
  const sesiId = await sesiDari(k.id);
  // Jadwalnya dimundurkan ke masa lalu (data uji sendiri) supaya penilaian bisa diisi.
  await prisma.testSession.update({ where: { id: sesiId }, data: { interviewAt: new Date(Date.now() - 2 * 3600_000) } });
  const alamat = async (email: string) => {
    const t = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId, positionUser: { email } }, select: { tokenId: true } });
    return new URL(rebuildResultLink(t.tokenId)).pathname;
  };
  const [u1, u2] = [await alamat(penilai[0].email), await alamat(penilai[1].email)];
  const RAHASIA = `CATATAN-RAHASIA-P1-${Date.now()}`;
  const r1 = await anon.post(`/api${u1}/penilaian`, { data: { rekomendasi: 'PASSED', catatan: RAHASIA } });
  expect(r1.status(), 'penilai 1 mengirim').toBe(200);
  const r2 = await anon.post(`/api${u2}/penilaian`, { data: { rekomendasi: 'NEXT_ROUND', catatan: 'Catatan penilai dua' } });
  expect(r2.status(), 'penilai 2 mengirim').toBe(200);
  const html = await (await anon.get(u2)).text();
  expect(html, 'status penilai lain tampil').toContain('sudah mengisi');
  expect(html.includes(RAHASIA), 'catatan penilai lain TIDAK ada di sumber halaman').toBe(false);
  const ctx = await (await import('@playwright/test')).chromium.launch();
  const p = await (await ctx.newContext({ viewport: { width: 412, height: 900 } })).newPage();
  await p.goto(new URL(u2, process.env.UJI_BASE_URL).href);
  await p.getByRole('button', { name: /Penilaian interview/ }).first().click().catch(() => undefined);
  await foto(p, 'B6-u-penilai-dua', true);
  await ctx.close();
  console.log('[B6] status tampil, catatan penilai lain tidak ada di sumber halaman');
});

test.afterAll(async () => {
  await prisma.$disconnect();
});
