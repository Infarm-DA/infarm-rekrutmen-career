/** F1 temuan 1 / N3 — Gabungkan lowongan. */
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, ditolak, buatLinkTes, kerjakanTes, sesiDari } from '../bantu/uji';
import { TEMPLATE, buatKandidat, buatLowongan, kode, lolosCv, suntingLowongan, tambahUser, waDibuka } from './bantu';

/**
 * Sejak 24 Oktober 2026 (K-L) Gabungkan ada di kepala halaman Rincian lowongan
 * ("Gabungkan…"), bukan di kartu daftar lowongan. Isi panelnya tidak berubah.
 */
async function panelGabung(page: Page, asalId: string, keId: string) {
  await page.goto(`/hrd/pengaturan-lowongan/${asalId}`);
  const kartu = page.locator('main');
  await kartu.getByRole('button', { name: 'Gabungkan…', exact: true }).click();
  const pratinjau = page.waitForResponse((r) => r.url().includes('/api/hrd/lowongan/') && r.request().method() === 'POST');
  await kartu.getByLabel('Gabungkan ke lowongan').selectOption(keId);
  await pratinjau;
  return kartu;
}

test('1a. Gabungkan lowongan — user peminta, template, prescreening, lamaran ikut pindah', async ({ admin }) => {
  const A = await buatLowongan(admin, { nama: 'Gabung Asal', tes: ['PAPI'], template: true });
  const B = await buatLowongan(admin, { nama: 'Gabung Tujuan', tes: ['PAPI'], template: true });
  const kd = kode();
  const uA = await tambahUser(admin, A.id, 'Gabung Asal', `uji-otomatis.user.a${kd}@contoh.test`);
  await tambahUser(admin, B.id, 'Gabung Tujuan', `uji-otomatis.user.b${kd}@contoh.test`);
  const k = await buatKandidat(admin, A.id, 'Gabung');
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('Gabung Asal'));
  const templateB = await prisma.templateKiriman.findFirstOrThrow({
    where: { positionId: B.id, jenis: 'PRESCREENING_WA' },
    select: { id: true },
  });

  const kartu = await panelGabung(admin.page, A.id, B.id);
  const teks = kartu.getByText(/Ikut pindah ke/);
  await expect(teks).toBeVisible();
  const ringkas = (await teks.textContent()) ?? '';
  console.log('[1a] pratinjau:', ringkas.replace(/\s+/g, ' '));
  expect(ringkas).toMatch(/1 lamaran/);
  expect(ringkas).toMatch(/1 catatan prescreening/);
  expect(ringkas).toMatch(/1 user peminta/);
  await expect(kartu.getByText(/1 template lowongan asal dibuang/)).toBeVisible();

  const gabung = admin.page.waitForResponse(
    (r) => r.url().includes(`/api/hrd/lowongan/${A.id}`) && r.request().method() === 'POST',
  );
  await kartu.getByRole('button', { name: 'Gabungkan', exact: true }).last().click();
  expect((await gabung).status()).toBe(200);
  // Sesudah berhasil, layar pindah ke Rincian lowongan TUJUAN (K-L, 24 Oktober 2026).
  await admin.page.waitForURL((u) => u.pathname === `/hrd/pengaturan-lowongan/${B.id}`);

  expect(await prisma.position.count({ where: { id: A.id } }), 'lowongan asal hilang').toBe(0);
  const user = await prisma.positionUser.findUniqueOrThrow({ where: { id: uA.id }, select: { positionId: true } });
  expect(user.positionId, 'user peminta asal pindah ke tujuan').toBe(B.id);
  const tpl = await prisma.templateKiriman.findMany({ where: { positionId: B.id, jenis: 'PRESCREENING_WA' }, select: { id: true } });
  expect(tpl.map((t) => t.id), 'template tujuan yang dipakai').toEqual([templateB.id]);
  const pre = await prisma.screeningSubmission.findMany({
    where: { applicationId: k.id, jenis: 'PRESCREENING_WA' },
    select: { positionId: true },
  });
  expect(pre.map((p) => p.positionId), 'baris prescreening pindah').toEqual([B.id]);
  expect((await prisma.application.findUniqueOrThrow({ where: { id: k.id } })).positionId).toBe(B.id);
});

test('1b. Gabung DITOLAK — user sama punya tautan hasil kandidat yang sama di kedua lowongan', async ({ admin, anon }) => {
  const C = await buatLowongan(admin, { nama: 'Gabung Bentrok C', tes: ['PAPI'] });
  const D = await buatLowongan(admin, { nama: 'Gabung Bentrok D', tes: ['PAPI'] });
  const email = `uji-otomatis.user.sama${kode()}@contoh.test`;
  const uC = await tambahUser(admin, C.id, 'Bentrok C', email);
  const uD = await tambahUser(admin, D.id, 'Bentrok D', email);
  const k = await buatKandidat(admin, C.id, 'Bentrok');
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  const sesiId = await sesiDari(k.id);
  await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [uC.id] });
  await suntingLowongan(admin, k.id, D.id);
  await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [uD.id] });
  expect(await prisma.resultLink.count({ where: { testSessionId: sesiId } }), 'dua tautan hasil').toBe(2);

  const kartu = await panelGabung(admin.page, C.id, D.id);
  const halangan = kartu.locator('p.text-rose-700');
  await expect(halangan).toBeVisible();
  const pesan = (await halangan.textContent()) ?? '';
  console.log('[1b] halangan:', pesan.replace(/\s+/g, ' '));
  expect(pesan).toContain(k.nama);
  expect(pesan).toMatch(/UJI-OTOMATIS — User Bentrok|uji-otomatis\.user\.sama/);
  await expect(kartu.getByRole('button', { name: 'Gabungkan', exact: true }).last()).toBeDisabled();
  await ditolak(admin.api, `/api/hrd/lowongan/${C.id}`, { action: 'GABUNG', keId: D.id }, [409]);
  expect(await prisma.position.count({ where: { id: C.id } }), 'lowongan asal tetap ada').toBe(1);
});
