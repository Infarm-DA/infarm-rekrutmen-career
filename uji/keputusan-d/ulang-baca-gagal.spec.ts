/**
 * Uji ulang 19/11 — BACA SAJA: lencana baris kandidat yang surat link-nya GAGAL (T003)
 * dan label surat penolakan di Surat belum terkirim (T005), atas baris yang sudah ada di
 * staging. Untuk menyusun daftar uji manual; tidak mengubah apa pun.
 */
import { test, prisma } from '../bantu/uji';

test('baca: lencana T003 & label T005 atas surat gagal yang sudah ada', async ({ admin }) => {
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const nama of ['Contoh KD Gagal mwmvjfgh mwmvjlc42', 'Uji T001 Citra Lestari']) {
    const a = await prisma.application.findFirstOrThrow({ where: { applicantName: nama }, select: { positionId: true } });
    await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${a.positionId}&ukuran=100`);
    const baris = page.getByRole('row').filter({ hasText: nama }).first();
    await baris.waitFor({ timeout: 60_000 });
    console.log(`[T003] ${nama}: ${(await baris.innerText()).replace(/\s+/g, ' ').slice(0, 300)}`);
  }
  await page.goto('/hrd/surat');
  await page.waitForLoadState('networkidle');
  const t = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  for (const kata of ['Pemberitahuan tidak lolos', 'Undangan', 'prescreening']) {
    const i = t.indexOf(kata);
    console.log(`[T005] "${kata}": ${i >= 0 ? t.slice(Math.max(0, i - 60), i + 120) : 'TIDAK ADA'}`);
  }
  await page.screenshot({ path: 'uji/hasil/ulang-baca-surat-belum-terkirim.png', fullPage: true });
});
