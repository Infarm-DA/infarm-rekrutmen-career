/** F2 temuan 6 — dua HRD: keputusan prescreening WA (N5) & Rincian lowongan (P17). */
import { test, expect, prisma, tabDari } from '../bantu/uji';
import { TEMPLATE, buatKandidat, buatLowongan, bukaLamaran, lolosCv, tindakanBaris, waDibuka } from './bantu';

// Sejak keputusan 9g (30 Oktober 2026) "Catat keputusan" WA dibuang: kandidat
// mode WA diputuskan langsung — "Pindahkan ke Psikotes" (penegasan berdaftar
// nama) atau "Tidak lolos" (jendela kabar).

test('3a. Dua HRD: Pindahkan ke Psikotes vs Tidak lolos — peringatan; bersamaan → tepat satu, tanpa penolakan ganda', async ({ admin, hrd1, hrd2 }) => {
  const F = await buatLowongan(admin, { nama: 'Dua HRD', tes: ['PAPI'], template: true });
  const k = await buatKandidat(admin, F.id, 'Dua HRD');
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('Dua HRD'));

  await bukaLamaran(hrd1.page, 'LOLOS_CV', F.id);
  await tindakanBaris(hrd1.page, k.nama, /^Pindahkan ke/);
  const ya1 = hrd1.page.getByRole('button', { name: 'Ya, pindahkan' });
  await expect(ya1).toBeEnabled();

  await bukaLamaran(hrd2.page, 'LOLOS_CV', F.id);
  await tindakanBaris(hrd2.page, k.nama, 'Tidak lolos');
  const tl = hrd2.page.getByRole('dialog', { name: 'Tidak lolos' });
  const peringatan = tl.getByText(/Sedang dibuka HRD lain/);
  await expect(peringatan, 'hrd2 melihat peringatan dua HRD').toBeVisible();
  console.log('[3a] peringatan hrd2:', ((await peringatan.locator('..').textContent()) ?? '').replace(/\s+/g, ' '));

  await tl.getByLabel(/Alasan tidak lolos/).selectOption('TEKNIS_BELUM_SESUAI');
  await tl.getByRole('group', { name: 'Kabari kandidat lewat' }).getByRole('button', { name: 'Email', exact: true }).click();
  await tl.getByRole('button', { name: /^Tidak lolos & kirim 1 email/ }).click();
  const konfirm = hrd2.page.getByRole('button', { name: 'Ya, tandai & kirim' });
  await expect(konfirm).toBeVisible();

  const r1 = hrd1.page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${k.id}`) && x.request().method() === 'POST');
  const r2 = hrd2.page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${k.id}`) && x.request().method() === 'POST');
  await Promise.all([ya1.click(), konfirm.click()]);
  const [s1, s2] = [(await r1).status(), (await r2).status()];
  console.log(`[3a] status hrd1 (Pindahkan) ${s1}, hrd2 (Tidak lolos) ${s2}`);
  expect([s1, s2].sort(), 'satu 200, satu 409').toEqual([200, 409]);

  const tolakMenang = s2 === 200;
  const baris = await prisma.screeningSubmission.findMany({
    where: { applicationId: k.id, jenis: 'PRESCREENING_WA' },
    select: { hasilTinjauan: true, sowDicatat: true, catatanTinjauan: true },
  });
  expect(baris.length, 'satu baris WA').toBe(1);
  expect(baris[0].hasilTinjauan).toBe(tolakMenang ? null : 'LANJUT');
  expect(baris[0].sowDicatat, 'sikap SoW tidak dicatat (9g)').toBeNull();
  expect((await tabDari(k.id)).tab).toBe(tolakMenang ? 'TIDAK_LOLOS' : 'PSIKOTES');
  const surat = await prisma.mailDelivery.count({ where: { tujuan: k.email } });
  expect(surat, 'surat penolakan hanya kalau Tidak lolos yang tercatat').toBe(tolakMenang ? 1 : 0);
});

test('3c. Prescreening WA → Tidak lolos lewat menu ⋯: tanpa catatan prescreening, Tidak dikabari = tanpa surat', async ({ admin }) => {
  const F = await buatLowongan(admin, { nama: 'Tidak Lolos Layar', tes: ['PAPI'], template: true });
  const k = await buatKandidat(admin, F.id, 'Tidak Lolos Layar');
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('Tidak Lolos Layar'));

  await bukaLamaran(admin.page, 'LOLOS_CV', F.id);
  const baris = admin.page.getByRole('row').filter({ hasText: k.nama });
  await expect(baris.getByRole('button', { name: 'Catat keputusan' }), 'Catat keputusan dibuang (9g)').toHaveCount(0);
  await tindakanBaris(admin.page, k.nama, 'Tidak lolos');
  const tl = admin.page.getByRole('dialog', { name: 'Tidak lolos' });
  await expect(tl).toBeVisible();
  await tl.getByLabel(/Alasan tidak lolos/).selectOption('TEKNIS_BELUM_SESUAI');
  await tl.getByRole('group', { name: 'Kabari kandidat lewat' }).getByRole('button', { name: 'Tidak dikabari', exact: true }).click();
  const r = admin.page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${k.id}`) && x.request().method() === 'POST');
  await tl.getByRole('button', { name: /^Tandai 1 tidak lolos/ }).click();
  expect((await r).status()).toBe(200);
  await expect(tl).toHaveCount(0);

  const pre = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: k.id, jenis: 'PRESCREENING_WA' },
    select: { hasilTinjauan: true, catatanTinjauan: true, sowDicatat: true },
  });
  expect(pre, 'jalur ABAIKAN — baris WA tidak disentuh').toEqual({ hasilTinjauan: null, catatanTinjauan: null, sowDicatat: null });
  expect(await prisma.mailDelivery.count({ where: { tujuan: k.email } }), 'Tidak dikabari = tanpa surat').toBe(0);
  expect((await tabDari(k.id)).tab).toBe('TIDAK_LOLOS');
});

test('3b. Dua HRD menyimpan Rincian lowongan bersamaan → satu tersimpan, satu "sudah diubah orang lain"', async ({ admin, hrd1, hrd2 }) => {
  const F = await buatLowongan(admin, { nama: 'Dua HRD Rincian', tes: ['PAPI'] });
  for (const h of [hrd1, hrd2]) await h.page.goto(`/hrd/pengaturan-lowongan/${F.id}`);
  await hrd1.page.locator('#r-kuota').fill('3');
  await hrd2.page.locator('#r-kuota').fill('5');
  const r1 = hrd1.page.waitForResponse((x) => x.url().includes(`/api/hrd/lowongan/${F.id}`) && x.request().method() === 'POST');
  const r2 = hrd2.page.waitForResponse((x) => x.url().includes(`/api/hrd/lowongan/${F.id}`) && x.request().method() === 'POST');
  await Promise.all([
    hrd1.page.getByRole('button', { name: 'Simpan perubahan' }).click(),
    hrd2.page.getByRole('button', { name: 'Simpan perubahan' }).click(),
  ]);
  const [s1, s2] = [(await r1).status(), (await r2).status()];
  console.log(`[3b] status hrd1 ${s1}, hrd2 ${s2}`);
  expect([s1, s2].sort()).toEqual([200, 409]);
  const kalah = s1 === 409 ? hrd1.page : hrd2.page;
  await expect(kalah.getByText(/sudah diubah orang lain/)).toBeVisible();
  const p = await prisma.position.findUniqueOrThrow({ where: { id: F.id }, select: { kuota: true } });
  expect(p.kuota, 'yang tersimpan milik pemenang').toBe(s1 === 200 ? 3 : 5);
});
