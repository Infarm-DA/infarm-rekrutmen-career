/**
 * Tafsir PAPI tampil di Tinjau hasil dan /u (22 Oktober 2026).
 *
 * Satu sesi PAPI sungguhan dari awal: kandidat memilih pernyataan faktor I lebih
 * dulu, lalu X, supaya skor I jatuh di 8–9 (4 butir) dan X di 6–9 (2 butir).
 * Yang diharapkan di layar = butir lembar HRD (papi-lembar-hrd.csv) untuk
 * rentang skor tiap faktor — bukan disusun ulang di sini.
 */
import { test, expect, prisma, buatLinkTes, hasilSesi, isiProfil, kirim, sesiDari, tautanTerakhir, tokenDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, bukaLamaran, kode, lolosCv, tambahUser, tindakanBaris } from '../f1f2/bantu';
import { bacaLembarPapi } from '../../scripts/_papi-lembar';

const EMAIL = process.env.UJI_EMAIL ?? 'uji-papi.';

test('PAPI: 20 faktor bertafsir di Tinjau hasil dan /u, I 8–9 empat butir, X 6–9 dua butir', async ({ admin, anon }) => {
  const lembar = bacaLembarPapi();
  const L = await buatLowongan(admin, { nama: 'Tafsir', tes: ['PAPI'] });
  const emailU = `${EMAIL}user.${kode()}@contoh.test`;
  await tambahUser(admin, L.id, 'Tafsir', emailU, { terimaPsikotes: true });
  const k = await buatKandidat(admin, L.id, 'Kandidat', `${EMAIL}${kode()}@contoh.test`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  const sesiId = await sesiDari(k.id);

  // Kandidat lewat API yang sama dengan layar: profil, mulai, 90 jawaban, kirim.
  await isiProfil(anon, link!, k.nama, k.email);
  const token = tokenDari(link!);
  const a = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { id: true, testDefinitionId: true } });
  const soal = await prisma.testItem.findMany({
    where: { testDefinitionId: a.testDefinitionId },
    select: { id: true, options: { select: { optionKey: true, dimension: true } } },
  });
  await kirim(anon, `/api/candidate/${token}/attempt/${a.id}/start`, {});
  for (const s of soal) {
    const pilih = s.options.find((o) => o.dimension === 'I') ?? s.options.find((o) => o.dimension === 'X') ?? s.options[0];
    await kirim(anon, `/api/candidate/${token}/attempt/${a.id}/answer`, { testItemId: s.id, answer: { choice: pilih.optionKey }, timeSpentMs: 300 });
  }
  await kirim(anon, `/api/candidate/${token}/attempt/${a.id}/submit`, {});
  await hasilSesi(sesiId);

  // Yang disimpan engine — dibaca PapiProfile di Tinjau hasil dan /u.
  const hasil = await prisma.testResult.findFirstOrThrow({ where: { testAttemptId: a.id }, select: { summary: true, warnings: true, normTable: { select: { version: true } } } });
  const faktor = (hasil.summary as { factors: { dimension: string; score: number; deskripsi: string[] }[] }).factors;
  const harap = faktor.map((f) => ({ ...f, butir: lembar.find((r) => r.faktor === f.dimension && f.score >= r.min && f.score <= r.max)!.butir }));
  console.log('skor:', faktor.map((f) => `${f.dimension}${f.score}`).join(' '), '· norma v', hasil.normTable?.version, '· peringatan:', JSON.stringify(hasil.warnings));
  expect(faktor).toHaveLength(20);
  expect(JSON.stringify(hasil.warnings)).not.toMatch(/tidak punya rentang/);
  for (const f of harap) expect(f.deskripsi, `deskripsi ${f.dimension}${f.score}`).toEqual(f.butir);
  const I = harap.find((f) => f.dimension === 'I')!;
  const X = harap.find((f) => f.dimension === 'X')!;
  expect(I.score).toBeGreaterThanOrEqual(8);
  expect(I.butir).toHaveLength(4);
  expect(X.score).toBeGreaterThanOrEqual(6);
  expect(X.butir).toHaveLength(2);

  // Tinjau hasil — tab PAPI menampilkan setiap butir, tanpa peringatan rentang.
  await bukaLamaran(admin.page, 'PSIKOTES', L.id);
  await tindakanBaris(admin.page, k.nama, 'Tinjau hasil');
  const dlg = admin.page.getByRole('dialog', { name: 'Hasil psikotes' });
  await dlg.getByRole('tab', { name: /PAPI/ }).first().click();
  for (const f of harap) for (const b of f.butir) await expect(dlg.getByText(b, { exact: true }).first(), `Tinjau hasil ${f.dimension}: ${b}`).toBeAttached(); // di lipatan HRD (M3), tetap di DOM
  await expect(dlg.getByText(/tidak punya rentang/)).toHaveCount(0);
  await admin.page.screenshot({ path: 'uji/hasil/papi-tinjau-hasil.png', fullPage: true });

  // Kirim ke user, lalu buka /u tanpa login.
  await dlg.getByRole('button', { name: /^Kirim hasil ke user$/ }).click();
  const pilihU = dlg.locator('label', { hasText: emailU }).locator('input[type=checkbox]');
  if (!(await pilihU.isChecked())) await pilihU.check();
  const r = admin.page.waitForResponse((x) => x.url().includes(`/api/hrd/sessions/${sesiId}/kirim-hasil`) && x.request().method() === 'POST');
  await dlg.getByRole('button', { name: /^Kirim ke 1 user/ }).click();
  // Penegasan sebelum surat hasil berangkat (27 Oktober 2026, c8af9d3).
  await dlg.page().getByRole('button', { name: 'Ya, kirim ke 1 user' }).click();
  expect((await r).status()).toBe(200);
  await expect.poll(() => prisma.mailDelivery.findFirst({ where: { tujuan: emailU }, select: { status: true } }).then((d) => d?.status)).toBeTruthy();

  const u = await admin.page.context().browser()!.newPage();
  await u.goto(new URL(tautanTerakhir(emailU, '/u/')).pathname);
  await u.getByRole('tab', { name: /PAPI/ }).first().click().catch(() => undefined);
  for (const f of harap) for (const b of f.butir) await expect(u.getByText(b, { exact: true }).first(), `/u ${f.dimension}: ${b}`).toBeVisible();
  await expect(u.getByText(/tidak punya rentang/)).toHaveCount(0);
  await u.screenshot({ path: 'uji/hasil/papi-u.png', fullPage: true });
  await u.close();
});
