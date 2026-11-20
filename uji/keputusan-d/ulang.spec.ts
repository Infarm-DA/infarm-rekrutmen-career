/**
 * Uji ulang 18 November 2026 (pekerjaan 10): butir yang sebelumnya hanya lolos
 * typecheck/cek — D3, B1, C3, T017, C4, J2, F2 (kotak centang). Build produksi,
 * surat DITAHAN. Konfigurasi & data sama dengan spek keputusan-d:
 *
 *   npx playwright test -c uji/keputusan-d/playwright.config.ts ulang.spec
 *
 * Data: lowongan "Uji UL …", pelamar "Contoh UL …", alamat @contoh.test.
 * D5 (Kraepelin tanpa jawaban, menunggu 8 menit) di `ulang-d5.spec.ts`.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  test,
  expect,
  prisma,
  kirim,
  aksiLamaran,
  aksiLowongan,
  buatLowonganUji,
  buatKandidat,
  lolosCv,
  buatLinkTes,
  kerjakanTes,
  isiProfil,
  sesiDari,
  tabDari,
  kirimPsikotesEmail,
} from '../bantu/uji';
import { diLari } from '../bantu/keluaran';
import { naskahBawaan } from '../../src/lib/template-kiriman';

const KELUAR = diLari('tangkap', 'uji/hasil/keputusan-d');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: false });
const kode = Date.now().toString(36);
let bacaanT049 = -1;

test('D3: Tidak lolos dari halaman sesi & link tes Input lamaran tercatat di kiriman', async ({ admin, anon }) => {
  // (a) Tidak lolos dari halaman sesi (DECIDE REJECTED) → kiriman PENOLAKAN/EMAIL.
  const l = await buatLowonganUji(admin, { nama: `UL D3 ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `UL D3 ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  const sesi = await sesiDari(k.id);
  await kirim(admin.api, `/api/hrd/sessions/${sesi}`, { action: 'DECIDE', decision: 'REJECTED', alasanKode: 'TEKNIS_BELUM_SESUAI' });
  const tolak = await prisma.kirimanKandidat.findMany({
    where: { applicationId: k.id, jenis: 'PENOLAKAN' },
    select: { saluran: true, tujuan: true, status: true, perihal: true, isi: true, testSessionId: true },
  });
  console.log('[D3a]', JSON.stringify(tolak.map((t) => ({ ...t, isi: t.isi.slice(0, 60) }))));
  expect(tolak).toHaveLength(1);
  expect(tolak[0].saluran).toBe('EMAIL');
  expect(tolak[0].testSessionId).toBe(sesi);
  expect(tolak[0].isi.length).toBeGreaterThan(20);

  // (b) Input lamaran → tahap Psikotes lewat email dengan naskah yang ditinjau.
  const l2 = await buatLowonganUji(admin, { nama: `UL D3b ${kode}`, tes: ['PAPI'] });
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
  const pesan = `${n.isi}\n\nCatatan uji UL D3 ${kode}.`;
  const email = `ul.d3b.${kode}@contoh.test`;
  const r = await kirim<{ id: string; tahapTercapai: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: `Contoh UL D3b ${kode}`,
    applicantEmail: email,
    positionId: l2.id,
    tahap: 'PSIKOTES',
    receivedAt: new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10),
    kirimEmail: true,
    perihal: n.perihal ?? undefined,
    pesan,
    paksa: true,
  });
  expect(r.tahapTercapai).toBe('PSIKOTES');
  const psi = await prisma.kirimanKandidat.findMany({
    where: { applicationId: r.id, jenis: 'PSIKOTES' },
    select: { saluran: true, tujuan: true, isi: true, testSessionId: true },
  });
  console.log('[D3b]', JSON.stringify(psi.map((t) => ({ ...t, isi: t.isi.slice(-40) }))));
  expect(psi).toHaveLength(1);
  expect(psi[0].tujuan).toBe(email);
  expect(psi[0].isi, 'naskah yang ditinjau, {{link}} belum diganti').toBe(pesan);
  expect(psi[0].testSessionId).not.toBeNull();
});

test('B1: transaksi riwayat tertahan kunci → "Server sedang sibuk. Coba lagi."', async ({ admin }) => {
  const l = await buatLowonganUji(admin, { nama: `UL B1 ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `UL B1 ${kode}`);
  expect((await tabDari(k.id)).tab).toBe('BELUM_SCREENING');

  // Klien polos (tanpa pengulang uji): baris lamaran dikunci 26 dtk dari proses uji.
  const polos = new PrismaClient();
  let lepasKan!: () => void;
  const lepas = new Promise<void>((r) => (lepasKan = r));
  let terpasang!: () => void;
  const siap = new Promise<void>((r) => (terpasang = r));
  const kunci = polos
    .$transaction(
      async (tx) => {
        await tx.$queryRaw(Prisma.sql`SELECT id FROM applications WHERE id = ${k.id} FOR UPDATE`);
        terpasang();
        await Promise.race([lepas, new Promise((r) => setTimeout(r, 40_000))]);
      },
      { timeout: 60_000, maxWait: 20_000 },
    )
    .catch((e) => console.log('[B1] transaksi kunci:', String(e).slice(0, 120)));
  await siap;
  const bukti = await polos
    .$transaction(async (tx) => tx.$queryRaw(Prisma.sql`SELECT id FROM applications WHERE id = ${k.id} FOR UPDATE NOWAIT`))
    .then(() => 'TIDAK terkunci', (e: unknown) => (String((e as Error).message).includes('55P03') ? 'terkunci' : String(e)));
  console.log('[B1] bukti kunci:', bukti);
  expect(bukti).toBe('terkunci');

  setTimeout(() => lepasKan(), 26_000);
  const t0 = Date.now();
  const res = await admin.api.post(`/api/hrd/lamaran/${k.id}`, {
    data: { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI', positionId: l.id },
  });
  const json = (await res.json().catch(() => ({}))) as { message?: string };
  console.log('[B1]', res.status(), json.message, `${Date.now() - t0} ms`);
  await kunci;
  await polos.$disconnect();
  expect(res.ok(), 'aksi gagal selagi kunci dipegang').toBe(false);
  expect(json.message).toBe('Server sedang sibuk. Coba lagi.');
  expect((await tabDari(k.id)).tab, 'aksi batal utuh').toBe('BELUM_SCREENING');
});

test('C3: Kirim ulang semua — tab ditahan selama berjalan', async ({ admin }) => {
  const page = admin.page;
  await page.goto('/hrd/surat');
  const tombol = page.getByRole('button', { name: 'Kirim ulang semua' });
  if ((await tombol.count()) === 0) {
    test.skip(true, 'Surat belum terkirim kosong di staging — tidak ada yang bisa diulang');
  }
  // Permintaan kirim ulang ditahan di peramban: tidak ada yang sampai ke server.
  const tertahan: string[] = [];
  await page.route('**/api/hrd/surat/*', (r) => {
    if (r.request().method() === 'POST') {
      tertahan.push(r.request().url());
      return; // tidak pernah dijawab
    }
    return r.continue();
  });
  await tombol.click();
  await page.getByRole('button', { name: 'Ya, kirim ulang semua' }).click();
  await expect(page.getByRole('button', { name: 'Mengirim…' }).first()).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => tertahan.length).toBeGreaterThan(0);
  const dialog: string[] = [];
  page.on('dialog', (d) => {
    dialog.push(d.type());
    void d.dismiss();
  });
  await page.close({ runBeforeUnload: true }).catch(() => undefined);
  await expect.poll(() => dialog.includes('beforeunload'), { timeout: 10_000 }).toBe(true);
  expect(page.isClosed(), 'tab tidak tertutup selama kirim ulang berjalan').toBe(false);
  console.log('[C3] permintaan tertahan:', tertahan.length, '— dialog:', dialog.join(','));
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.close();
});

test('T017: Kirim hasil massal — tab ditahan selama berjalan', async ({ admin, anon }) => {
  const l = await buatLowonganUji(admin, { nama: `UL T017 ${kode}`, tes: ['PAPI'] });
  await aksiLowongan(admin.api, l.id, {
    action: 'USER_TAMBAH',
    nama: 'Contoh Penerima UL',
    email: `penerima.ul.${kode}@contoh.test`,
  });
  const k = await buatKandidat(admin, l.id, `UL T017 ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  const sesi = await sesiDari(k.id);

  const page = await admin.page.context().newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${l.id}&ukuran=100`);
  await page.getByRole('checkbox', { name: /Pilih semua yang ditampilkan/ }).check();
  await page.getByRole('button', { name: 'Kirim hasil ke user…' }).click();
  const tertahan: string[] = [];
  await page.route(`**/api/hrd/sessions/${sesi}/kirim-hasil`, (r) => {
    tertahan.push(r.request().url());
    // tidak pernah dijawab: surat tidak pernah berangkat
  });
  const kirimBtn = page.getByRole('button', { name: /^Kirim \d+ surat$/ });
  await expect(kirimBtn).toBeEnabled({ timeout: 60_000 });
  await kirimBtn.click();
  await page.getByRole('dialog').last().getByRole('button', { name: /^(Ya, kirim sekarang|Kirim( \d+)? email|Kirim email ke \d+ kandidat)$/ }).click();
  await expect.poll(() => tertahan.length, { timeout: 30_000 }).toBeGreaterThan(0);
  await foto(page, 'ulang-t017-mengirim');
  const dialog: string[] = [];
  page.on('dialog', (d) => {
    dialog.push(d.type());
    void d.dismiss();
  });
  await page.close({ runBeforeUnload: true }).catch(() => undefined);
  await expect.poll(() => dialog.includes('beforeunload'), { timeout: 10_000 }).toBe(true);
  expect(page.isClosed(), 'tab tidak tertutup selama kirim hasil berjalan').toBe(false);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.close();
  const tautan = await prisma.resultLink.count({ where: { testSessionId: sesi, lastSentAt: { not: null } } });
  expect(tautan, 'tidak ada surat hasil yang berangkat').toBe(0);
});

test('C4: Tambah pengguna menunggu halaman siap', async ({ admin }) => {
  // Formulir dibuka secepat mungkin sesudah halaman tampil; tombolnya harus
  // berakhir di "Buat akun", tidak tertahan "Memuat…". Tidak ada akun dibuat.
  const page = admin.page;
  await page.goto('/hrd/pengguna', { waitUntil: 'commit' });
  const buka = page.getByRole('button', { name: 'Tambah pengguna' }).first();
  await expect(buka).toBeVisible({ timeout: 30_000 });
  await expect(async () => {
    await buka.click();
    await expect(page.getByRole('button', { name: /^(Buat akun|Memuat…)$/ })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Buat akun' })).toBeEnabled({ timeout: 15_000 });
  await foto(page, 'ulang-c4-pengguna-siap');
});

test('J2: laporan "tidak terkirim" diulang sampai diterima server', async ({ admin, anon, browser }) => {
  const l = await buatLowonganUji(admin, { nama: `UL J2 ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `UL J2 ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  const sesi = await sesiDari(k.id);
  const a = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sesi }, select: { id: true } });
  const token = link!.split('/t/')[1].split(/[?#]/)[0];
  const sasaran = `attempt:${a.id}`;

  const ctx = await browser.newContext({ baseURL: process.env.UJI_BASE_URL || 'http://127.0.0.1:3400' });
  const p = await ctx.newPage();
  let percobaan = 0;
  await p.route(`**/attempt/${a.id}/tidak-terkirim`, (r) => {
    percobaan += 1;
    return percobaan <= 2 ? r.abort('internetdisconnected') : r.continue();
  });
  await p.goto(`/t/${token}/done?a=${a.id}&tt=3`);
  await expect(p.getByText('3 jawaban tidak terkirim karena koneksi terputus.')).toBeVisible();
  await expect
    .poll(() => prisma.catatanPengaturan.count({ where: { jenis: 'JAWABAN_TIDAK_TERKIRIM', sasaran } }), { timeout: 60_000 })
    .toBe(1);
  console.log('[J2] percobaan sampai diterima:', percobaan);
  expect(percobaan, 'dua gagal, yang ketiga diterima').toBe(3);
  await ctx.close();

  const page = admin.page;
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${l.id}&ukuran=100`);
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: 'Tinjau hasil' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('jawaban tidak terkirim', { timeout: 60_000 });
  await foto(page, 'ulang-j2-tinjau-hasil');
});

test('F2: kotak centang "Pakai alamat ini juga untuk surat" di Ubah data', async ({ admin, anon }) => {
  const l = await buatLowonganUji(admin, { nama: `UL F2 ${kode}`, tes: ['PAPI'] });
  const k = await buatKandidat(admin, l.id, `UL F2 ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  const formulir = `formulir.ul.${kode}@contoh.test`;
  await isiProfil(anon, link!, k.nama, formulir);
  const sesi = await sesiDari(k.id);

  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${l.id}&ukuran=100`);
  const baris = page.getByRole('row').filter({ hasText: k.nama });
  await baris.getByRole('button', { name: /Tindakan lain/ }).click();
  await page.getByRole('button', { name: 'Detail kandidat' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Edit' }).click();
  const dlg = page.getByRole('dialog');
  const emailBox = dlg.getByRole('textbox', { name: /^Email/ });
  await expect(emailBox).toBeVisible({ timeout: 30_000 });
  const baru = `lamaran.ul.${kode}@contoh.test`;
  await emailBox.fill(baru);
  const centang = dlg.getByRole('checkbox', { name: /Pakai alamat ini juga untuk surat/ });
  await expect(centang).toBeVisible();
  await expect(dlg).toContainText(`Alamat formulir kandidat: ${formulir}`);
  await centang.check();
  await foto(page, 'ulang-f2-kotak-centang');
  await dlg.getByRole('button', { name: 'Simpan perubahan' }).click();
  await expect
    .poll(
      async () =>
        (await prisma.testSession.findUniqueOrThrow({ where: { id: sesi }, select: { candidate: { select: { email: true } } } }))
          .candidate?.email,
      { timeout: 30_000 },
    )
    .toBe(baru);
  console.log('[F2] Candidate.email sesudah dicentang:', baru);
});

test('Teks (2): T049, T060, T067/T068, T069', async ({ admin, browser }) => {
  const l = await buatLowonganUji(admin, { nama: `UL Teks ${kode}`, tes: ['PAPI'] });
  const nama = `Contoh UL Teks ${kode}`;
  const email = `ul.teks.${kode}@contoh.test`;
  const tanggal = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const badan = { source: 'REFERENSI', applicantName: nama, applicantEmail: email, positionId: l.id, tahap: 'BELUM_SCREENING', receivedAt: tanggal };
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', badan);
  await kirim(admin.api, `/api/hrd/lamaran/${r.id}`, { action: 'LOLOS_CV', positionId: l.id });
  const k = { id: r.id, nama, email };

  // T060: lamaran ganda menyebut lowongan & tab dalam kata, tanpa enum mentah.
  const g = await admin.api.post('/api/hrd/lamaran/manual', { data: badan });
  const gj = (await g.json()) as { duplikat?: { lowongan: string | null; tab: string | null; status: string }[] };
  console.log('[T060]', g.status(), JSON.stringify(gj.duplikat));
  expect(g.status()).toBe(409);
  expect(gj.duplikat?.[0].lowongan).toContain(`UL Teks ${kode}`);
  // Lowongan tanpa prescreening: Lolos CV langsung terbaca di tab Psikotes.
  expect(gj.duplikat?.[0].tab).toBe('Psikotes & Tes teknis');

  // T069: riwayat "Undangan tes dikirim ke …" (huruf "tes", bukan "test").
  // Lewat EMAIL (surat ditahan) — jalur WhatsApp tidak menulis kalimat ini.
  const link = await kirimPsikotesEmail(admin, { ...k, positionId: l.id });
  const sesi = await sesiDari(k.id);
  const log = await prisma.reviewLog.findMany({ where: { testSessionId: sesi }, select: { note: true } });
  const catatan = log.map((x) => x.note ?? '').join(' | ');
  console.log('[T069]', catatan.slice(0, 300));
  expect(catatan).toContain(`Undangan tes dikirim ke ${email}.`);

  // T049: "secara berurutan" sekali di halaman pembuka /t.
  const token = link!.split('/t/')[1].split(/[?#]/)[0];
  const ctxT = await browser.newContext({ baseURL: process.env.UJI_BASE_URL || 'http://127.0.0.1:3400' });
  const pt = await ctxT.newPage();
  await pt.goto(`/t/${token}`);
  const teks = await pt.locator('body').innerText();
  await ctxT.close();
  const kali = (teks.match(/secara berurutan/g) ?? []).length;
  console.log('[T049] "secara berurutan" muncul', kali, 'kali');
  // Temuan uji ulang 18/11: muncul 2× (info-tes-kandidat.ts:87 + t/[token]/page.tsx:355).
  // Dikunci di tes "T049" tersendiri di bawah supaya pemeriksaan lain di sini tetap jalan.
  bacaanT049 = kali;

  // T067/T068: lamaran ketikan tanpa CV — kolom CV "tanpa CV", Rincian "Dicatat oleh".
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${l.id}&ukuran=100`);
  const baris = page.getByRole('row').filter({ hasText: nama });
  await expect(baris).toContainText('tanpa CV', { timeout: 30_000 });
  await baris.getByRole('button', { name: /Tindakan lain/ }).click();
  await page.getByRole('button', { name: 'Detail kandidat' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('Dicatat oleh', { timeout: 30_000 });
  await expect(dlg).not.toContainText('DITARIK OLEH');
  await foto(page, 'ulang-teks-rincian-lamaran');
});

test('T049: "secara berurutan" paling banyak sekali di /t (TEMUAN 18/11: 2×)', () => {
  expect(bacaanT049, 'dibaca tes "Teks (2)" di atas').toBeGreaterThanOrEqual(0);
  expect(bacaanT049).toBeLessThanOrEqual(1);
});
