/**
 * Uji tangan 1 & 2 (perbaikan uji Preview, 4 Desember 2026) — ke dev:staging, surat DITAHAN.
 * Data: lowongan "Perbaikan Uji — Semua Tes", kandidat "Perbaikan Uji — Back …"
 * (perbaikan.uji.*@contoh.test). Dihapus `uji/perbaikan-1204/bersihkan.ts`.
 *
 *  1. Kandidat masuk tes, Back peramban, lalu masuk lagi (Forward / "Lanjutkan") — halaman
 *     langsung memakai keadaan server: CFIT di bagian yang sedang berjalan, bukan instruksi
 *     bagian lama. DISC/PAPI/Kraepelin: muatan diambil ulang dari server (permintaan RSC).
 *  2. Gambar soal CFIT tidak ada di staging (berkas repo di-.gitignore) → kotak "Gambar soal
 *     tidak termuat — muat ulang halaman." dan pilihan TETAP tampil.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import type { Browser, Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLamaran, aksiLowongan, isiProfil, tokenDari, sesiDari, nomorHpUji, type Hrd } from '../bantu/uji';
import { naskahBawaan } from '../../src/lib/template-kiriman';

const GAMBAR = join(__dirname, '..', '..', '..', 'perbaikan-uji-2026-12-04', 'gambar');
const AW = 'Perbaikan Uji —';
const catat: string[] = [];

async function lowongan(admin: Hrd): Promise<string> {
  const ada = await prisma.position.findFirst({ where: { posisi: `${AW} Semua Tes` }, select: { id: true } });
  if (ada) return ada.id;
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi: `${AW} Semua Tes` });
  const aktif = await prisma.testDefinition.findMany({ where: { isActive: true, code: { in: ['PAPI', 'DISC', 'KRAEPELIN_KOTAK', 'CFIT'] } }, select: { code: true } });
  await aksiLowongan(admin.api, r.posisi.id, { action: 'PAKET', testCodes: ['PAPI', 'DISC', 'KRAEPELIN_KOTAK', 'CFIT'].filter((c) => aktif.some((a) => a.code === c)) });
  return r.posisi.id;
}

async function kandidatDenganLink(admin: Hrd, positionId: string, label: string) {
  const slug = label.toLowerCase().replace(/\s+/g, '-');
  const email = `perbaikan.uji.${slug}.${Date.now()}@contoh.test`;
  const nama = `${AW} ${label}`;
  const l = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: nama, applicantEmail: email, phone: nomorHpUji(), positionId, tahap: 'BELUM_SCREENING', paksa: true,
  });
  await aksiLamaran(admin.api, l.id, { action: 'LOLOS_CV', positionId });
  // Link lewat antrean WhatsApp: tidak ada surat sama sekali.
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'WHATSAPP' });
  const r = await kirim<{ wa?: { kirimanId: string } }>(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId: l.id, saluran: 'WHATSAPP', isi: n.isi });
  const t = await kirim<{ teks: string }>(admin.api, '/api/hrd/kiriman', { action: 'TAUTAN_WA', kirimanId: r.wa!.kirimanId });
  const link = /https?:\/\/[^\s)>"]+\/t\/[^\s)>"]+/.exec(t.teks)![0];
  return { lamaranId: l.id, nama, email, link, sesiId: await sesiDari(l.id) };
}

async function bukaTes(browser: Browser, link: string, namaTes: string): Promise<{ p: Page; url: string; minta: string[] }> {
  const ctx = await browser.newContext({ baseURL: process.env.UJI_BASE_URL, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const p = await ctx.newPage();
  await p.setViewportSize({ width: 1366, height: 900 });
  const minta: string[] = [];
  p.on('request', (r) => {
    if (r.headers()['rsc'] === '1' || r.url().includes('_rsc=')) minta.push(r.url());
  });
  await p.goto(new URL(link).pathname);
  await p.locator('p', { hasText: namaTes }).locator('xpath=ancestor::div[.//a][1]').getByRole('link').first().click();
  await p.waitForURL(/\/test\//);
  await p.getByRole('button', { name: 'Mulai tes sekarang' }).click();
  await expect(p.getByRole('button', { name: 'Mulai tes sekarang' })).toHaveCount(0, { timeout: 60_000 });
  return { p, url: p.url(), minta };
}

test('1–2. tes dibuka kembali lewat Back memakai keadaan server; gambar gagal, pilihan tetap', async ({ admin, anon, browser }) => {
  test.setTimeout(20 * 60_000);
  const pos = await lowongan(admin);

  // ---- CFIT (Tes Kerja B): bagian 2 berjalan di server, halaman lama masih bagian 1.
  const c = await kandidatDenganLink(admin, pos, 'Back CFIT');
  await isiProfil(anon, c.link, c.nama, c.email);
  const { p, url, minta } = await bukaTes(browser, c.link, 'Tes Kerja B');
  await p.getByRole('button', { name: 'Mulai bagian 1' }).click();
  await expect(p.getByRole('button', { name: 'a', exact: true })).toBeVisible({ timeout: 30_000 }); // deret pilihan = bagian berjalan
  const attemptId = url.split('/test/')[1].split(/[?#]/)[0];
  const api = `/api/candidate/${tokenDari(c.link)}/attempt/${attemptId}/bagian`;
  const tutup = await kirim<{ ditutup: boolean }>(anon, `${api}/1`, { tutup: true });
  expect(tutup.ditutup, 'bagian 1 benar-benar ditutup di server').toBe(true);
  // Batas bagian 1 = saat ditutup (+ kelonggaran server); coba memulai bagian 2 sampai diterima.
  for (let i = 0; ; i++) {
    const r = await anon.post(`${api}/2`, { data: { lanjut: false } });
    if (r.ok()) break;
    if (i > 15) throw new Error(`bagian 2 tidak bisa dimulai: ${await r.text()}`);
    await p.waitForTimeout(2000);
  }
  // Batas bagian 1 yang ditutup = "sekarang" server; beri jeda supaya jam layar pasti melewatinya.
  await p.waitForTimeout(12_000);
  const kepala = p.locator('main p').filter({ hasText: /Bagian \d dari 4/ });
  catat.push(`CFIT · layar SEBELUM Back (state klien lama): ${(await kepala.first().textContent().catch(() => '—')) ?? '—'}`);

  for (const cara of ['Forward', 'Lanjutkan'] as const) {
    await p.evaluate(() => document.querySelector('main')?.setAttribute('data-tanda-lama', '1'));
    await p.goBack();
    await p.waitForURL((u) => !u.pathname.includes('/test/'));
    await p.waitForTimeout(1500);
    const sebelum = minta.length;
    if (cara === 'Forward') await p.goForward();
    else await p.locator('p', { hasText: 'Tes Kerja B' }).locator('xpath=ancestor::div[.//a][1]').getByRole('link', { name: 'Lanjutkan' }).click();
    await p.waitForURL(/\/test\//);
    const memuat = await p.getByText('Memuat keadaan terbaru…').waitFor({ timeout: 3000 }).then(() => true).catch(() => false);
    await p.waitForTimeout(1500);
    const domLama = await p.evaluate(() => Boolean(document.querySelector('main[data-tanda-lama]')));
    console.log(`[${cara}] memuat=${memuat} domLama=${domLama} permintaanRSC=${minta.length - sebelum} kepala=${await kepala.first().textContent().catch(() => '-')}`);
    // Keadaan server: bagian 2 BERJALAN — tidak ada layar "Mulai bagian 1/2" maupun kalimat waktu habis.
    await expect(kepala.first()).toContainText('Bagian 2 dari 4', { timeout: 30_000 });
    await expect(p.getByRole('button', { name: /^Mulai bagian/ })).toHaveCount(0);
    await expect(p.getByText(/sudah habis/)).toHaveCount(0);
    const bagian2 = (await p.locator('img[alt$="bagian 2"]').count()) + (await p.getByText('Gambar soal tidak termuat — muat ulang halaman.').count());
    expect(bagian2, `${cara}: soal bagian 2 tampil`).toBeGreaterThan(0);
    catat.push(`CFIT · Back lalu ${cara}: soal bagian 2 langsung tampil (permintaan server baru: ${minta.length - sebelum})`);
    await p.screenshot({ path: join(GAMBAR, `sesudah-u1-cfit-back-${cara.toLowerCase()}-1366.png`) });
  }

  // ---- 2. gambar gagal (berkas CFIT tidak ada di worktree staging) → kotak + pilihan tetap.
  await expect(p.getByText('Gambar soal tidak termuat — muat ulang halaman.')).toBeVisible({ timeout: 30_000 });
  const pilihan = p.locator('button[aria-pressed]');
  expect(await pilihan.count(), 'pilihan jawaban tetap tergambar').toBeGreaterThan(3);
  await expect(p.getByText('Pilihan bisa ditekan setelah gambar soal tampil.')).toBeVisible();
  catat.push(`CFIT · gambar gagal: kotak "Gambar soal tidak termuat — muat ulang halaman." + ${await pilihan.count()} pilihan tampil (terkunci) + keterangan`);
  await p.screenshot({ path: join(GAMBAR, 'sesudah-u2-gambar-gagal-1366.png') });
  await p.context().close();

  // ---- DISC (Tes B), PAPI (Tes A), Kraepelin kotak (Tes Kerja A): muatan lama tidak dipakai.
  for (const [label, namaTes] of [['Back DISC', 'Tes B'], ['Back PAPI', 'Tes A'], ['Back Kraepelin', 'Tes Kerja A']] as const) {
    const k = await kandidatDenganLink(admin, pos, label);
    await isiProfil(anon, k.link, k.nama, k.email);
    const t = await bukaTes(browser, k.link, namaTes);
    await t.p.goBack();
    await t.p.waitForURL((u) => !u.pathname.includes('/test/'));
    const sebelum = t.minta.length;
    await t.p.goForward();
    await t.p.waitForURL(/\/test\//);
    await expect(t.p.getByText('Memuat keadaan terbaru…')).toHaveCount(0, { timeout: 30_000 });
    await expect(t.p.getByRole('button', { name: 'Mulai tes sekarang' })).toHaveCount(0);
    const baru = t.minta.slice(sebelum).filter((u) => u.includes('/test/'));
    expect(baru.length, `${label}: muatan halaman tes diambil ulang dari server`).toBeGreaterThan(0);
    catat.push(`${namaTes} (${label.replace('Back ', '')}) · Back lalu Forward: runner langsung tampil, muatan diambil ulang (${baru.length} permintaan)`);
    await t.p.screenshot({ path: join(GAMBAR, `sesudah-u1-${label.toLowerCase().replace(/\s+/g, '-')}-1366.png`) });
    await t.p.context().close();
  }
  writeFileSync(join(GAMBAR, '..', 'u1-u2.txt'), catat.join('\n') + '\n');
});
