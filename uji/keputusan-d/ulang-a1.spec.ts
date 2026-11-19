/**
 * Uji ulang 19 November 2026 — A1: tanda "salinan /u diperbarui" sesudah hitung ulang
 * norma dengan "perbarui juga yang terkirim". Dijalankan SESUDAH `uji:alur` skenario 7
 * (norma 04) di hari yang sama, atas hasil yang dibuat skenario itu — tidak membuat
 * norma atau hitung ulang baru.
 *
 *   UJI_A1_EMAIL=user.norma.<…>@contoh.test npx playwright test -c uji/keputusan-d/playwright.config.ts ulang-a1
 */
import { test, expect, prisma, tautanTerakhir } from '../bantu/uji';

test('A1: /u dan halaman hasil HRD menandai salinan yang diperbarui hitung ulang', async ({ admin, anon }) => {
  const email = process.env.UJI_A1_EMAIL ?? '';
  expect(email, 'UJI_A1_EMAIL = user peminta dari skenario norma').toMatch(/^user\.norma\.\d+@contoh\.test$/);
  const tautanU = tautanTerakhir(email, '/u/');
  const tgl = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date());

  // Salinan beku yang benar-benar diganti hitung ulang.
  const user = await prisma.positionUser.findFirstOrThrow({ where: { email }, select: { id: true } });
  const beku = await prisma.hasilTerkirim.findFirstOrThrow({
    where: { resultLink: { positionUserId: user.id }, sumber: 'HITUNG_ULANG' },
    select: { testResultId: true, diperbaruiPada: true },
  });
  console.log('[A1] salinan', beku);
  expect(beku.diperbaruiPada).not.toBeNull();

  const html = (await (await anon.get(new URL(tautanU).pathname)).text()).replace(/<!-- -->/g, '');
  expect(html, 'A1 /u').toContain(`Diperbarui tim rekrutmen pada ${tgl}.`);

  await admin.page.goto(`/hrd/results/${beku.testResultId}`);
  const baris = admin.page.getByText(/Salinan untuk user diperbarui \d{2}\/\d{2}\/\d{4} oleh /);
  await expect(baris, 'A1 halaman hasil HRD').toBeVisible({ timeout: 30_000 });
  console.log('[A1] HRD:', await baris.innerText());
  await expect(baris).toContainText(tgl);
});
