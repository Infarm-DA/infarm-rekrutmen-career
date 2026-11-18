/**
 * Uji perbaikan audit 18 November 2026 (C1, D1, F1/F2, D4) — build produksi,
 * surat DITAHAN. Konfigurasi & data sama dengan spek keputusan-d:
 *
 *   npx playwright test -c uji/keputusan-d/playwright.config.ts audit
 *
 * Data: lowongan "Uji AU …", pelamar "Contoh AU …", alamat @contoh.test.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  test,
  expect,
  prisma,
  kirim,
  aksiLamaran,
  buatLowonganUji,
  buatKandidat,
  lolosCv,
  buatLinkTes,
  kerjakanTes,
  isiProfil,
  sesiDari,
  tabDari,
} from '../bantu/uji';
import { diLari } from '../bantu/keluaran';

const KELUAR = diLari('tangkap', 'uji/hasil/keputusan-d');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: false });
const kode = Date.now().toString(36);
const PESAN_KONEKSI = 'Koneksi terputus. Muat ulang untuk melihat apakah sudah tersimpan.';

test('C1: Tinjau hasil — koneksi putus saat memutuskan, tombol tidak diam', async ({ admin, anon }) => {
  const l = await buatLowonganUji(admin, { nama: `AU C1 ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `AU C1 ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  const sesi = await sesiDari(k.id);

  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${l.id}&ukuran=100`);
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: 'Tinjau hasil' }).click();
  const dlg = page.getByRole('dialog');
  const lolos = dlg.getByRole('button', { name: /^Pindahkan ke / });
  await expect(lolos).toBeEnabled({ timeout: 60_000 });

  // Keputusan (POST ke route sesi) diputus di jaringan, sebelum sampai server.
  await page.route(`**/api/hrd/sessions/${sesi}`, (r) => (r.request().method() === 'POST' ? r.abort('internetdisconnected') : r.continue()));
  await lolos.click();
  await expect(dlg).toContainText(PESAN_KONEKSI, { timeout: 30_000 });
  await expect(lolos, 'tombol dilepas lagi, bukan tertahan "sedang menyimpan"').toBeEnabled();
  await foto(page, 'audit-c1-koneksi-putus');
  await page.unroute(`**/api/hrd/sessions/${sesi}`);

  const s = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi }, select: { hiringDecision: true } });
  expect(s.hiringDecision, 'permintaan tidak sampai, keputusan belum ada').toBeNull();
});

test('D1: Tidak lolos dari Cadangan mematikan link tes yang masih hidup', async ({ admin }) => {
  const l = await buatLowonganUji(admin, { nama: `AU D1 ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `AU D1 ${kode}`);
  await lolosCv(admin, k);
  await buatLinkTes(admin, k);
  const sesi = await sesiDari(k.id);
  await aksiLamaran(admin.api, k.id, { action: 'CADANGAN', alasan: 'Uji audit D1' });
  expect((await tabDari(k.id)).tab).toBe('CADANGAN');

  await aksiLamaran(admin.api, k.id, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI' });
  const s = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi }, select: { status: true, hiringDecision: true } });
  console.log('[D1] sesi sesudah Tidak lolos:', s);
  expect(s.status).toBe('CANCELLED');
  expect(s.hiringDecision, 'keputusan sesi tidak diisi').toBeNull();
  expect((await tabDari(k.id)).tab).toBe('TIDAK_LOLOS');
  const log = await prisma.reviewLog.findFirstOrThrow({
    where: { testSessionId: sesi, note: { startsWith: 'Tidak lolos di tahap' } },
    orderBy: { createdAt: 'desc' },
    select: { note: true },
  });
  console.log('[D1]', log.note);
  expect(log.note).toContain('link tes dibatalkan');
});

test('F1/F2: Ubah data — surat tetap ke alamat formulir, atau ikut diganti kalau dicentang', async ({ admin, anon }) => {
  const l = await buatLowonganUji(admin, { nama: `AU F ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `AU F ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  const formulir = `formulir.au.${kode}@contoh.test`;
  await isiProfil(anon, link!, k.nama, formulir);
  const sesi = await sesiDari(k.id);
  const lamaran = await prisma.application.findUniqueOrThrow({ where: { id: k.id } });
  const badan = (email: string, pakai?: boolean) => ({
    action: 'SUNTING',
    applicantName: lamaran.applicantName ?? '',
    applicantEmail: email,
    phone: lamaran.phone ?? '',
    positionId: lamaran.positionId,
    source: 'REFERENSI',
    sourceLain: '',
    sourceUrl: '',
    receivedAt: new Date(lamaran.receivedAt.getTime() + 7 * 3_600_000).toISOString().slice(0, 10),
    note: lamaran.note ?? '',
    ...(pakai !== undefined ? { pakaiUntukSurat: pakai } : {}),
  });
  const emailKandidat = async () =>
    (await prisma.testSession.findUniqueOrThrow({ where: { id: sesi }, select: { candidate: { select: { email: true } } } })).candidate?.email;
  const catatanTerakhir = async () =>
    (await prisma.reviewLog.findFirstOrThrow({ where: { testSessionId: sesi, note: { startsWith: 'Menyunting' } }, orderBy: { createdAt: 'desc' }, select: { note: true } })).note;

  // F1: alamat lamaran diubah tanpa centang → surat tetap ke alamat formulir.
  const baru1 = `lamaran1.au.${kode}@contoh.test`;
  const r1 = await kirim<{ kabarSurat: string | null; alamatSuratDiganti: boolean }>(admin.api, `/api/hrd/lamaran/${k.id}`, badan(baru1));
  console.log('[F1]', r1.kabarSurat, '|', await catatanTerakhir());
  expect(r1.kabarSurat).toBe(`Surat tetap dikirim ke alamat dari formulir kandidat: ${formulir}.`);
  expect(await catatanTerakhir()).toContain(`Alamat lamaran diubah ke ${baru1}. Surat tetap ke alamat dari formulir kandidat: ${formulir}.`);
  expect(await catatanTerakhir()).not.toContain('ikut dibetulkan');
  expect(await emailKandidat()).toBe(formulir);

  // F2: dicentang → Candidate.email ikut diganti, riwayat lama → baru.
  const baru2 = `lamaran2.au.${kode}@contoh.test`;
  const r2 = await kirim<{ kabarSurat: string | null; alamatSuratDiganti: boolean }>(admin.api, `/api/hrd/lamaran/${k.id}`, badan(baru2, true));
  console.log('[F2]', r2, '|', await catatanTerakhir());
  expect(r2.kabarSurat).toBeNull();
  expect(r2.alamatSuratDiganti).toBe(true);
  expect(await emailKandidat()).toBe(baru2);
  expect(await catatanTerakhir()).toContain(`Alamat surat diganti dari ${formulir} ke ${baru2}.`);
});

test('D4: prescreening WA tanpa tautan SoW — baris {{sow}} tidak ikut', async ({ admin }) => {
  const l = await buatLowonganUji(admin, { nama: `AU D4 ${kode}`, tes: ['PAPI'] });
  const ISI = 'Halo {{nama}}.\n\nBaca SoW di sini: {{sow}}\n\nTerima kasih.';
  await kirim(admin.api, '/api/hrd/kiriman', { action: 'TEMPLATE', jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', positionId: l.id, isi: ISI });
  const pos = await prisma.position.findUniqueOrThrow({ where: { id: l.id }, select: { sowUrl: true } });
  expect(pos.sowUrl, 'lowongan uji tanpa tautan SoW').toBeNull();
  const k = await buatKandidat(admin, l.id, `AU D4 ${kode}`);
  await lolosCv(admin, k);
  expect((await tabDari(k.id)).tab).toBe('LOLOS_CV');

  // Pratinjau di jendela kirim (layar).
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=LOLOS_CV&posisi=${l.id}&ukuran=100`);
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: 'Kirim prescreening' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('Terima kasih.', { timeout: 60_000 });
  await foto(page, 'audit-d4-pratinjau-tanpa-sow');
  const teksLayar = await dlg.innerText();
  expect(teksLayar).not.toContain('Baca SoW di sini');
  await page.keyboard.press('Escape');

  // Pesan sungguhan yang disusun server.
  const r = await kirim<{ wa: { teksLokal: string } }>(admin.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PRESCREENING_WA',
    lamaranId: k.id,
    saluran: 'WHATSAPP',
    isi: ISI,
  });
  console.log('[D4] pesan server:', JSON.stringify(r.wa.teksLokal));
  expect(r.wa.teksLokal).not.toContain('SoW');
  expect(r.wa.teksLokal).toBe(`Halo ${k.nama}.\n\nTerima kasih.`);
});

test('J1: penyimpanan perangkat ditolak → catatan untuk HRD', async ({ admin, anon, browser }) => {
  const l = await buatLowonganUji(admin, { nama: `AU J1 ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `AU J1 ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await isiProfil(anon, link!, k.nama, k.email);
  const sesi = await sesiDari(k.id);
  const a = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sesi }, select: { id: true } });
  const token = link!.split('/t/')[1].split(/[?#]/)[0];
  await kirim(anon, `/api/candidate/${token}/attempt/${a.id}/start`, {});

  // Kandidat dengan localStorage yang menolak menulis (mis. mode penyamaran).
  const ctx = await browser.newContext({ baseURL: process.env.UJI_BASE_URL || 'http://127.0.0.1:3400' });
  await ctx.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Diblokir uji', 'SecurityError');
    };
  });
  const p = await ctx.newPage();
  await p.goto(`/t/${token}/test/${a.id}`);
  const sasaran = `attempt:${a.id}`;
  await expect
    .poll(() => prisma.catatanPengaturan.count({ where: { jenis: 'CADANGAN_PERANGKAT_DITOLAK', sasaran } }), { timeout: 60_000 })
    .toBe(1);
  // Dimuat ulang tidak menggandakan catatan.
  await p.reload();
  await p.waitForTimeout(3_000);
  expect(await prisma.catatanPengaturan.count({ where: { jenis: 'CADANGAN_PERANGKAT_DITOLAK', sasaran } })).toBe(1);
  await ctx.close();

  // Tes diselesaikan, lalu HRD membuka Tinjau hasil.
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email, isiProfil: false });
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${l.id}&ukuran=100`);
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: 'Tinjau hasil' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('Perangkat kandidat tidak bisa menyimpan cadangan jawaban.', { timeout: 60_000 });
  await foto(page, 'audit-j1-tanpa-cadangan');
  console.log('[J1] catatan tampil di Tinjau hasil');
});
