/**
 * Rilis 9i — alur gabung psikotes + tes teknis, ketiga kombinasi lowongan, dan lima hal
 * yang belum dicoba manual (daftar persiapan rilis bagian 1d):
 *   K1 pencabutan "Hasil tes", daftar tes terbaru sesudah data diri, pita judul panel
 *   gabungan, halaman Terkirim berlogo (/t tes teknis & /s/), gulir sesudah jendela
 *   bertumpuk ditutup.
 * Surat DITAHAN; tautan dibaca dari berkas surat tertahan.
 */
import type { APIRequestContext, Page } from '@playwright/test';
import {
  test,
  expect,
  prisma,
  kirim,
  aksiLowongan,
  kirimPsikotesEmail,
  suratUntuk,
  tautanTerakhir,
  tokenDari,
  isiProfil,
  kerjakanTes,
  sesiDari,
  harapTab,
  type Hrd,
  type KandidatUji,
} from '../bantu/uji';
import { buatLowongan, buatKandidat, lolosCv, tambahUser, kode, bukaLamaran, tindakanBaris } from '../f1f2/bantu';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { KALIMAT_ATURAN_WAKTU } from '../../src/lib/whatsapp';

const EM = process.env.UJI_EMAIL ?? 'uji-rilis9i.';
test.describe.configure({ mode: 'serial' });

async function formUjian(): Promise<string> {
  const f = await prisma.screeningForm.findFirstOrThrow({
    where: { peran: 'UJIAN', akarId: null, arsipPada: null },
    select: { id: true },
  });
  return f.id;
}

async function lowongan(admin: Hrd, nama: string, tes: string[], ujian: boolean) {
  const L = await buatLowongan(admin, { nama, tes });
  if (ujian) {
    await aksiLowongan(admin.api, L.id, {
      action: 'SCREENING',
      naskahId: null,
      formIds: [],
      ujianIds: [await formUjian()],
      prescreeningIds: [],
      modePrescreening: 'WHATSAPP',
    });
  }
  return L;
}

/** Isi semua isian yang tampil dengan nilai wajar, lalu "Kirim jawaban". */
async function isiDanKirim(page: Page) {
  for (const t of await page.locator('textarea:visible').all()) await t.fill('Jawaban uji rilis 9i.');
  for (const i of await page.locator('input:visible').all()) {
    const tipe = (await i.getAttribute('type')) ?? 'text';
    if (tipe === 'radio' || tipe === 'checkbox' || tipe === 'hidden') continue;
    if ((await i.inputValue()) !== '') continue;
    // Bentuk TAUTAN berupa kotak teks biasa — dikenali dari bunyi pertanyaannya.
    const konteks = await i.evaluate((el) => el.parentElement?.parentElement?.textContent ?? '');
    if (tipe === 'url' || /tautan|link|url/i.test(`${(await i.getAttribute('placeholder')) ?? ''} ${konteks}`)) await i.fill('https://contoh.test/portofolio');
    else if (tipe === 'email') await i.fill(`${EM}isi@contoh.test`);
    else if (tipe === 'date') await i.fill('2026-11-01');
    else if ((await i.getAttribute('inputmode')) === 'numeric') await i.fill('1000000');
    else await i.fill('Jawaban uji');
  }
  const grup = new Set<string>();
  for (const r of await page.locator('input[type=radio]:visible, input[type=checkbox]:visible').all()) {
    const n = (await r.getAttribute('name')) ?? '';
    if (grup.has(n)) continue;
    grup.add(n);
    await r.check();
  }
  for (const s of await page.locator('select:visible').all()) {
    const opsi = await s.locator('option').all();
    for (const o of opsi) {
      const v = await o.getAttribute('value');
      if (v) {
        await s.selectOption(v);
        break;
      }
    }
  }
  // Bentuk YA_TIDAK berupa dua tombol, bukan radio.
  for (const b of await page.getByRole('button', { name: 'Ya', exact: true }).all()) await b.click();
  await page.getByRole('button', { name: 'Kirim jawaban' }).click();
}

const K: Record<string, { L: { id: string; nama: string }; k: KandidatUji; link: string }> = {};

test('1. Surat & panel /t per kombinasi lowongan ({{isi_tes}}, {{aturan_waktu}}, ejaan, tanpa tanggal)', async ({ admin, anon }) => {
  const kasus = [
    { kunci: 'GABUNG', tes: ['DISC'], ujian: true, isi: 'tes psikotes dan tes teknis', aturan: true, judul: 'Informasi penting pelaksanaan tes' },
    { kunci: 'PSIKOTES', tes: ['DISC'], ujian: false, isi: 'tes psikotes', aturan: true, judul: 'Informasi Penting Pelaksanaan Psikotes' },
    { kunci: 'TEKNIS', tes: [] as string[], ujian: true, isi: 'tes teknis', aturan: false, judul: 'Informasi penting pelaksanaan tes teknis' },
  ];
  for (const c of kasus) {
    const L = await lowongan(admin, `Rilis ${c.kunci}`, c.tes, c.ujian);
    const k = await buatKandidat(admin, L.id, c.kunci, `${EM}${kode()}@contoh.test`);
    await lolosCv(admin, k);
    await harapTab(k.id, 'PSIKOTES', `${c.kunci}: Lolos CV tanpa prescreening → tab Psikotes & Tes teknis`);
    const link = await kirimPsikotesEmail(admin, k);
    K[c.kunci] = { L, k, link };

    const surat = suratUntuk(k.email).at(-1)!;
    expect(surat.teks, `${c.kunci}: {{isi_tes}}`).toContain(`lolos ke tahap ${c.isi}.`);
    expect(surat.teks.includes(KALIMAT_ATURAN_WAKTU), `${c.kunci}: {{aturan_waktu}}`).toBe(c.aturan);
    expect(surat.teks, `${c.kunci}: "24 jam" tetap`).toContain('24 jam ke depan');
    expect(surat.teks, `${c.kunci}: tanpa penanda mentah`).not.toMatch(/\{\{/);

    const html = await (await anon.get(`/t/${tokenDari(link)}`)).text();
    expect(html, `${c.kunci}: judul panel`).toContain(c.judul);
    expect(html.includes('Mulai tes sekarang'), `${c.kunci}: tombol Mulai disebut hanya kalau ada psikotes`).toBe(c.tes.length > 0);
    expect(html, 'ejaan lama tidak tersisa').not.toMatch(/Mulai test sekarang|Psikotest/);
    if (c.ujian) {
      expect(html).toContain('Tes teknis tidak punya batas waktu pengerjaan selain masa berlaku link.');
      expect(html, 'tanpa tanggal masa berlaku').not.toMatch(/masa berlaku link \(sampai/);
    }
  }
});

test('2 & 3. Daftar tes langsung terbaru sesudah data diri; pita judul panel gabungan', async ({ browser }) => {
  const { k, link } = K.GABUNG;
  const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(link);
  await expect(page.getByText('Belum diisi')).toBeVisible();
  await expect(page.locator('h3', { hasText: 'Tes psikotes' }), 'pita judul psikotes').toHaveClass(/bg-brand-100/);
  await expect(page.locator('h3', { hasText: 'Tes teknis' }), 'pita judul tes teknis').toHaveClass(/bg-brand-100/);

  await page.getByRole('link', { name: 'Isi sekarang' }).click();
  await page.locator('#fullName').fill(k.nama);
  await page.locator('#email').fill(k.email);
  await page.locator('#phone').fill('081234567890');
  // Kotak tanggal lahir diketik dd/mm/yyyy (pola uji/alur 07-layar).
  await page.locator('input[placeholder="dd/mm/yyyy"]').first().fill('01/01/1998');
  await page.locator('#gender').selectOption({ index: 1 });
  await page.locator('#lastEducation').selectOption({ index: 7 });
  await page.getByRole('button', { name: 'Simpan & lanjut' }).click();
  await page.waitForURL((u) => u.pathname === `/t/${tokenDari(link)}`, { timeout: 60_000 });
  // TANPA muat ulang: daftar harus sudah membaca data diri yang barusan disimpan.
  await expect(page.getByText('Sudah dilengkapi'), 'daftar tes terbaru tanpa muat ulang').toBeVisible();
  await expect(page.getByRole('link', { name: 'Mulai' }).first()).toBeVisible();
  await ctx.close();
});

test('4. Halaman Terkirim tes teknis berlogo & rata tengah', async ({ browser, anon }) => {
  const { k, link } = K.TEKNIS;
  await isiProfil(anon, link, k.nama, k.email);
  const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(`/t/${tokenDari(link)}/tes-teknis`);
  await isiDanKirim(page);
  const judul = page.getByRole('heading', { name: 'Terkirim' });
  await expect(judul).toBeVisible();
  await expect(page.getByRole('img', { name: 'infarm.id Career' })).toBeVisible();
  await expect(judul.locator('..')).toHaveClass(/text-center/);
  await ctx.close();
});

test('5. Halaman Terkirim tautan /s/ berlogo & rata tengah', async ({ admin, browser }) => {
  const L = await buatLowongan(admin, { nama: 'Rilis S', tes: ['DISC'], mode: 'APLIKASI', form: true });
  const k = await buatKandidat(admin, L.id, 'S', `${EM}${kode()}@contoh.test`);
  await lolosCv(admin, k);
  const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: false });
  await kirim(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING', lamaranId: k.id, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi });
  const tautan = tautanTerakhir(k.email, '/s/');
  const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(tautan);
  await isiDanKirim(page);
  const judul = page.getByRole('heading', { name: 'Terkirim' });
  await expect(judul).toBeVisible();
  await expect(page.getByRole('img', { name: 'infarm.id Career' })).toBeVisible();
  await expect(judul.locator('..')).toHaveClass(/text-center/);
  await ctx.close();
});

async function kerjakanTesTeknisLayar(browser: import('@playwright/test').Browser, link: string) {
  const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage();
  await page.goto(`/t/${tokenDari(link)}/tes-teknis`);
  await isiDanKirim(page);
  await expect(page.getByRole('heading', { name: 'Terkirim' })).toBeVisible();
  await ctx.close();
}

test('6. Kirim hasil gabung ke user lalu K1: cabut "Hasil tes" mematikan tautan /u', async ({ admin, anon, browser }) => {
  const { L, k, link } = K.GABUNG;
  await kerjakanTes(anon as APIRequestContext, link, { nama: k.nama, email: k.email, isiProfil: false });
  await kerjakanTesTeknisLayar(browser, link);
  const sesiId = await sesiDari(k.id);
  await expect.poll(async () => (await prisma.testSession.findUniqueOrThrow({ where: { id: sesiId } })).status, 'sesi gabung selesai').toBe('COMPLETED');

  const emailU = `${EM}user.${kode()}@contoh.test`;
  const U = await tambahUser(admin, L.id, 'Pak Uji', emailU, { terimaPsikotes: true, terimaUjian: true });
  await admin.page.goto(`/hrd/pengaturan-lowongan/${L.id}`);
  const baris = admin.page.getByRole('row', { name: /Pak Uji/ });
  await expect(baris.getByLabel('Hasil tes (psikotes & tes teknis)'), 'satu centang gabungan').toBeVisible();
  await expect(baris.getByLabel('Psikotes', { exact: true }), 'tidak ada centang psikotes terpisah').toHaveCount(0);

  await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [U.id] });
  const t = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: U.id } });
  expect([...t.bagian].sort(), 'izin gabungan: psikotes & tes teknis bersama').toEqual(['PSIKOTES', 'UJIAN']);
  const u = new URL(tautanTerakhir(emailU, '/u/')).pathname;
  const html = await (await anon.get(u)).text();
  expect(html, '/u memuat tes teknis').toContain('Jawaban ujian tulis');

  // K1 lewat layar: cabut centang gabungan → penegasan → tautan mati. Halaman dimuat
  // ULANG sesudah hasil dikirim — hitungan tautan terdampak dibaca saat halaman dimuat.
  await admin.page.goto(`/hrd/pengaturan-lowongan/${L.id}`);
  await baris.getByLabel('Hasil tes (psikotes & tes teknis)').click();
  await expect(admin.page.getByText(/link hasil milik/), 'penegasan menyebut tautan').toBeVisible();
  const r = admin.page.waitForResponse((x) => x.url().includes('/api/hrd/lowongan/') && x.request().method() === 'POST');
  await admin.page.getByRole('button', { name: 'Ya, cabut izinnya' }).click();
  expect((await r).status()).toBe(200);
  const sesudah = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: U.id } });
  expect(sesudah.revokedAt, 'tautan tanpa sisa bagian dicabut').not.toBeNull();
  const pu = await prisma.positionUser.findUniqueOrThrow({ where: { id: U.id } });
  expect([pu.terimaPsikotes, pu.terimaUjian], 'kedua kolom ditulis sama').toEqual([false, false]);
  expect(await (await anon.get(u)).text()).toContain('Link sudah tidak berlaku');
});

test('7. Gulir halaman tidak tersangkut sesudah Tinjau hasil → Tidak lolos ditutup bersama', async ({ admin }) => {
  const { L, k } = K.GABUNG;
  const page = admin.page;
  await bukaLamaran(page, 'PSIKOTES', L.id);
  await tindakanBaris(page, k.nama, 'Tinjau hasil');
  const tinjau = page.getByRole('dialog', { name: 'Hasil psikotes' });
  await expect(tinjau).toBeVisible();
  await tinjau.getByRole('button', { name: 'Tidak lolos', exact: true }).click();
  const dlg = page.getByRole('dialog', { name: 'Tidak lolos' });
  await expect(dlg).toBeVisible();
  // Satu kandidat: pilihan alasan tanpa label per nama (beda dari jendela massal).
  await dlg.locator("select").first().selectOption({ index: 1 });
  await dlg.getByRole('button', { name: 'Tidak dikabari' }).click();
  await dlg.getByRole('button', { name: 'Periksa sebelum menandai…' }).click().catch(() => undefined);
  const centang = dlg.getByLabel('Saya sudah memeriksa daftar ini');
  if (await centang.count()) await centang.check();
  await dlg.getByRole('button', { name: /Tidak loloskan 1 kandidat/ }).click();
  await expect(dlg).toBeHidden();
  await expect(tinjau).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow), 'gulir halaman terbuka lagi').toBe('');
  await harapTab(k.id, 'TIDAK_LOLOS');
});
