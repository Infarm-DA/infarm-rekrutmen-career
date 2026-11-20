/**
 * "Ubah tes" per kandidat, link tetap sama (keputusan HRD 12 November 2026) —
 * ke dev:staging :3200, surat DITAHAN.
 *
 *   npx playwright test -c uji/ubah-tes/playwright.config.ts
 *   UJI_AWALAN="UJI-UT —" UJI_EMAIL="uji-ut." npx tsx uji/f1f2/bersihkan.ts          (lihat)
 *   UJI_AWALAN="UJI-UT —" UJI_EMAIL="uji-ut." npx tsx uji/f1f2/bersihkan.ts --hapus  (hapus)
 *
 * Tangkapan layar: uji/hasil/ubah-tes/.
 */
import { mkdirSync } from 'node:fs';
import { test, expect, prisma, kirim, ditolak, aksiSesi, isiProfil, tautanTerakhir, tokenDari, type Hrd } from '../bantu/uji';
import { buatLowongan, buatKandidat, lolosCv, bukaLamaran, tindakanBaris, kode } from '../f1f2/bantu';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { diLari } from '../bantu/keluaran';

// Folder lari ini (uji/bantu/keluaran.ts) — dulu selalu uji/hasil/ubah-tes, ditimpa tiap lari.
const DIR = diLari('tangkap', 'uji/hasil/ubah-tes');
const ALASAN = 'uji otomatis ubah tes per kandidat';
const surel = () => `uji-ut.${kode()}@contoh.test`;

async function kodeTes(sesiId: string) {
  const a = await prisma.testAttempt.findMany({
    where: { testSessionId: sesiId },
    orderBy: { sequence: 'asc' },
    select: { testDefinition: { select: { code: true } } },
  });
  return a.map((x) => x.testDefinition.code);
}
async function sesiLamaran(id: string) {
  const l = await prisma.application.findUniqueOrThrow({ where: { id }, select: { testSessionId: true } });
  return prisma.testSession.findUniqueOrThrow({
    where: { id: l.testSessionId! },
    select: { id: true, tokenId: true, tokenHash: true, tesKhususPada: true, linkBaruSejak: true },
  });
}
async function kirimEmail(hrd: Hrd, lamaranId: string, tesKhusus?: string[]) {
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
  await kirim(hrd.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PSIKOTES',
    lamaranId,
    saluran: 'EMAIL',
    perihal: n.perihal,
    isi: n.isi,
    ...(tesKhusus ? { tesKhusus } : {}),
  });
}

test.describe.configure({ mode: 'serial' });

test('Ubah tes: saat kirim (khusus kandidat), sesudah terbit (link tetap), hak & batas', async ({ admin, hrd1, anon }) => {
  mkdirSync(DIR, { recursive: true });
  const L = await buatLowongan(admin, { nama: 'Ubah tes', tes: ['PAPI', 'DISC'] });
  const A = await buatKandidat(admin, L.id, 'Kandidat A', surel());
  const B = await buatKandidat(admin, L.id, 'Kandidat B', surel());
  const C = await buatKandidat(admin, L.id, 'Kandidat C', surel());
  for (const k of [A, B, C]) await lolosCv(admin, k);

  // ---- A. Saat kirim: tes A disusun khusus, B mengikuti paket lowongan ----
  await kirimEmail(hrd1, A.id, ['BELBIN', 'PAPI']);
  await kirimEmail(hrd1, B.id);
  const sA = await sesiLamaran(A.id);
  const sB = await sesiLamaran(B.id);
  expect(await kodeTes(sA.id), 'A: urutan paket dulu, tambahan di ekor').toEqual(['PAPI', 'BELBIN']);
  expect(sA.tesKhususPada, 'A ditandai khusus').not.toBeNull();
  expect(await kodeTes(sB.id), 'B: paket lowongan').toEqual(['PAPI', 'DISC']);
  expect(sB.tesKhususPada, 'B tidak ditandai').toBeNull();
  const paket = await prisma.positionTest.findMany({ where: { positionId: L.id }, orderBy: { sequence: 'asc' }, select: { testCode: true } });
  expect(paket.map((p) => p.testCode), 'paket lowongan tidak berubah').toEqual(['PAPI', 'DISC']);
  await ditolak(hrd1.api, '/api/hrd/kiriman', {
    action: 'KIRIM', jenis: 'PSIKOTES', lamaranId: C.id, saluran: 'EMAIL',
    ...naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' }), tesKhusus: ['CFIT_CONTOH'],
  }, [400]);

  // ---- B. Sesudah terbit: admin mengubah tes B, LINK TETAP ----
  await ditolak(hrd1.api, `/api/hrd/sessions/${sB.id}`, { action: 'SESUAIKAN_TES', kode: ['DISC'], alasan: ALASAN }, [403]);
  await ditolak(admin.api, `/api/hrd/sessions/${sB.id}`, { action: 'SESUAIKAN_TES', kode: ['DISC'], alasan: 'x' }, [409]);
  const ubah = await aksiSesi(admin.api, sB.id, { action: 'SESUAIKAN_TES', kode: ['DISC', 'CFIT'], alasan: ALASAN });
  expect(ubah).toMatchObject({ khusus: true, sudahCocok: false });
  const sB2 = await sesiLamaran(B.id);
  expect(await kodeTes(sB.id), 'B: susunan khusus').toEqual(['DISC', 'CFIT']);
  expect([sB2.tokenId, sB2.tokenHash], 'link tetap sama').toEqual([sB.tokenId, sB.tokenHash]);
  expect(sB2.linkBaruSejak, 'tidak ada lencana link baru').toBeNull();
  expect(sB2.tesKhususPada).not.toBeNull();

  // Disamakan lagi dengan paket lowongan → penanda dilepas.
  await aksiSesi(admin.api, sB.id, { action: 'SESUAIKAN_TES', kode: null, alasan: ALASAN });
  expect(await kodeTes(sB.id)).toEqual(['PAPI', 'DISC']);
  expect((await sesiLamaran(B.id)).tesKhususPada).toBeNull();

  // ---- C. Kandidat memegang halaman lama: tes yang dibuang → pesan jelas ----
  const linkA = tautanTerakhir(A.email, '/t/');
  await isiProfil(anon, linkA, A.nama, A.email);
  const belbinA = await prisma.testAttempt.findFirstOrThrow({
    where: { testSessionId: sA.id, testDefinition: { code: 'BELBIN' } },
    select: { id: true },
  });
  await aksiSesi(admin.api, sA.id, { action: 'SESUAIKAN_TES', kode: ['PAPI'], alasan: ALASAN });
  const basi = await anon.post(`/api/candidate/${tokenDari(linkA)}/attempt/${belbinA.id}/start`, { data: {} });
  expect(basi.status()).toBe(404);
  expect((await basi.json()).message).toBe('Daftar tes Anda sudah diperbarui. Muat ulang halaman ini.');
  const hal = await anon.get(`/t/${tokenDari(linkA)}/test/${belbinA.id}`, { maxRedirects: 0 });
  expect([307, 308], 'halaman tes yang dibuang mengarah ke daftar tes').toContain(hal.status());

  // ---- D. Aturan PER TES: tes yang sedang dikerjakan terkunci, tes lain boleh ditambah ----
  const papiA = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sA.id }, select: { id: true } });
  await kirim(anon, `/api/candidate/${tokenDari(linkA)}/attempt/${papiA.id}/start`, {});
  await ditolak(admin.api, `/api/hrd/sessions/${sA.id}`, { action: 'SESUAIKAN_TES', kode: ['DISC'], alasan: ALASAN }, [409]);
  await aksiSesi(admin.api, sA.id, { action: 'SESUAIKAN_TES', kode: ['PAPI', 'DISC'], alasan: ALASAN });
  expect(await kodeTes(sA.id), 'PAPI (sedang dikerjakan) tetap, DISC ditambah').toEqual(['PAPI', 'DISC']);

  // ---- E. Layar: jendela kirim (C) dan jendela Ubah tes (B) ----
  const page = hrd1.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await bukaLamaran(page, 'PSIKOTES', L.id);
  await tindakanBaris(page, C.nama, /Kirim link psikotes/);
  const dlg = page.getByRole('dialog', { name: /Kirim link psikotes/ });
  await expect(dlg.getByRole('button', { name: 'Ubah tes' })).toBeVisible();
  await dlg.getByRole('button', { name: 'Ubah tes' }).click();
  await dlg.getByRole('radio', { name: /Jadikan paket lowongan/ }).check();
  await expect(dlg.getByText(/Hanya admin yang bisa mengubah paket lowongan ini/)).toBeVisible();
  await expect(dlg.getByRole('button', { name: 'Simpan paket lowongan' })).toBeDisabled();
  await dlg.getByRole('radio', { name: /Hanya kandidat ini/ }).check();
  await dlg.getByRole('checkbox', { name: /DISC/ }).uncheck();
  await dlg.getByRole('checkbox', { name: /Belbin/ }).check();
  await dlg.screenshot({ path: `${DIR}/01-jendela-kirim-ubah-tes.png` });
  await dlg.getByRole('button', { name: 'Pakai untuk kandidat ini' }).click();
  await expect(dlg.getByText(/tes diubah:/)).toBeVisible();
  await dlg.screenshot({ path: `${DIR}/02-jendela-kirim-tes-diubah.png` });
  await dlg.getByRole('button', { name: /^Kirim (1 email|email ke 1 kandidat)/ }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: /^(Ya, kirim sekarang|Kirim( \d+)? email|Kirim email ke \d+ kandidat)$/ }).click();
  await expect.poll(async () => (await prisma.application.findUniqueOrThrow({ where: { id: C.id }, select: { testSessionId: true } })).testSessionId, { timeout: 60_000 }).not.toBeNull();
  expect(await kodeTes((await sesiLamaran(C.id)).id), 'C: dari layar, susunan khusus').toEqual(['PAPI', 'BELBIN']);

  await admin.page.setViewportSize({ width: 1440, height: 900 });
  await bukaLamaran(admin.page, 'PSIKOTES', L.id);
  await tindakanBaris(admin.page, B.nama, 'Ubah tes');
  const jendela = admin.page.getByRole('dialog', { name: /Ubah tes/ });
  await expect(jendela.getByText('Tes psikotes kandidat ini')).toBeVisible();
  await jendela.getByRole('checkbox', { name: /CFIT/ }).check();
  await expect(jendela.getByText(/ditambahkan: Tes CFIT/)).toBeVisible();
  await jendela.screenshot({ path: `${DIR}/03-jendela-ubah-tes.png` });
});
