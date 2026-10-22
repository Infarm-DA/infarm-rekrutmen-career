/** F2 K3 — jejak menentukan mode prescreening (P2) & gerbang tetap tertutup (P6). */
import { test, expect, prisma, kirim, ditolak, tabDari, type Hrd } from '../bantu/uji';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { TEMPLATE, buatKandidat, buatLowongan, bukaLamaran, lolosCv, simpanRincian, tindakanBaris, waDibuka } from './bantu';

async function halanganSiapkan(admin: Hrd, jenis: string, id: string) {
  const r = await kirim<{ kandidat: { halangan: string | null }[] }>(admin.api, '/api/hrd/kiriman', {
    action: 'SIAPKAN',
    jenis,
    lamaranIds: [id],
  });
  return r.kandidat[0]?.halangan ?? null;
}

test('2. K3 — WA dibuka, mode → aplikasi: /s/ ditolak; prescreening dilepas: gerbang tertutup sampai Lanjut', async ({ admin }) => {
  const E = await buatLowongan(admin, { nama: 'K3', tes: ['PAPI'], form: true, template: true });
  const k = await buatKandidat(admin, E.id, 'K3');
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('K3'));

  // Mode diganti ke "Lewat aplikasi" lewat Rincian.
  await admin.page.goto(`/hrd/pengaturan-lowongan/${E.id}`);
  await admin.page
    .getByRole('group', { name: 'Cara mengirim prescreening' })
    .getByRole('button', { name: /Lewat aplikasi/ })
    .click();
  await simpanRincian(admin.page);
  expect((await prisma.position.findUniqueOrThrow({ where: { id: E.id } })).modePrescreening).toBe('APLIKASI');

  // Baris tetap mode WA: tidak menawarkan tautan aplikasi; API menolak /s/.
  await bukaLamaran(admin.page, 'LOLOS_CV', E.id);
  const baris = admin.page.getByRole('row').filter({ hasText: k.nama });
  await expect(baris.getByRole('button', { name: 'Catat keputusan' })).toBeVisible();
  await expect(baris.getByRole('button', { name: /^Kirim ulang$/ })).toHaveCount(0);
  const hS = await halanganSiapkan(admin, 'PRESCREENING', k.id);
  console.log('[2] SIAPKAN /s/ halangan:', hS);
  expect(hS ?? '').toMatch(/WhatsApp/);
  const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL' });
  const t = await ditolak(admin.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PRESCREENING',
    lamaranId: k.id,
    saluran: 'EMAIL',
    perihal: n.perihal,
    isi: n.isi,
  });
  expect(t.teks).toMatch(/WhatsApp/);
  expect(await prisma.screeningSubmission.count({ where: { applicationId: k.id, jenis: 'PRESCREENING' } }), 'tidak ada tautan /s/').toBe(0);

  // Prescreening dilepas (form dicabut dari pemetaan) → tetap Lolos CV, gerbang tertutup.
  await admin.page.goto(`/hrd/pengaturan-lowongan/${E.id}`);
  await admin.page.getByRole('button', { name: /UJI-OTOMATIS — Prescreening/, pressed: true }).first().click();
  await simpanRincian(admin.page);
  expect((await tabDari(k.id)).tab, 'jejak menahan di Lolos CV').toBe('LOLOS_CV');
  const h1 = await halanganSiapkan(admin, 'PSIKOTES', k.id);
  console.log('[2] SIAPKAN psikotes sebelum Lanjut:', h1);
  expect(h1 ?? '').toMatch(/belum dicatat/);

  // "Lanjut" dicatat lewat pop-up → gerbang terbuka.
  await bukaLamaran(admin.page, 'LOLOS_CV', E.id);
  await tindakanBaris(admin.page, k.nama, 'Catat keputusan');
  const dlg = admin.page.getByRole('dialog', { name: 'Catat keputusan prescreening' });
  await expect(dlg.getByRole('button', { name: /^Lanjut ke/ })).toBeEnabled();
  const r = admin.page.waitForResponse((x) => x.url().includes(`/api/hrd/lamaran/${k.id}`) && x.request().method() === 'POST');
  await dlg.getByRole('button', { name: /^Lanjut ke/ }).click();
  expect((await r).status()).toBe(200);
  expect((await tabDari(k.id)).tab).toBe('PSIKOTES');
  expect(await halanganSiapkan(admin, 'PSIKOTES', k.id), 'sesudah Lanjut, link psikotes boleh').toBeNull();
});
