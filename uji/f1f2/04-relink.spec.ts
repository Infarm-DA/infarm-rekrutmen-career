/** F1 temuan 2 / N1 — RELINK di halaman sesi memasang lencana "link baru belum dikirim". */
import { test, expect, prisma, sesiDari, tautanTerakhir, tokenDari, tabDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, bukaLamaran, lolosCv, tindakanBaris } from './bantu';

test('4. RELINK — kirim link (email), Buat link baru, tutup tanpa kirim → lencana; link lama mati', async ({ admin, anon }) => {
  const G = await buatLowongan(admin, { nama: 'Relink', tes: ['PAPI'] });
  const k = await buatKandidat(admin, G.id, 'Relink');
  await lolosCv(admin, k);
  expect((await tabDari(k.id)).tab, 'tanpa prescreening → Psikotes').toBe('PSIKOTES');

  // Kirim link psikotes lewat email dari layar.
  await bukaLamaran(admin.page, 'PSIKOTES', G.id);
  await tindakanBaris(admin.page, k.nama, 'Kirim link psikotes');
  const kirimDlg = admin.page.getByRole('dialog', { name: 'Kirim link psikotes' });
  await kirimDlg.getByRole('group', { name: 'Saluran' }).getByRole('button', { name: 'Email', exact: true }).click();
  await kirimDlg.getByRole('button', { name: /^Kirim (1 email|email ke 1 kandidat)/ }).click();
  const r = admin.page.waitForResponse((x) => x.url().includes('/api/hrd/kiriman') && x.request().method() === 'POST' && (x.request().postData() ?? '').includes('"KIRIM"'));
  await admin.page.getByRole('dialog').last().getByRole('button', { name: /^(Ya, kirim sekarang|Kirim( \d+)? email|Kirim email ke \d+ kandidat)$/ }).click();
  expect((await r).status()).toBe(200);
  const linkLama = tautanTerakhir(k.email, '/t/');
  const sesiId = await sesiDari(k.id);

  // Halaman sesi: Buat link baru → jendela kirim terbuka → tutup tanpa mengirim.
  await admin.page.goto(`/hrd/sessions/${sesiId}`);
  await admin.page.getByRole('button', { name: 'Buat link baru', exact: true }).click();
  const relink = admin.page.waitForResponse((x) => x.url().includes(`/api/hrd/sessions/${sesiId}`) && x.request().method() === 'POST');
  await admin.page.getByRole('button', { name: 'Ya, buat link baru' }).click();
  expect((await relink).status()).toBe(200);
  const baru = admin.page.getByRole('dialog', { name: 'Kirim link psikotes baru' });
  await expect(baru, 'jendela kirim langsung terbuka').toBeVisible();
  await baru.getByRole('button', { name: 'Tutup' }).first().click();
  await expect(admin.page.getByText(/belum dikirim, dan link lamanya sudah mati/)).toBeVisible();

  const s = await prisma.testSession.findUniqueOrThrow({ where: { id: sesiId }, select: { linkBaruSejak: true } });
  expect(s.linkBaruSejak, 'link_baru_sejak terisi').not.toBeNull();
  expect((await tabDari(k.id)).keadaan).toBe('LINK_BARU_BELUM_DIKIRIM');
  await bukaLamaran(admin.page, 'PSIKOTES', G.id);
  await expect(admin.page.getByRole('row').filter({ hasText: k.nama }).getByText('Link baru belum dikirim')).toBeVisible();

  const lama = await anon.post(`/api/candidate/${tokenDari(linkLama)}/attempt/x/start`);
  expect([401, 403, 404], 'link lama mati').toContain(lama.status());
});
