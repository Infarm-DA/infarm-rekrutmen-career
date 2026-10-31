/** F2 K4 (template interview menolak nama asli tes) & K5 (CSV norma hanya admin). */
import { test, expect, prisma } from '../bantu/uji';
import { AWALAN } from './bantu';

test('7. K4 — template undangan interview berisi "Kraepelin" ditolak', async ({ admin }) => {
  const sebelum = await prisma.templateWa.count();
  const page = admin.page;
  await page.goto('/hrd/template-pesan?tab=interview');
  // Sejak 27 Oktober 2026 sisi WhatsApp berversi (PenyuntingTemplate) dan sisi Email
  // yang tampil lebih dulu — pindah lewat saklar Saluran, lalu "+ Tambah versi".
  await page.getByRole('group', { name: 'Saluran' }).locator('visible=true').getByRole('button', { name: 'WhatsApp' }).click();
  await page.getByRole('button', { name: '+ Tambah versi' }).locator('visible=true').click();
  await page.getByLabel(/Judul versi/).locator('visible=true').fill(`${AWALAN} K4`);
  const kotak = page.getByRole('textbox', { name: 'Isi template' }).locator('visible=true');
  await kotak.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.type('Halo {{nama}}, interview {{tanggal}} pukul {{jam}}. Siapkan diri untuk tes Kraepelin. {{link_formulir}}');
  const masalah = page.getByText(/Nama asli tes tidak boleh disebut/).locator('visible=true');
  await expect(masalah, 'masalah tampil di layar').toBeVisible();
  console.log('[7] layar:', ((await masalah.textContent()) ?? '').replace(/s+/g, ' '));
  await expect(page.getByRole('button', { name: /^Simpan versi/ }).locator('visible=true')).toBeDisabled();

  const r = await admin.api.post('/api/hrd/template-wa', {
    data: { jenis: 'UNDANGAN_INTERVIEW', judul: `${AWALAN} K4`, isi: 'Halo {{nama}}, {{tanggal}} {{jam}} — tes Kraepelin. {{link_formulir}}' },
  });
  console.log('[7] API:', r.status(), (await r.text()).slice(0, 200));
  expect([400, 409]).toContain(r.status());
  expect(await prisma.templateWa.count(), 'tidak ada template tersimpan').toBe(sebelum);
});

test('8. K5 — unduh CSV norma: hrd1 ditolak (layar & route), admin bisa', async ({ admin, hrd1 }) => {
  const papi = await prisma.testDefinition.findUniqueOrThrow({ where: { code: 'PAPI' }, select: { id: true } });
  const norma = await prisma.normTable.findFirstOrThrow({ where: { testDefinitionId: papi.id, isActive: true }, select: { id: true } });

  await hrd1.page.goto('/hrd/psikotes/norma/papi?tab=riwayat');
  await expect(hrd1.page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(hrd1.page.getByRole('link', { name: 'Unduh CSV' }), 'hrd1 tidak melihat tautan unduh').toHaveCount(0);
  await expect(hrd1.page.getByRole('columnheader', { name: 'Unduh' })).toHaveCount(0);
  const r1 = await hrd1.api.get(`/api/hrd/psikotes/norma/${norma.id}/csv`);
  console.log('[8] hrd1 GET csv:', r1.status());
  expect(r1.status()).toBe(403);

  // Kolom Unduh ada di tab Riwayat versi.
  await admin.page.goto('/hrd/psikotes/norma/papi?tab=riwayat');
  await expect(admin.page.getByRole('link', { name: 'Unduh CSV' }).first()).toBeVisible();
  const r2 = await admin.api.get(`/api/hrd/psikotes/norma/${norma.id}/csv`);
  console.log('[8] admin GET csv:', r2.status(), r2.headers()['content-type']);
  expect(r2.status()).toBe(200);
  expect((await r2.text()).length).toBeGreaterThan(50);
});

test('11. T3 — keterangan lencana STAGING mengikuti mode surat yang menyala', async ({ admin }) => {
  await admin.page.goto('/hrd');
  const lencana = admin.page.getByText('Staging', { exact: true });
  await expect(lencana).toBeVisible();
  const judul = (await lencana.getAttribute('title')) ?? '';
  console.log('[11] keterangan lencana:', judul);
  const harap = process.env.MAIL_UJI_KIRIM_LANGSUNG === 'true' ? /dikirim langsung dari/ : /ditahan|dialihkan ke/;
  expect(judul).toMatch(harap);
  expect(judul).not.toMatch(/dialihkan ke satu alamat uji/);
});
