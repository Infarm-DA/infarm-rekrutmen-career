/**
 * Putaran 2 — bukti layar A1(b), A4, A6, A12, K1. Server lokal :3400, staging,
 * surat DITAHAN. Halaman tes memakai sesi SIMULASI milik uji.admin (terhapus
 * otomatis 24 jam); A12/K1 memundurkan batas waktu simulasi buatan uji ini
 * sendiri. A4 hanya MEMBUKA menu ⋯ baris cerita uji manual (tidak diklik).
 */
import { bacaKontakHrd } from '../../src/lib/kontak-hrd';
import { mkdirSync } from 'node:fs';
import type { Browser, Page } from '@playwright/test';
import { test, expect, prisma, type Hrd } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';

const KELUAR = diLari('tangkap', 'uji/hasil/p2');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string, penuh = true) => page.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: penuh });

async function simulasi(admin: Hrd, kode: string[]) {
  const r = await admin.api.post('/api/hrd/simulasi', { data: { action: 'MULAI', testCodes: kode, mode: 'SAMA_PERSIS', isiFormulir: false } });
  const teks = await r.text();
  const link = /https?:\/\/[^"\s]+\/t\/[^"\s]+/.exec(teks)?.[0];
  if (!link) throw new Error(`simulasi gagal: ${r.status()} ${teks.slice(0, 200)}`);
  const jalur = new URL(link).pathname;
  const tokenId = jalur.split('/t/')[1].split('.')[0];
  const sesi = await prisma.testSession.findFirstOrThrow({
    where: { tokenId },
    select: { id: true, attempts: { orderBy: { sequence: 'asc' }, select: { id: true, testDefinitionId: true } } },
  });
  return { jalur, token: jalur.split('/t/')[1], sesi };
}

async function hp(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  return { ctx, page: await ctx.newPage() };
}

test('A1(b): gambar CFIT gagal → kotak + Muat ulang, huruf jawaban terkunci, tercatat sekali', async ({ admin, browser }) => {
  const s = await simulasi(admin, ['CFIT']);
  const { ctx, page } = await hp(browser);
  // Semua gambar soal dibuat gagal (404) di peramban ini.
  await page.route('**/gambar/**', (r) => r.fulfill({ status: 404, body: 'x' }));
  await page.goto(`${s.jalur}/test/${s.sesi.attempts[0].id}`);
  await page.getByRole('button', { name: /Mulai tes sekarang/ }).click();
  await page.getByRole('button', { name: /Mulai bagian 1/ }).click();
  await expect(page.getByText('Gambar soal tidak termuat.')).toBeVisible({ timeout: 30_000 });
  const huruf = page.locator('main button').filter({ hasText: /^[a-f]$/ });
  const terkunci = await huruf.evaluateAll((b) => b.every((x) => (x as HTMLButtonElement).disabled));
  console.log(`[A1b] huruf jawaban terkunci: ${terkunci}`);
  expect(terkunci).toBe(true);
  await foto(page, 'A1b-gambar-gagal-hp');
  // Gambar kembali normal → Muat ulang → huruf terbuka lagi.
  await page.unroute('**/gambar/**');
  await page.getByRole('button', { name: 'Muat ulang gambar' }).first().click();
  await expect(huruf.first()).toBeEnabled({ timeout: 30_000 });
  await foto(page, 'A1b-sesudah-muat-ulang-hp');
  const catatan = await prisma.catatanPengaturan.count({ where: { jenis: 'GAMBAR_CFIT_GAGAL', sasaran: `attempt:${s.sesi.attempts[0].id}` } });
  console.log(`[A1b] catatan GAMBAR_CFIT_GAGAL untuk attempt ini: ${catatan}`);
  expect(catatan).toBe(1);
  await ctx.close();
});

test('A6: Tes A dikirim saat data mati → pesan menunggu, terkirim sendiri saat online', async ({ admin, browser }) => {
  const s = await simulasi(admin, ['PAPI']);
  const a = s.sesi.attempts[0];
  const { ctx, page } = await hp(browser);
  await page.goto(`${s.jalur}/test/${a.id}`);
  await page.getByRole('button', { name: /Mulai tes sekarang/ }).click();
  await expect(page.getByText('Mana yang lebih')).toBeVisible({ timeout: 60_000 });
  // Seluruh 90 soal dijawab lewat API kandidat, lalu halaman dimuat ulang.
  const items = await prisma.testItem.findMany({ where: { testDefinitionId: a.testDefinitionId }, select: { id: true, options: { select: { optionKey: true } } } });
  for (const it of items) {
    await page.request.post(`/api/candidate/${s.token}/attempt/${a.id}/answer`, { data: { testItemId: it.id, answer: { choice: it.options[0].optionKey }, timeSpentMs: 500 } });
  }
  await page.reload();
  await expect(page.getByRole('button', { name: 'Selesai & kirim' })).toBeVisible({ timeout: 60_000 });
  await ctx.setOffline(true);
  await page.getByRole('button', { name: 'Selesai & kirim' }).click();
  await expect(page.getByText('Jawaban dikirim otomatis begitu koneksi kembali — jangan tutup halaman.')).toBeVisible({ timeout: 60_000 });
  await foto(page, 'A6-menunggu-koneksi-hp');
  await ctx.setOffline(false);
  await page.waitForURL(/\/done/, { timeout: 60_000 });
  await foto(page, 'A6-terkirim-sesudah-online-hp');
  const status = (await prisma.testAttempt.findUniqueOrThrow({ where: { id: a.id }, select: { status: true } })).status;
  console.log(`[A6] status attempt sesudah online: ${status}`);
  expect(status).toBe('SUBMITTED');
  await ctx.close();
});

test('A12: tes yang waktunya habis langsung ditutup dan pindah ke halaman selesai', async ({ admin, browser }) => {
  const s = await simulasi(admin, ['PAPI']);
  const a = s.sesi.attempts[0];
  const { ctx, page } = await hp(browser);
  await page.goto(`${s.jalur}/test/${a.id}`);
  await page.getByRole('button', { name: /Mulai tes sekarang/ }).click();
  await expect(page.getByText('Mana yang lebih')).toBeVisible({ timeout: 60_000 });
  // Batas waktu simulasi buatan uji ini dimundurkan ke masa lalu (data sendiri).
  await prisma.testAttempt.update({ where: { id: a.id }, data: { deadlineAt: new Date(Date.now() - 3 * 3600_000) } });
  await page.goto(`${s.jalur}/test/${a.id}`);
  await page.waitForURL(/\/done/, { timeout: 60_000 });
  await foto(page, 'A12-waktu-habis-langsung-selesai-hp');
  const status = (await prisma.testAttempt.findUniqueOrThrow({ where: { id: a.id }, select: { status: true } })).status;
  console.log(`[A12] URL ${new URL(page.url()).pathname}?… · status ${status}`);
  expect(status).not.toBe('IN_PROGRESS');
  await ctx.close();
});

test('K1: halaman link kedaluwarsa menampilkan kontak HRD (dari prisma/data/kontak-hrd.json)', async ({ admin, browser }) => {
  const kontak = bacaKontakHrd();
  expect(kontak.email && kontak.whatsapp, 'kontak HRD terisi').toBeTruthy();
  const s = await simulasi(admin, ['PAPI']);
  await prisma.testSession.update({ where: { id: s.sesi.id }, data: { expiresAt: new Date(Date.now() - 3600_000) } });
  const { ctx, page } = await hp(browser);
  await page.goto(s.jalur);
  await expect(page.getByText(kontak.email!).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(kontak.whatsapp!.tampil).first()).toBeVisible();
  await foto(page, 'K1-link-kedaluwarsa-kontak-hp');
  await ctx.close();
});

test('A4: menu ⋯ tab Mengundurkan diri (cerita uji manual, hanya dibuka)', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/hrd/lamaran?tab=MENGUNDURKAN_DIRI');
  for (const [nama, berkas] of [
    ['Contoh 17 – K5 mundur sesudah tes', 'A4-mundur-psikotes-tombol-mati'],
    ['Contoh 18 – K5 mundur di Offering', 'A4-tolak-tawaran-bisa-dibatalkan'],
  ] as const) {
    const baris = page.getByRole('row').filter({ hasText: nama });
    if (!(await baris.count())) {
      console.log(`[A4] baris ${nama} tidak ada di tab ini`);
      continue;
    }
    await baris.getByRole('button', { name: /Tindakan lain|⋯|Menu/ }).first().click();
    await page.waitForTimeout(400);
    await foto(page, berkas, false);
    await page.keyboard.press('Escape');
  }
});

test.afterAll(async () => {
  await prisma.$disconnect();
});
