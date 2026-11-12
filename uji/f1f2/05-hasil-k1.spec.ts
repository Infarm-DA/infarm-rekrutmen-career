/** Hasil ke user (salinan beku + versi norma) lalu F2 K1 — mencabut izin menyempitkan tautan /u/. */
import type { Page } from '@playwright/test';
import { test, expect, prisma, aksiLamaran, buatLinkTes, kerjakanTes, sesiDari, tautanTerakhir } from '../bantu/uji';
import { TEMPLATE, buatKandidat, buatLowongan, bukaLamaran, kode, lolosCv, tambahUser, tindakanBaris, waDibuka } from './bantu';

async function cabut(page: Page, namaUser: string, centang: 'Prescreening' | 'Hasil tes (psikotes & tes teknis)') {
  const baris = page.getByRole('row', { name: new RegExp(namaUser) });
  const r = page.waitForResponse((x) => x.url().includes('/api/hrd/lowongan/') && x.request().method() === 'POST');
  await baris.getByLabel(centang, { exact: true }).click();
  const kotak = page.getByText(/tautan hasil milik/);
  await expect(kotak, 'penegasan muncul sebelum disimpan').toBeVisible();
  const teks = ((await kotak.textContent()) ?? '').replace(/\s+/g, ' ');
  await page.getByRole('button', { name: 'Ya, cabut izinnya' }).click();
  const jawab = await r;
  expect(jawab.status()).toBe(200);
  return { teks, json: (await jawab.json()) as { disempitkan?: number; dicabut?: number } };
}

test('5 & 6. Hasil ke user beku + versi norma; K1 cabut izin menyempitkan lalu mencabut tautan', async ({ admin, anon }) => {
  const H = await buatLowongan(admin, { nama: 'Hasil K1', tes: ['PAPI'], template: true });
  const emailU = `uji-otomatis.user.h${kode()}@contoh.test`;
  const U = await tambahUser(admin, H.id, 'Hasil K1', emailU, { terimaPrescreening: true, terimaPsikotes: true });
  const k = await buatKandidat(admin, H.id, 'Hasil K1');
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('Hasil K1'));
  await aksiLamaran(admin.api, k.id, { action: 'PINDAH_PSIKOTES' });
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  const sesiId = await sesiDari(k.id);

  // 5. Kirim hasil dari jendela Tinjau hasil.
  await bukaLamaran(admin.page, 'PSIKOTES', H.id);
  await tindakanBaris(admin.page, k.nama, 'Tinjau hasil');
  const dlg = admin.page.getByRole('dialog', { name: 'Hasil psikotes' });
  await dlg.getByRole('button', { name: /^Kirim hasil ke user$/ }).click();
  const pilih = dlg.locator('label', { hasText: emailU }).locator('input[type=checkbox]');
  await expect(pilih).toBeVisible();
  if (!(await pilih.isChecked())) await pilih.check();
  const kirimR = admin.page.waitForResponse((x) => x.url().includes(`/api/hrd/sessions/${sesiId}/kirim-hasil`) && x.request().method() === 'POST');
  await dlg.getByRole('button', { name: /^Kirim ke 1 user/ }).click();
  // Penegasan sebelum surat hasil berangkat (27 Oktober 2026, c8af9d3).
  await admin.page.getByRole('button', { name: 'Ya, kirim ke 1 user' }).click();
  expect((await kirimR).status()).toBe(200);
  await expect(dlg.getByText(/terkirim ke|gagal,/).first()).toBeVisible();

  // SMTP email B kadang habis waktu (login 12–15 dtk vs batas 15 dtk). Kalau
  // gagal, kirim ulang lewat "Surat belum terkirim" — tautan yang sama.
  for (let coba = 1; coba <= 3; coba++) {
    const d = await prisma.mailDelivery.findFirst({ where: { tujuan: emailU }, select: { status: true, alasan: true } });
    console.log(`[5] status surat hasil (percobaan ${coba}):`, JSON.stringify(d));
    if (d?.status === 'TERKIRIM') break;
    await admin.page.goto('/hrd/surat');
    const kartuSurat = admin.page.locator('li', { hasText: emailU }).first();
    await kartuSurat.getByRole('button', { name: 'Kirim ulang' }).click();
    const ulang = admin.page.waitForResponse((x) => x.url().includes('/api/hrd/surat/') && x.request().method() === 'POST');
    await admin.page.getByRole('button', { name: 'Ya, kirim ulang', exact: true }).click();
    await ulang;
  }
  expect((await prisma.mailDelivery.findFirst({ where: { tujuan: emailU } }))?.status, 'surat hasil akhirnya terkirim').toBe('TERKIRIM');

  const tautanU = new URL(tautanTerakhir(emailU, '/u/')).pathname;
  let t = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: U.id } });
  console.log('[5] tautan:', { bagian: t.bagian, dibekukanPada: t.dibekukanPada });
  expect(t.bagian.sort()).toEqual(['PRESCREENING', 'PSIKOTES']);
  expect(t.dibekukanPada, 'hasil dibekukan saat terkirim').not.toBeNull();
  expect(await prisma.hasilTerkirim.count({ where: { resultLinkId: t.id } }), 'salinan beku').toBeGreaterThan(0);
  const u1 = await anon.get(tautanU);
  expect(u1.status()).toBe(200);
  const html1 = await u1.text();
  const versi = /Dihitung dengan norma[^<]*/.exec(html1)?.[0];
  console.log('[5] /u/ menyebut:', versi);
  expect(versi, '/u/ menyebut versi norma').toBeTruthy();
  expect(html1).toMatch(/Prescreening/);

  // 6. K1 — cabut "Psikotes": penegasan menyebut jumlah, /u/ tinggal Prescreening.
  await admin.page.goto(`/hrd/pengaturan-lowongan/${H.id}`);
  const c1 = await cabut(admin.page, U.nama, 'Hasil tes (psikotes & tes teknis)');
  console.log('[6] penegasan psikotes:', c1.teks, '→', c1.json);
  expect(c1.teks).toMatch(/1 tautan hasil/);
  expect(c1.json).toMatchObject({ disempitkan: 1, dicabut: 0 });
  t = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: U.id } });
  expect(t.bagian).toEqual(['PRESCREENING']);
  const html2 = await (await anon.get(tautanU)).text();
  expect(html2, 'bagian psikotes hilang dari /u/').not.toMatch(/Dihitung dengan norma/);
  expect(html2).toMatch(/Prescreening/);

  // Cabut "Prescreening" — tidak tersisa bagian apa pun → tautan dicabut.
  await admin.page.reload();
  const c2 = await cabut(admin.page, U.nama, 'Prescreening');
  console.log('[6] penegasan prescreening:', c2.teks, '→', c2.json);
  expect(c2.teks).toMatch(/ikut dicabut/);
  expect(c2.json).toMatchObject({ disempitkan: 0, dicabut: 1 });
  t = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: U.id } });
  expect(t.revokedAt, 'tautan dicabut').not.toBeNull();
  const html3 = await (await anon.get(tautanU)).text();
  expect(html3, '/u/ tidak lagi menampilkan hasil').not.toMatch(/Dihitung dengan norma|>Prescreening</);

  // Mencentang lagi TIDAK memulihkan tautan lama.
  await admin.page.reload();
  const r = admin.page.waitForResponse((x) => x.url().includes('/api/hrd/lowongan/') && x.request().method() === 'POST');
  await admin.page.getByRole('row', { name: new RegExp(U.nama) }).getByLabel('Hasil tes (psikotes & tes teknis)', { exact: true }).click();
  expect((await r).status()).toBe(200);
  t = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: U.id } });
  expect(t.revokedAt, 'tetap dicabut').not.toBeNull();
  expect(t.bagian).toEqual(['PRESCREENING']);
});
