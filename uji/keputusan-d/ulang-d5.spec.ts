/**
 * Uji ulang 18 November 2026 — D5: hasil Kraepelin kotak tanpa satu jawaban pun
 * menampilkan tanda untuk HRD. Menunggu lamanya tes SUNGGUHAN (8 menit), jadi
 * dijalankan tersendiri di latar belakang:
 *
 *   npx playwright test -c uji/keputusan-d/playwright.config.ts ulang-d5
 *
 * Data: lowongan "Uji UL D5 …", pelamar "Contoh UL D5 …", alamat @contoh.test.
 */
import { mkdirSync } from 'node:fs';
import { test, expect, prisma, kirim, buatLowonganUji, buatKandidat, lolosCv, buatLinkTes, isiProfil, sesiDari } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';

const KELUAR = diLari('tangkap', 'uji/hasil/keputusan-d');
mkdirSync(KELUAR, { recursive: true });
const kode = Date.now().toString(36);

test('D5: Kraepelin tanpa jawaban — "Tidak ada jawaban yang tersimpan." di Tinjau hasil', async ({ admin, anon }) => {
  test.setTimeout(20 * 60_000);
  const l = await buatLowonganUji(admin, { nama: `UL D5 ${kode}`, tes: ['KRAEPELIN_KOTAK'] });
  const k = await buatKandidat(admin, l.id, `UL D5 ${kode}`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  await isiProfil(anon, link!, k.nama, k.email);
  const sesi = await sesiDari(k.id);
  const a = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sesi }, select: { id: true } });
  const token = link!.split('/t/')[1].split(/[?#]/)[0];
  await kirim(anon, `/api/candidate/${token}/attempt/${a.id}/start`, {});
  console.log('[D5] dimulai, menunggu 8 menit + 10 dtk tanpa menjawab');
  await new Promise((r) => setTimeout(r, 8 * 60_000 + 10_000));
  await kirim(anon, `/api/candidate/${token}/attempt/${a.id}/submit`, {});
  const hasil = await prisma.testResult.findUniqueOrThrow({ where: { testAttemptId: a.id }, select: { status: true } });
  console.log('[D5] status hasil:', hasil.status);

  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${l.id}&ukuran=100`);
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: 'Tinjau hasil' }).click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('Tidak ada jawaban yang tersimpan.', { timeout: 60_000 });
  await page.screenshot({ path: `${KELUAR}/ulang-d5-kraepelin-tanpa-jawaban.png` });
});
