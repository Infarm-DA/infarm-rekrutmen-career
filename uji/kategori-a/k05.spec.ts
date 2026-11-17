/**
 * K05 (17 November 2026): T037 dan "jawaban bisa hilang tanpa tanda" (PAPI).
 * Server mode TAHAN cukup — tidak ada surat yang perlu sampai.
 *
 * Batas waktu dimajukan dengan menyunting `deadline_at` attempt UJI di staging
 * (data "UJI-KA —" saja). Penyimpanan yang lewat 10 detik ditiru dengan MENGUNCI
 * baris attempt dari proses uji (`SELECT … FOR UPDATE` selama 13 detik) — route
 * `answer` menunggu kunci yang sama, transaksinya habis, dan server menjawab 503
 * sungguhan beserta tiket.
 */
import { mkdirSync } from 'node:fs';
import type { APIRequestContext, Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLowongan, buatLinkTes, isiProfil, tokenDari, type Hrd } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';
import { PrismaClient } from '@prisma/client';

/** Klien POLOS untuk mengunci baris (tanpa pembungkus pengulang uji) — kunci harus di satu transaksi. */
const polos = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });

const AWALAN = process.env.UJI_AWALAN ?? 'UJI-KA —';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-ka.';
const KELUAR = diLari('tangkap', 'uji/hasil/kategori-a');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png` });
const kode = Date.now().toString(36);
let posisiId = '';

async function kandidatPapi(admin: Hrd, anon: APIRequestContext, label: string) {
  if (!posisiId) {
    const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi: `${AWALAN} K05 ${kode}` });
    posisiId = r.posisi.id;
    await aksiLowongan(admin.api, posisiId, { action: 'PAKET', testCodes: ['PAPI'] });
  }
  const nama = `${AWALAN} K05 ${label} ${kode}`;
  const email = `${EMAIL}k05.${label.toLowerCase()}.${kode}@contoh.test`;
  const l = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    positionId: posisiId,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  await kirim(admin.api, `/api/hrd/lamaran/${l.id}`, { action: 'LOLOS_CV', positionId: posisiId });
  const { link, sessionId } = await buatLinkTes(admin, { id: l.id, nama, email, positionId: posisiId });
  await isiProfil(anon, link!, nama, email);
  const attempt = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sessionId! }, select: { id: true, testDefinitionId: true } });
  const soal = await prisma.testItem.findMany({
    where: { testDefinitionId: attempt.testDefinitionId, isActive: true },
    orderBy: { itemNumber: 'asc' },
    select: { id: true, options: { select: { optionKey: true }, orderBy: { optionKey: 'asc' } } },
  });
  return { lamaranId: l.id, nama, token: tokenDari(link!), attemptId: attempt.id, soal };
}

const majukanBatas = (attemptId: string, detikDariSekarang: number) =>
  prisma.testAttempt.update({ where: { id: attemptId }, data: { deadlineAt: new Date(Date.now() + detikDariSekarang * 1000) } });

/**
 * Kunci baris attempt dari proses uji SAMPAI `lepas()` dipanggil (paling lama
 * `maksMs`). Resolve setelah kunci TERBUKTI terpasang. Dulu kuncinya 13 dtk
 * sejak terpasang — pembuktian NOWAIT lewat pooler bisa makan ±12 dtk, jadi
 * permintaan jawaban tiba saat kunci hampir lepas (17 November 2026, lari 64).
 */
async function kunciAttempt(attemptId: string, maksMs = 40_000): Promise<{ lepas: () => Promise<void> }> {
  const t0 = Date.now();
  let terpasang!: (n: number) => void;
  let bebaskan!: () => void;
  const siap = new Promise<number>((ok) => (terpasang = ok));
  const gerbang = new Promise<void>((ok) => (bebaskan = ok));
  const batas = setTimeout(() => bebaskan(), maksMs);
  const selesai = polos
    .$transaction(
      async (tx) => {
        const r = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM test_attempts WHERE id = ${attemptId} FOR UPDATE`;
        terpasang(r.length);
        await gerbang;
      },
      { maxWait: 10_000, timeout: maksMs + 15_000 },
    )
    .then(() => undefined);
  const baris = await siap;
  const tKunci = Date.now() - t0;
  if (baris !== 1) throw new Error(`kunci uji tidak menemukan attempt ${attemptId} (${baris} baris)`);
  // Bukti dari klien LAIN: NOWAIT harus ditolak 55P03.
  const bukti = await prisma
    .$transaction(async (tx) => tx.$queryRaw`SELECT id FROM test_attempts WHERE id = ${attemptId} FOR UPDATE NOWAIT`)
    .then(() => 'TIDAK terkunci', (e: unknown) => (String((e as Error).message).includes('55P03') ? 'terkunci' : String(e)));
  console.log(`[kunci] ${attemptId}: ${bukti} (terpasang ${tKunci} ms, terbukti ${Date.now() - t0} ms)`);
  if (bukti !== 'terkunci') {
    bebaskan();
    throw new Error(`kunci uji tidak terpasang: ${bukti}`);
  }
  return {
    lepas: async () => {
      clearTimeout(batas);
      bebaskan();
      await selesai;
    },
  };
}

test('S1 (T037): halaman selesai membaca status attempt di server', async ({ admin, anon, page }) => {
  const k = await kandidatPapi(admin, anon, 'Normal');
  const api = `/api/candidate/${k.token}/attempt/${k.attemptId}`;
  await kirim(anon, `${api}/start`, {});
  for (const s of k.soal) await kirim(anon, `${api}/answer`, { testItemId: s.id, answer: { choice: s.options[0].optionKey } });
  await kirim(anon, `${api}/submit`, {});
  await page.goto(`/t/${k.token}/done?reason=timeup&a=${k.attemptId}`);
  await expect(page.getByRole('heading', { name: 'Jawaban terkirim' })).toBeVisible();
  await foto(page, 't037-terkirim-walau-reason-timeup');

  const k2 = await kandidatPapi(admin, anon, 'Habis');
  const api2 = `/api/candidate/${k2.token}/attempt/${k2.attemptId}`;
  await kirim(anon, `${api2}/start`, {});
  await kirim(anon, `${api2}/answer`, { testItemId: k2.soal[0].id, answer: { choice: k2.soal[0].options[0].optionKey } });
  await majukanBatas(k2.attemptId, -10);
  await anon.get(`${api2}/time`);
  expect((await prisma.testAttempt.findUniqueOrThrow({ where: { id: k2.attemptId } })).status).toBe('AUTO_SUBMITTED');
  await page.goto(`/t/${k2.token}/done?reason=submitted&a=${k2.attemptId}`);
  await expect(page.getByRole('heading', { name: 'Waktu habis' })).toBeVisible();
});

test('S2 (tiket, API): 503 sungguhan membawa tiket; hanya isi yang sama diterima sesudah waktu habis', async ({ admin, anon }) => {
  test.setTimeout(4 * 60_000);
  const k = await kandidatPapi(admin, anon, 'Tiket');
  const api = `/api/candidate/${k.token}/attempt/${k.attemptId}`;
  await kirim(anon, `${api}/start`, {});
  const [s0, s1] = k.soal;
  const jawab = { choice: s0.options[0].optionKey };

  // Batas digeser SEBELUM mengunci (UPDATE ikut tertahan kunci). Kunci dipegang
  // sampai permintaan kembali (maks 25 dtk) → transaksi jawaban (10 dtk) habis → 503.
  await majukanBatas(k.attemptId, 60);
  const kunci = await kunciAttempt(k.attemptId, 25_000);
  const t0 = Date.now();
  const r = await anon.post(`${api}/answer`, { data: { testItemId: s0.id, answer: jawab } });
  const lama = Date.now() - t0;
  console.log('[S2] lama permintaan (ms):', lama);
  await kunci.lepas();
  // lock_timeout 8 dtk di route: 503 tiba sebelum kunci uji (25 dtk) lepas.
  expect(lama, 'batas tunggu kunci 8 dtk berlaku').toBeLessThan(12_000);
  const j = (await r.json()) as { code?: string; tiket?: string };
  console.log('[S2] jawaban saat terkunci:', r.status(), j.code, j.tiket ? '(ada tiket)' : '(tanpa tiket)');
  expect(r.status()).toBe(503);
  expect(j.code).toBe('SIMPAN_GAGAL');
  expect(j.tiket).toBeTruthy();

  // Waktu habis (+ ditutup server lewat /time). Batas = jam tiba + 1 dtk, bukan
  // "sekarang − 15": dengan lock_timeout 8 dtk permintaan kembali ±9 dtk, jadi
  // "sekarang − 15" jatuh SEBELUM jam tiba dan tiketnya (benar) ditolak.
  const tibaMs = Number(j.tiket!.split('.')[0]);
  await prisma.testAttempt.update({ where: { id: k.attemptId }, data: { deadlineAt: new Date(tibaMs + 1_000) } });
  expect(Date.now() - (tibaMs + 1_000), 'batas sudah lewat > kelonggaran 3 dtk').toBeGreaterThan(3_000);
  await anon.get(`${api}/time`);
  // Belum ada jawaban tersimpan (503 tadi tidak menulis) → ditutup EXPIRED (candidate-session.ts, hasAnswers).
  expect((await prisma.testAttempt.findUniqueOrThrow({ where: { id: k.attemptId } })).status).toBe('EXPIRED');

  const tanpa = await anon.post(`${api}/answer`, { data: { testItemId: s1.id, answer: { choice: s1.options[0].optionKey } } });
  // Satu-satunya tes sesi ini sudah tertutup → penjaga sesi menolak lebih dulu (403);
  // kalau sesi masih hidup, route menolak 409 CLOSED. Keduanya = ditolak.
  expect([403, 409], 'tanpa tiket: ditolak').toContain(tanpa.status());
  const palsu = await anon.post(`${api}/answer`, {
    data: { testItemId: s0.id, answer: { choice: s0.options[1].optionKey }, tiket: j.tiket },
  });
  expect(palsu.status(), 'tiket untuk isi lain: ditolak').toBe(409);
  const sah = await anon.post(`${api}/answer`, { data: { testItemId: s0.id, answer: jawab, tiket: j.tiket } });
  expect(sah.status(), 'tiket sah sesudah waktu habis: diterima').toBe(200);
  expect((await prisma.testAttempt.findUniqueOrThrow({ where: { id: k.attemptId } })).status, 'kini punya jawaban').toBe('AUTO_SUBMITTED');

  const raw = await prisma.rawResponse.findUniqueOrThrow({
    where: { testAttemptId_testItemId: { testAttemptId: k.attemptId, testItemId: s0.id } },
  });
  const tiba = Number(j.tiket!.split('.')[0]);
  expect(raw.answeredAt.getTime(), 'jam jawaban = jam tiba pertama').toBe(tiba);
  expect(raw.isLate, 'tiba sebelum batas: tidak terlambat').toBe(false);
  expect(await prisma.rawResponse.count({ where: { testAttemptId: k.attemptId } }), 'yang tanpa tiket tidak tersimpan').toBe(1);
  const hasil = await prisma.testResult.findUnique({ where: { testAttemptId: k.attemptId }, select: { status: true } });
  console.log('[S2] status hasil sesudah hitung ulang:', hasil?.status);
});

test('S3 (layar): salinan dikirim sesudah muat ulang; waktu habis → tanda di kandidat & HRD', async ({ admin, anon, browser }) => {
  test.setTimeout(6 * 60_000);
  const k = await kandidatPapi(admin, anon, 'Layar');
  const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  let blokir = false;
  await page.route('**/answer', async (route) => {
    if (blokir) await route.abort('connectionrefused');
    else await route.continue();
  });
  await page.goto(`/t/${k.token}/test/${k.attemptId}`);
  await page.getByRole('button', { name: 'Mulai tes sekarang' }).click();
  const pilih = async () => {
    await page.locator('div.grid > div:not([aria-hidden]) button[aria-pressed]').first().click();
    await page.waitForTimeout(400);
  };
  const tersimpan = () => prisma.rawResponse.count({ where: { testAttemptId: k.attemptId } });

  for (let i = 0; i < 3; i++) await pilih();
  await expect.poll(tersimpan, { timeout: 30_000 }).toBe(3);

  blokir = true;
  await pilih();
  await pilih();
  const salinan = () =>
    page.evaluate((id) => Object.keys(JSON.parse(localStorage.getItem(`jawaban-antrean:${id}`) ?? '{}')).length, k.attemptId);
  await expect.poll(salinan, { timeout: 10_000 }).toBe(2);
  await page.reload();
  await expect.poll(salinan, { timeout: 20_000 }).toBe(2);
  await foto(page, 'k05-sesudah-muat-ulang-diblokir');
  blokir = false;
  await expect.poll(tersimpan, { timeout: 60_000 }).toBe(5);
  await expect.poll(salinan, { timeout: 30_000 }).toBe(0);

  // Waktu habis selagi satu jawaban tidak bisa terkirim.
  blokir = true;
  await page.locator('nav[aria-label="Navigasi soal"] button').nth(6).click();
  await pilih();
  await majukanBatas(k.attemptId, 2);
  await expect(page.getByText('1 jawaban masih dikirim.')).toBeVisible({ timeout: 40_000 });
  await expect(page.getByText('Jangan tutup halaman ini.')).toBeVisible();
  await foto(page, 'k05-masih-dikirim');
  await page.waitForURL(/\/done\?/, { timeout: 120_000 });
  expect(page.url()).toContain(`a=${k.attemptId}`);
  expect(page.url()).toContain('tt=1');
  await expect(page.getByText('1 jawaban tidak terkirim karena koneksi terputus.')).toBeVisible();
  await expect(page.getByText('Kalau ada pertanyaan, hubungi tim rekrutmen Infarm.')).toBeVisible();
  await foto(page, 'k05-halaman-selesai');

  await expect
    .poll(() => prisma.catatanPengaturan.count({ where: { jenis: 'JAWABAN_TIDAK_TERKIRIM', sasaran: `attempt:${k.attemptId}` } }), {
      timeout: 20_000,
    })
    .toBe(1);
  const hasil = await prisma.testResult.findUniqueOrThrow({ where: { testAttemptId: k.attemptId }, select: { id: true } });
  await admin.page.goto(`/hrd/results/${hasil.id}`);
  await expect(admin.page.getByText('1 jawaban tidak terkirim karena koneksi.')).toBeVisible();
  await foto(admin.page, 'k05-hrd-hasil');
  await ctx.close();
});

test('S4 (layar): tiket dari 503 sungguhan, jawaban diterima sesudah waktu habis', async ({ admin, anon, browser }) => {
  test.setTimeout(5 * 60_000);
  const k = await kandidatPapi(admin, anon, 'TiketLayar');
  const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  const status503: string[] = [];
  page.on('response', async (r) => {
    if (r.url().endsWith('/answer') && r.status() === 503) status503.push(String((await r.json().catch(() => ({}))).tiket ? 'tiket' : 'tanpa'));
  });
  await page.goto(`/t/${k.token}/test/${k.attemptId}`);
  await page.getByRole('button', { name: 'Mulai tes sekarang' }).click();
  await page.locator('div.grid > div:not([aria-hidden]) button[aria-pressed]').first().click();
  await expect.poll(() => prisma.rawResponse.count({ where: { testAttemptId: k.attemptId } }), { timeout: 30_000 }).toBe(1);

  // Batas dekat (digeser sebelum mengunci); kunci dipegang sampai 503 pertama terlihat.
  await majukanBatas(k.attemptId, 15);
  const kunci = await kunciAttempt(k.attemptId, 25_000);
  await page.locator('nav[aria-label="Navigasi soal"] button').nth(1).click();
  await page.locator('div.grid > div:not([aria-hidden]) button[aria-pressed]').first().click();
  await expect.poll(() => status503.length, { timeout: 40_000 }).toBeGreaterThan(0);
  await kunci.lepas();
  expect(status503[0]).toBe('tiket');
  await page.waitForURL(/\/done\?/, { timeout: 120_000 });
  await foto(page, 'k05-tiket-selesai');
  expect(page.url(), 'tidak ada yang tidak terkirim').not.toContain('tt=');
  expect(await prisma.rawResponse.count({ where: { testAttemptId: k.attemptId } }), 'jawaban bertiket tersimpan').toBe(2);
  const a = await prisma.testAttempt.findUniqueOrThrow({ where: { id: k.attemptId }, select: { status: true, deadlineAt: true } });
  console.log('[S4] status attempt:', a.status);
  await ctx.close();
});

test.afterAll(async () => {
  await prisma.$disconnect();
  await polos.$disconnect();
});
