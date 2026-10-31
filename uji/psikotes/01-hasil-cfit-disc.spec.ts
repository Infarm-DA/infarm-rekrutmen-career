/**
 * Tampilan hasil psikotes (audit psikotes 22 Oktober 2026, usulan 2, 6, 7).
 *
 * Satu kandidat mengerjakan DISC + CFIT lewat API kandidat:
 * - CFIT: soal ganjil dijawab kuncinya (bagian 2: DUA huruf), genap bukan kunci.
 *   Halaman hasil HRD dulu galat pada jawaban dua huruf (`pilihan.toLowerCase`).
 * - DISC: pola jawaban yang membuat Line K (Core Private Self) tanpa profil
 *   (keempat skor standar > 0) — ditemukan lewat simulasi `scoreDisc` audit.
 * Lalu /u (tautan disusun ulang, tanpa surat): deskripsi kepribadian DISC tampil
 * dengan pengantarnya, dan Line tanpa profil berbunyi kalimat HRD, bukan "—".
 */
import { test, expect, prisma, buatLinkTes, hasilSesi, isiProfil, kirim, sesiDari, tokenDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, kode, lolosCv, tambahUser, bukaLamaran, tindakanBaris } from '../f1f2/bantu';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { DISC_TANPA_PROFIL_USER, PENGANTAR_DESKRIPSI_DISC_USER } from '../../src/app/hrd/_ui/ProfilHasil';

const EMAIL = process.env.UJI_EMAIL ?? 'uji-psikotes.';

/** Paling/Kurang per blok 1–24 — Line K berakhir D+ I+ S+ C+ (tanpa rumus). */
const DISC_TANPA_PROFIL: [string, string][] = [
  ['C', 'B'], ['B', 'D'], ['C', 'B'], ['C', 'B'], ['B', 'C'], ['A', 'B'], ['C', 'B'], ['B', 'A'],
  ['B', 'A'], ['D', 'A'], ['A', 'D'], ['C', 'B'], ['D', 'A'], ['B', 'C'], ['C', 'D'], ['A', 'B'],
  ['C', 'A'], ['B', 'D'], ['D', 'B'], ['B', 'C'], ['B', 'A'], ['D', 'A'], ['C', 'A'], ['D', 'C'],
];

test('CFIT dua huruf tampil di halaman hasil; /u: deskripsi DISC + kalimat Line tanpa profil', async ({ admin, anon }) => {
  const L = await buatLowongan(admin, { nama: 'Tampilan', tes: ['DISC', 'CFIT'] });
  const emailU = `${EMAIL}user.${kode()}@contoh.test`;
  await tambahUser(admin, L.id, 'Tampilan', emailU, { terimaPsikotes: true });
  const k = await buatKandidat(admin, L.id, 'Kandidat', `${EMAIL}${kode()}@contoh.test`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  const sesiId = await sesiDari(k.id);
  await isiProfil(anon, link!, k.nama, k.email);
  const api = `/api/candidate/${tokenDari(link!)}`;

  const attempts = await prisma.testAttempt.findMany({
    where: { testSessionId: sesiId },
    orderBy: { sequence: 'asc' },
    select: { id: true, testDefinitionId: true, testDefinition: { select: { code: true, config: true } } },
  });
  for (const a of attempts) {
    const soal = await prisma.testItem.findMany({
      where: { testDefinitionId: a.testDefinitionId },
      orderBy: { itemNumber: 'asc' },
      select: { id: true, itemNumber: true, payload: true, options: { orderBy: { displayOrder: 'asc' }, select: { optionKey: true, weight: true } } },
    });
    const jawab = (testItemId: string, answer: unknown) => kirim(anon, `${api}/attempt/${a.id}/answer`, { testItemId, answer, timeSpentMs: 400 });
    await kirim(anon, `${api}/attempt/${a.id}/start`, {});
    if (a.testDefinition.code === 'DISC') {
      for (const [i, s] of soal.entries()) await jawab(s.id, { most: DISC_TANPA_PROFIL[i][0], least: DISC_TANPA_PROFIL[i][1] });
    } else {
      const cfg = a.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] };
      for (const b of cfg.bagian) {
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { lanjut: false });
        for (const s of soal.filter((x) => (x.payload as { bagian?: number } | null)?.bagian === b.nomor)) {
          const n = b.jumlahJawaban ?? 1;
          const kunci = s.options.filter((o) => o.weight > 0).map((o) => o.optionKey);
          const huruf = s.itemNumber % 2 === 1 ? kunci : s.options.filter((o) => o.weight <= 0).map((o) => o.optionKey).slice(0, n);
          await jawab(s.id, { pilihan: n === 1 ? huruf[0] : huruf });
        }
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { tutup: true });
      }
    }
    await kirim(anon, `${api}/attempt/${a.id}/submit`, {});
  }
  await hasilSesi(sesiId);
  await expect.poll(() => prisma.testResult.count({ where: { testAttempt: { testSessionId: sesiId }, status: 'CALCULATED' } }), { timeout: 180_000 }).toBe(2);
  const hasil = await prisma.testResult.findMany({
    where: { testAttempt: { testSessionId: sesiId } },
    select: { id: true, summary: true, testAttempt: { select: { testDefinition: { select: { code: true } } } } },
  });
  const cfit = hasil.find((h) => h.testAttempt.testDefinition.code === 'CFIT')!;
  const disc = hasil.find((h) => h.testAttempt.testDefinition.code === 'DISC')!;
  const sd = disc.summary as { corePrivateSelf: { profileNumber: number | null }; deskripsiKepribadian: string | null };
  expect(sd.corePrivateSelf.profileNumber, 'pola uji membuat Line K tanpa profil').toBeNull();
  expect(sd.deskripsiKepribadian, 'Line 3 punya profil → ada deskripsi').toBeTruthy();

  // (2) Halaman hasil CFIT HRD — tanpa galat, jawaban dua huruf terbaca.
  const p = await admin.page.context().newPage();
  await p.goto(`/hrd/results/${cfit.id}`);
  const isi = await p.locator('body').innerText();
  expect(isi).not.toMatch(/Unhandled Runtime Error|Application error|toLowerCase/);
  expect(isi, 'IQ tampil').toContain(String((cfit.summary as { iq: number }).iq));
  const k14 = await prisma.testItemOption.findMany({
    where: { testItem: { testDefinition: { code: 'CFIT' }, itemNumber: 15 }, weight: { gt: 0 } },
    select: { optionKey: true },
  });
  const harap15 = k14.map((o) => o.optionKey.toLowerCase());
  // Sejak M4 (23 Oktober 2026) tabel "jawaban mentah" halaman hasil diganti tampilan
  // Jawaban yang dimuat lewat route-nya sendiri — yang diperiksa pembaca jawaban di sana.
  const audit = (await (await admin.api.get(`/api/hrd/hasil/${cfit.id}/jawaban`)).json()) as {
    jawaban: { jenis: string; soal?: { nomor: number; jawaban: string[] }[] };
  };
  const soal15 = audit.jawaban.soal?.find((s) => s.nomor === 15);
  const jawab15 = (soal15?.jawaban ?? []).map((h) => h.toLowerCase()).sort();
  expect(jawab15, 'soal 15 (bagian 2) terbaca dua huruf').toEqual([...harap15].sort());
  await p.screenshot({ path: 'uji/hasil/psikotes-hasil-cfit.png', fullPage: true });
  await p.close();

  // HRD Tinjau hasil tetap "—" + peringatan, bukan kalimat user.
  await bukaLamaran(admin.page, 'PSIKOTES', L.id);
  await tindakanBaris(admin.page, k.nama, 'Tinjau hasil');
  const dlg = admin.page.getByRole('dialog', { name: 'Hasil psikotes' });
  await dlg.getByRole('tab', { name: /DISC/ }).first().click();
  await expect(dlg.getByText(/Tidak ada kolom rumus yang bernilai 1 untuk line K/)).toBeVisible();
  await expect(dlg.getByText(DISC_TANPA_PROFIL_USER)).toHaveCount(0);

  // (6) & (7) /u — tautan dibuat lewat tombol (SMTP staging boleh gagal), dibuka dari token.
  await dlg.getByRole('button', { name: /^Kirim hasil ke user$/ }).click();
  const pilihU = dlg.locator('label', { hasText: emailU }).locator('input[type=checkbox]');
  if (!(await pilihU.isChecked())) await pilihU.check();
  const r = admin.page.waitForResponse((x) => x.url().includes(`/api/hrd/sessions/${sesiId}/kirim-hasil`) && x.request().method() === 'POST');
  await dlg.getByRole('button', { name: /^Kirim ke 1 user/ }).click();
  // Penegasan sebelum surat hasil berangkat (27 Oktober 2026, c8af9d3).
  await admin.page.getByRole('button', { name: 'Ya, kirim ke 1 user' }).click();
  await r;
  const tl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { tokenId: true } });
  const u = await admin.page.context().browser()!.newPage();
  await u.goto(new URL(rebuildResultLink(tl.tokenId)).pathname);
  await u.getByRole('tab', { name: /DISC/ }).first().click().catch(() => undefined);
  await expect(u.getByText(PENGANTAR_DESKRIPSI_DISC_USER)).toBeVisible();
  await expect(u.getByText(sd.deskripsiKepribadian!.slice(0, 60), { exact: false })).toBeVisible();
  await expect(u.getByText(DISC_TANPA_PROFIL_USER)).toBeVisible();
  await u.screenshot({ path: 'uji/hasil/psikotes-u-disc.png', fullPage: true });
  await u.close();
});
