/**
 * "Ubah tes" — tiga kasus tepi (12 November 2026), ke dev:staging, surat DITAHAN.
 *
 *  1. ATURAN PER TES: DISC sudah selesai → admin tetap bisa menambah CFIT dan
 *     membuang PAPI yang belum dimulai; DISC tidak bisa dibuang.
 *  2. SEMUA TES SISA DIBUANG: sesi biasa jadi SELESAI (bukan macet "berjalan");
 *     alur gabung dengan tes teknis yang belum dijawab tetap berjalan, lalu
 *     selesai begitu tes teknisnya dijawab.
 *  3. DUA ADMIN & KEDALUWARSA: versi yang sudah basi ditolak, dua simpanan
 *     serentak = satu menang, satu ditolak; link lewat masa berlaku ditolak.
 *     Tidak ada susunan yang tertimpa diam-diam.
 *
 * Data: "UJI-UT —", alamat uji-ut.*@contoh.test. Pembersih: lihat 01-ubah-tes.
 */
import { test, expect, prisma, kirim, ditolak, aksiLowongan, isiProfil, tautanTerakhir, tokenDari, type Hrd } from '../bantu/uji';
import type { APIRequestContext, Page } from '@playwright/test';
import { buatLowongan, buatKandidat, lolosCv, kode } from '../f1f2/bantu';
import { naskahBawaan } from '../../src/lib/template-kiriman';

const ALASAN = 'uji otomatis kasus tepi ubah tes';
const surel = () => `uji-ut.${kode()}@contoh.test`;
test.describe.configure({ mode: 'serial' });

async function kirimLink(hrd: Hrd, lamaranId: string) {
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
  await kirim(hrd.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi });
}
async function sesiDariLamaran(id: string) {
  const l = await prisma.application.findUniqueOrThrow({ where: { id }, select: { testSessionId: true } });
  return l.testSessionId!;
}
async function keadaan(sesiId: string) {
  const s = await prisma.testSession.findUniqueOrThrow({
    where: { id: sesiId },
    select: {
      status: true,
      completedAt: true,
      tokenHash: true,
      tesKhususPada: true,
      attempts: { orderBy: { sequence: 'asc' }, select: { id: true, status: true, testDefinition: { select: { code: true } } } },
    },
  });
  return { ...s, tes: s.attempts.map((a) => `${a.testDefinition.code}:${a.status}`) };
}
/** Satu tes DISC dikerjakan sampai terkirim lewat API kandidat (jalur layar). */
async function selesaikanDisc(anon: APIRequestContext, link: string, sesiId: string) {
  const a = await prisma.testAttempt.findFirstOrThrow({
    where: { testSessionId: sesiId, testDefinition: { code: 'DISC' } },
    select: { id: true, testDefinitionId: true },
  });
  const api = `/api/candidate/${tokenDari(link)}/attempt/${a.id}`;
  await kirim(anon, `${api}/start`, {});
  const soal = await prisma.testItem.findMany({
    where: { testDefinitionId: a.testDefinitionId },
    select: { id: true, options: { orderBy: { displayOrder: 'asc' }, select: { optionKey: true } } },
  });
  for (let i = 0; i < soal.length; i += 6) {
    await Promise.all(
      soal.slice(i, i + 6).map((s) =>
        kirim(anon, `${api}/answer`, { testItemId: s.id, answer: { most: s.options[0].optionKey, least: s.options[1].optionKey }, timeSpentMs: 400 }),
      ),
    );
  }
  await kirim(anon, `${api}/submit`, {});
}
const ubah = (admin: Hrd, sesiId: string, badan: Record<string, unknown>) =>
  admin.api.post(`/api/hrd/sessions/${sesiId}`, { data: { action: 'SESUAIKAN_TES', alasan: ALASAN, ...badan }, timeout: 60_000 });
const pratinjau = async (admin: Hrd, sesiId: string) =>
  (await kirim<{ versi: string; terkunci: string[] }>(admin.api, `/api/hrd/sessions/${sesiId}`, { action: 'PRATINJAU_SESUAIKAN' }));

/** Isi semua isian tes teknis yang tampil, lalu kirim (pola uji/rilis9i). */
async function isiDanKirim(page: Page) {
  for (const t of await page.locator('textarea:visible').all()) await t.fill('Jawaban uji ubah tes.');
  for (const i of await page.locator('input:visible').all()) {
    const tipe = (await i.getAttribute('type')) ?? 'text';
    if (tipe === 'radio' || tipe === 'checkbox' || tipe === 'hidden') continue;
    if ((await i.inputValue()) !== '') continue;
    const konteks = await i.evaluate((el) => el.parentElement?.parentElement?.textContent ?? '');
    if (tipe === 'url' || /tautan|link|url/i.test(`${(await i.getAttribute('placeholder')) ?? ''} ${konteks}`)) await i.fill('https://contoh.test/portofolio');
    else await i.fill('Jawaban uji');
  }
  const grup = new Set<string>();
  for (const r of await page.locator('input[type=radio]:visible, input[type=checkbox]:visible').all()) {
    const n = (await r.getAttribute('name')) ?? '';
    if (grup.has(n)) continue;
    grup.add(n);
    await r.check();
  }
  for (const b of await page.getByRole('button', { name: 'Ya', exact: true }).all()) await b.click();
  await page.getByRole('button', { name: 'Kirim jawaban' }).click();
}

test('1. Aturan per tes: DISC selesai, CFIT ditambah, PAPI belum dimulai dibuang', async ({ admin, anon }) => {
  const L = await buatLowongan(admin, { nama: 'Tepi per tes', tes: ['DISC', 'PAPI'] });
  const k = await buatKandidat(admin, L.id, 'Per tes', surel());
  await lolosCv(admin, k);
  await kirimLink(admin, k.id);
  const sesiId = await sesiDariLamaran(k.id);
  const link = tautanTerakhir(k.email, '/t/');
  await isiProfil(anon, link, k.nama, k.email);
  await selesaikanDisc(anon, link, sesiId);
  const awal = await keadaan(sesiId);
  expect(awal.tes).toEqual(['DISC:SUBMITTED', 'PAPI:NOT_STARTED']);
  expect(awal.status).toBe('IN_PROGRESS');

  const p = await pratinjau(admin, sesiId);
  expect(p.terkunci, 'DISC terkunci di jendela').toEqual(['DISC']);
  // DISC (selesai) tidak bisa dibuang.
  const buangDisc = await ubah(admin, sesiId, { kode: ['CFIT'], versi: p.versi });
  expect(buangDisc.status()).toBe(409);
  expect((await buangDisc.json()).message).toMatch(/Tes DISC sudah dimulai atau selesai, jadi terkunci/);
  expect((await keadaan(sesiId)).tes, 'ditolak = tidak ada yang berubah').toEqual(awal.tes);
  // Tambah CFIT, buang PAPI.
  const ok = await ubah(admin, sesiId, { kode: ['DISC', 'CFIT'], versi: p.versi });
  expect(ok.status(), await ok.text()).toBe(200);
  const akhir = await keadaan(sesiId);
  expect(akhir.tes).toEqual(['DISC:SUBMITTED', 'CFIT:NOT_STARTED']);
  expect(akhir.status, 'masih ada tes, sesi tetap berjalan').toBe('IN_PROGRESS');
  expect(akhir.tokenHash, 'link tetap').toBe(awal.tokenHash);
  expect(akhir.attempts[0].id, 'hasil DISC tetap baris yang sama').toBe(awal.attempts[0].id);
  expect(akhir.tesKhususPada).not.toBeNull();
});

test('2a. Semua tes sisa dibuang → sesi SELESAI (bukan macet berjalan)', async ({ admin, anon }) => {
  const L = await buatLowongan(admin, { nama: 'Tepi selesai', tes: ['DISC', 'PAPI'] });
  const k = await buatKandidat(admin, L.id, 'Selesai', surel());
  await lolosCv(admin, k);
  await kirimLink(admin, k.id);
  const sesiId = await sesiDariLamaran(k.id);
  const link = tautanTerakhir(k.email, '/t/');
  await isiProfil(anon, link, k.nama, k.email);
  await selesaikanDisc(anon, link, sesiId);
  const p = await pratinjau(admin, sesiId);
  const r = await ubah(admin, sesiId, { kode: ['DISC'], versi: p.versi });
  expect(r.status(), await r.text()).toBe(200);
  expect((await r.json()).selesai).toBe(true);
  const s = await keadaan(sesiId);
  expect(s.tes).toEqual(['DISC:SUBMITTED']);
  expect(s.status).toBe('COMPLETED');
  expect(s.completedAt).not.toBeNull();
  // Riwayat tahap mencatat sesinya selesai (pindah tab), seperti closeAttempt.
  const riwayat = await prisma.riwayatTahap.findFirst({ where: { applicationId: k.id, keadaan: 'selesai' }, select: { id: true } });
  expect(riwayat, 'riwayat "selesai" tercatat').not.toBeNull();
  // T012 (keputusan pemilik 16/11): sesi selesai TANPA keputusan boleh ditambah
  // tes oleh admin; tes yang sudah dikerjakan tetap SUBMITTED. (Dulu 409.)
  const lagi = await ubah(admin, sesiId, { kode: ['DISC', 'PAPI'] });
  expect(lagi.status(), await lagi.text()).toBe(200);
  const s2 = await keadaan(sesiId);
  expect(s2.tes.sort()).toEqual(['DISC:SUBMITTED', 'PAPI:NOT_STARTED']);
  // Halaman kandidat tidak menawarkan tes apa pun lagi.
  const done = await anon.get(`/t/${tokenDari(link)}`, { maxRedirects: 0 });
  expect([200, 307, 308]).toContain(done.status());
});

test('2b. Alur gabung: psikotes sisa dibuang, tes teknis belum dijawab → tetap berjalan, lalu selesai', async ({ admin, anon, browser }) => {
  const L = await buatLowongan(admin, { nama: 'Tepi gabung', tes: ['DISC', 'PAPI'] });
  const formUjian = await prisma.screeningForm.findFirstOrThrow({ where: { peran: 'UJIAN', akarId: null, arsipPada: null }, select: { id: true } });
  await aksiLowongan(admin.api, L.id, { action: 'SCREENING', naskahId: null, formIds: [], ujianIds: [formUjian.id], prescreeningIds: [], modePrescreening: 'WHATSAPP' });
  const k = await buatKandidat(admin, L.id, 'Gabung', surel());
  await lolosCv(admin, k);
  await kirimLink(admin, k.id);
  const sesiId = await sesiDariLamaran(k.id);
  const link = tautanTerakhir(k.email, '/t/');
  await isiProfil(anon, link, k.nama, k.email);
  await selesaikanDisc(anon, link, sesiId);
  const p = await pratinjau(admin, sesiId);
  const r = await ubah(admin, sesiId, { kode: ['DISC'], versi: p.versi });
  expect(r.status(), await r.text()).toBe(200);
  expect((await r.json()).selesai, 'tes teknis belum dijawab').toBe(false);
  expect((await keadaan(sesiId)).status, 'tetap berjalan, menunggu tes teknis').toBe('IN_PROGRESS');
  // Tes teknis terbuka (psikotes yang tersisa sudah selesai) dan bisa dijawab → sesi selesai.
  const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(`/t/${tokenDari(link)}/tes-teknis`);
  await isiDanKirim(page);
  await expect(page.getByRole('heading', { name: 'Terkirim' })).toBeVisible();
  await ctx.close();
  await expect.poll(async () => (await keadaan(sesiId)).status, { timeout: 30_000 }).toBe('COMPLETED');
});

test('3. Dua admin bersamaan & link kedaluwarsa: tidak ada yang tertimpa diam-diam', async ({ admin }) => {
  const L = await buatLowongan(admin, { nama: 'Tepi dua admin', tes: ['DISC', 'PAPI'] });
  const k = await buatKandidat(admin, L.id, 'Dua admin', surel());
  await lolosCv(admin, k);
  await kirimLink(admin, k.id);
  const sesiId = await sesiDariLamaran(k.id);

  // Dua jendela dibuka berurutan, keduanya membaca versi yang sama.
  const v0 = (await pratinjau(admin, sesiId)).versi;
  const pertama = await ubah(admin, sesiId, { kode: ['PAPI'], versi: v0 });
  expect(pertama.status(), await pertama.text()).toBe(200);
  const kedua = await ubah(admin, sesiId, { kode: ['DISC', 'CFIT'], versi: v0 });
  expect(kedua.status(), 'jendela kedua memakai versi basi').toBe(409);
  expect((await kedua.json()).message).toMatch(/baru saja diubah orang lain/);
  expect((await keadaan(sesiId)).tes, 'susunan admin pertama utuh').toEqual(['PAPI:NOT_STARTED']);

  // Dua simpanan SERENTAK dengan versi yang sama: tepat satu yang lolos.
  const v1 = (await pratinjau(admin, sesiId)).versi;
  const [a, b] = await Promise.all([
    ubah(admin, sesiId, { kode: ['DISC'], versi: v1 }),
    ubah(admin, sesiId, { kode: ['BELBIN'], versi: v1 }),
  ]);
  const kode2 = [a.status(), b.status()].sort();
  expect(kode2, 'satu menang, satu ditolak').toEqual([200, 409]);
  const pemenang = a.status() === 200 ? 'DISC' : 'BELBIN';
  expect((await keadaan(sesiId)).tes, 'yang tersimpan persis susunan pemenang').toEqual([`${pemenang}:NOT_STARTED`]);

  // Kedaluwarsa: masa berlaku digeser ke masa lalu (data uji saja).
  await prisma.testSession.update({ where: { id: sesiId }, data: { expiresAt: new Date(Date.now() - 60_000) } });
  const sebelum = (await keadaan(sesiId)).tes;
  await ditolak(admin.api, `/api/hrd/sessions/${sesiId}`, { action: 'PRATINJAU_SESUAIKAN' }, [409]);
  const lewat = await ubah(admin, sesiId, { kode: ['PAPI', 'DISC'] });
  expect(lewat.status()).toBe(409);
  expect((await lewat.json()).message).toMatch(/Masa berlaku link ini sudah lewat/);
  expect((await keadaan(sesiId)).tes, 'kedaluwarsa = tidak ada yang berubah').toEqual(sebelum);
});
