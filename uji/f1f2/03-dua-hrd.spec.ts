/** F2 temuan 6 — dua HRD: Catat keputusan WA (N5) & Rincian lowongan (P17). */
import { test, expect, prisma, tabDari } from '../bantu/uji';
import { TEMPLATE, buatKandidat, buatLowongan, bukaLamaran, lolosCv, tindakanBaris, waDibuka } from './bantu';

test('3a. Dua HRD membuka Catat keputusan — peringatan; simpan bersamaan → tepat satu, tanpa penolakan ganda', async ({ admin, hrd1, hrd2 }) => {
  const F = await buatLowongan(admin, { nama: 'Dua HRD', tes: ['PAPI'], template: true });
  const k = await buatKandidat(admin, F.id, 'Dua HRD');
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('Dua HRD'));

  await bukaLamaran(hrd1.page, 'LOLOS_CV', F.id);
  await tindakanBaris(hrd1.page, k.nama, 'Catat keputusan');
  const d1 = hrd1.page.getByRole('dialog', { name: 'Catat keputusan prescreening' });
  await expect(d1.getByRole('button', { name: /^Lanjut ke/ })).toBeEnabled();

  await bukaLamaran(hrd2.page, 'LOLOS_CV', F.id);
  await tindakanBaris(hrd2.page, k.nama, 'Catat keputusan');
  const d2 = hrd2.page.getByRole('dialog', { name: 'Catat keputusan prescreening' });
  const peringatan = d2.getByText(/Sedang dibuka HRD lain/);
  await expect(peringatan, 'hrd2 melihat peringatan dua HRD').toBeVisible();
  console.log('[3a] peringatan hrd2:', ((await peringatan.locator('..').textContent()) ?? '').replace(/\s+/g, ' '));

  // hrd2 menyiapkan "Tidak lolos" lewat email LEWAT LAYAR, sampai tombol
  // penegasan terakhir (T1 diperbaiki: jendela Tidak lolos di atas pop-up asal).
  await d2.getByLabel(/Catatan HRD/).fill('UJI-OTOMATIS — dua HRD, tidak lolos');
  await d2.getByRole('button', { name: 'Tidak lolos', exact: true }).click();
  const tl = hrd2.page.getByRole('dialog', { name: 'Tidak lolos' });
  await tl.getByRole('group', { name: 'Kabari kandidat lewat' }).getByRole('button', { name: 'Email', exact: true }).click();
  await tl.getByRole('button', { name: /^Tidak lolos & kirim 1 email/ }).click();
  const konfirm = hrd2.page.getByRole('button', { name: 'Ya, tandai & kirim' });
  await expect(konfirm).toBeVisible();

  // Bersamaan: hrd1 "Lanjut", hrd2 "Ya, tandai & kirim" — keduanya klik di layar.
  const r1 = hrd1.page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${k.id}`) && x.request().method() === 'POST');
  const r2 = hrd2.page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${k.id}`) && x.request().method() === 'POST');
  await Promise.all([d1.getByRole('button', { name: /^Lanjut ke/ }).click(), konfirm.click()]);
  const [j1, j2] = [await r1, await r2];
  const [s1, s2] = [j1.status(), j2.status()];
  console.log('[3a] jawaban hrd2:', (await j2.text()).slice(0, 200));
  console.log(`[3a] status hrd1 (Lanjut) ${s1}, hrd2 (Tidak lolos) ${s2}`);
  expect([s1, s2].sort(), 'satu 200, satu 409').toEqual([200, 409]);

  const baris = await prisma.screeningSubmission.findMany({
    where: { applicationId: k.id, jenis: 'PRESCREENING_WA' },
    select: { hasilTinjauan: true },
  });
  expect(baris.length, 'satu baris keputusan').toBe(1);
  const tolakMenang = s2 === 200;
  expect(baris[0].hasilTinjauan).toBe(tolakMenang ? 'TIDAK_LOLOS' : 'LANJUT');
  const surat = await prisma.mailDelivery.count({ where: { tujuan: k.email } });
  expect(surat, 'surat penolakan hanya kalau Tidak lolos yang tercatat').toBe(tolakMenang ? 1 : 0);
});

test('3c. Catat keputusan WA → Tidak lolos lewat layar: jendela di atas, Esc menutup yang atas saja, tombol bisa ditekan', async ({ admin }) => {
  const F = await buatLowongan(admin, { nama: 'Tidak Lolos Layar', tes: ['PAPI'], template: true });
  const k = await buatKandidat(admin, F.id, 'Tidak Lolos Layar');
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('Tidak Lolos Layar'));

  await bukaLamaran(admin.page, 'LOLOS_CV', F.id);
  await tindakanBaris(admin.page, k.nama, 'Catat keputusan');
  const asal = admin.page.getByRole('dialog', { name: 'Catat keputusan prescreening' });
  await asal.getByLabel(/Catatan HRD/).fill('UJI-OTOMATIS — tidak sesuai kebutuhan');
  await asal.getByRole('button', { name: 'Tidak lolos', exact: true }).click();
  const tl = admin.page.getByRole('dialog', { name: 'Tidak lolos' });
  await expect(tl).toBeVisible();

  // Jendela Tidak lolos tergambar SESUDAH pop-up asal (= di atasnya), dan Esc
  // hanya menutup jendela paling atas.
  const urutan = await admin.page.evaluate(() =>
    [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].map((d) => d.getAttribute('aria-label')),
  );
  console.log('[3c] urutan dialog di DOM:', urutan);
  expect(urutan.indexOf('Tidak lolos')).toBeGreaterThan(urutan.indexOf('Catat keputusan prescreening'));
  await admin.page.keyboard.press('Escape');
  await expect(tl, 'Esc menutup jendela Tidak lolos').toHaveCount(0);
  await expect(asal, 'pop-up asal tetap terbuka').toBeVisible();

  // Buka lagi, lalu tekan tombolnya sungguhan (Tidak dikabari — tanpa surat).
  await asal.getByRole('button', { name: 'Tidak lolos', exact: true }).click();
  await tl.getByRole('group', { name: 'Kabari kandidat lewat' }).getByRole('button', { name: 'Tidak dikabari', exact: true }).click();
  const r = admin.page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${k.id}`) && x.request().method() === 'POST');
  await tl.getByRole('button', { name: /^Tandai 1 tidak lolos/ }).click();
  expect((await r).status()).toBe(200);
  await expect(tl).toHaveCount(0);
  await expect(asal, 'pop-up asal ikut tertutup sesudah tercatat').toHaveCount(0);

  const baris = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: k.id, jenis: 'PRESCREENING_WA' },
    select: { hasilTinjauan: true, catatanTinjauan: true },
  });
  expect(baris.hasilTinjauan).toBe('TIDAK_LOLOS');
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
