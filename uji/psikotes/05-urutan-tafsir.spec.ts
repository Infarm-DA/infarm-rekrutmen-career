/**
 * Kalimat tafsir tetap SAMA dan URUTANNYA tetap sama setelah tata letak hasil
 * psikotes diubah (M3, 23 Oktober 2026) — pengganti perbandingan baris-per-baris
 * spek 04, yang pasti berbeda begitu tata letaknya berubah.
 *
 * Butuh DUA server ke database staging yang sama:
 *   - :3200  kode sekarang (`npm run dev:staging`)
 *   - :3300  kode SEBELUM M3 (git worktree di commit sebelum M3, mis. 5eb3a75):
 *       npx tsx scripts/dev-staging.ts --port 3300   (di folder worktree)
 *
 *   UJI_BASE_LAMA=http://localhost:3300 npx playwright test -c uji/psikotes/playwright.config.ts 05
 *
 * Satu kandidat mengerjakan kelima tes, hasilnya dikirim ke user (membeku), lalu
 * `tafsir_versi_id` hasil & salinan bekunya DIKOSONGKAN — persis bentuk hasil
 * lama yang dihitung sebelum tafsir berversi (NULL = versi 1). Data uji saja
 * (awalan "UJI-PSIKOTES —"), dibuang pembersih.
 *
 * Untuk tiap layar (halaman hasil HRD, Tinjau hasil per tab, /u dari salinan
 * beku) di KEDUA server:
 *   1. setiap BAGIAN (satu faktor PAPI, satu profil DISC, satu peran Belbin,
 *      satu kombinasi Kraepelin, satu kategori CFIT + catatannya) — kalimatnya
 *      dibaca dari summary/tafsir, bukan diketik — harus ada SEMUA dan BERURUTAN
 *      seperti datanya;
 *   2. urutan kemunculan seluruh kalimat tafsir di layar harus SAMA antara kode
 *      lama dan kode baru.
 * Teks dibaca dari `textContent` (bagian yang dilipat ikut terbaca — melipat
 * boleh, menghilangkan tidak). Laporan: `uji/hasil/urutan-tafsir.json`.
 */
import { writeFileSync } from 'node:fs';
import { request, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { test, expect, prisma, buatLinkTes, isiProfil, kirim, masuk, sesiDari, tokenDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, kode, lolosCv, tambahUser, tindakanBaris } from '../f1f2/bantu';
import { AKUN_UJI } from '../../scripts/_staging';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { soalDariBenih } from '../../src/lib/kraepelin-soal';
import { bacaKategoriCfit } from '../../src/lib/cfit-kategori';
import { interpretasiKraepelin } from '../../src/lib/kraepelin-interpretasi';
import type { IsiTafsirCfit, IsiTafsirKraepelin } from '../../src/lib/tafsir';

const LAMA = process.env.UJI_BASE_LAMA;
const BARU = process.env.UJI_BASE_URL || 'http://127.0.0.1:3400';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-psikotes.';

type Bagian = { nama: string; kalimat: string[] };
type S = Record<string, unknown>;

const rapi = (s: string) => s.replace(/\s+/g, ' ').trim();
const teks = (x: unknown): string[] => (typeof x === 'string' && x.trim() ? [rapi(x)] : []);
const daftar = (x: unknown): string[] => (Array.isArray(x) ? x.flatMap(teks) : []);

/** Bagian-bagian tafsir satu hasil, kalimatnya urut seperti datanya. */
function bagianDari(kodeTes: string, s: S, tafsir: unknown, untukUser: boolean): Bagian[] {
  if (kodeTes === 'PAPI') {
    const area = ((s.groups ?? []) as S[]).map((g) => ({ nama: `area ${g.name}`, kalimat: teks(g.description) }));
    const faktor = ((s.factors ?? []) as S[]).map((f) => ({
      nama: `faktor ${f.dimension}`,
      kalimat: [...teks(f.keterangan), ...daftar(f.deskripsi), ...daftar(f.artiSkorRendah), ...daftar(f.artiSkorTinggi)],
    }));
    return [...area, ...faktor];
  }
  if (kodeTes === 'DISC') {
    const line = ([s.maskPublicSelf, s.corePrivateSelf, s.mirrorPerceivedSelf] as (S | undefined)[]).flatMap((p, i) =>
      p && (p.profileNumber !== null || !untukUser)
        ? [{ nama: `DISC line ${i + 1}`, kalimat: [...teks(p.personality), ...daftar(p.details), ...teks(p.professions)] }]
        : [],
    );
    return [...line, { nama: 'DISC deskripsi kepribadian', kalimat: teks(s.deskripsiKepribadian) }];
  }
  if (kodeTes === 'BELBIN') {
    return ((s.topRoles ?? []) as S[]).map((r) => ({
      nama: `peran ${r.dimension}`,
      kalimat: [...daftar(r.strengths), ...daftar(r.weaknesses)],
    }));
  }
  if (kodeTes === 'KRAEPELIN_KOTAK') {
    const t = tafsir as IsiTafsirKraepelin;
    const k = interpretasiKraepelin(s.skorKetelitian as number | null, s.skorKecepatan as number | null, t);
    return k
      ? [{ nama: `kombinasi ${k.ketelitian}×${k.kecepatan}`, kalimat: [...teks(k.judul), ...teks(k.profilUmum), ...teks(k.polaKerja), ...teks(k.implikasi), ...teks(k.rekomendasi), ...teks(t.catatan)] }]
      : [];
  }
  if (kodeTes === 'CFIT') {
    const t = tafsir as IsiTafsirCfit;
    const b = bacaKategoriCfit({ iq: (s.iq as number | null) ?? null, iqTeks: s.iqBerupaBatas ? (s.iqTeks as string) : null }, t);
    return [
      ...(b?.kategori ? [{ nama: `kategori ${b.kategori.label}`, kalimat: [...teks(b.kategori.label), ...teks(b.kategori.interpretasi)] }] : []),
      { nama: 'CFIT catatan penting', kalimat: daftar(t.catatan) },
    ];
  }
  return [];
}

type Periksa = { bagian: string; ada: boolean; hilangAtauTertukar: string | null };
/** Setiap kalimat bagian harus ditemukan BERURUTAN (dicari maju dari kalimat sebelumnya). */
function periksaUrut(layar: string, bagian: Bagian[]): Periksa[] {
  return bagian
    .filter((b) => b.kalimat.length > 0)
    .map((b) => {
      let dari = 0;
      for (const k of b.kalimat) {
        const i = layar.indexOf(k, dari);
        if (i < 0) return { bagian: b.nama, ada: false, hilangAtauTertukar: k };
        dari = i + k.length;
      }
      return { bagian: b.nama, ada: true, hilangAtauTertukar: null };
    });
}

/** Urutan kemunculan PERTAMA seluruh kalimat tafsir di layar. */
function urutanLayar(layar: string, bagian: Bagian[]): string[] {
  const semua = [...new Set(bagian.flatMap((b) => b.kalimat))];
  return semua
    .map((k) => ({ k, i: layar.indexOf(k) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.k);
}

async function serentak<T>(d: T[], f: (x: T) => Promise<unknown>, lebar = 6) {
  for (let i = 0; i < d.length; i += lebar) await Promise.all(d.slice(i, i + lebar).map(f));
}

async function halaman(browser: Browser, base: string): Promise<{ page: Page; api: APIRequestContext; tutup: () => Promise<void> }> {
  const ctx = await browser.newContext({ baseURL: base, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  await masuk(ctx.request, AKUN_UJI.admin.email);
  return { page: await ctx.newPage(), api: ctx.request, tutup: () => ctx.close() };
}

const isiTeks = async (p: Page, pemilih: string) => rapi((await p.locator(pemilih).first().textContent()) ?? '');

test('Kalimat tafsir & urutannya sama di kode lama dan baru (hasil tanpa versi tafsir, salinan beku /u)', async ({ admin, browser }) => {
  test.skip(!LAMA, 'UJI_BASE_LAMA belum diisi — butuh server kode sebelum M3, lihat kepala berkas.');
  test.setTimeout(30 * 60_000);

  const L = await buatLowongan(admin, { nama: 'Urutan tafsir', tes: ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'] });
  const user = await tambahUser(admin, L.id, 'Urutan tafsir', `${EMAIL}user.${kode()}@contoh.test`, { terimaPsikotes: true });
  const k = await buatKandidat(admin, L.id, 'Kandidat urutan tafsir', `${EMAIL}${kode()}@contoh.test`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  const sesiId = await sesiDari(k.id);

  const anon = await request.newContext({ baseURL: BARU });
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
    const c = a.testDefinition.code;
    if (c === 'PAPI') await serentak(soal, (s) => jawab(s.id, { choice: s.itemNumber % 3 === 0 ? 'B' : 'A' }));
    else if (c === 'DISC') await serentak(soal, (s) => jawab(s.id, { most: 'A', least: 'D' }));
    else if (c === 'BELBIN') await serentak(soal, (s) => jawab(s.id, { allocations: { A: 4, B: 3, C: 2, D: 1 } }));
    else if (c === 'KRAEPELIN_KOTAK') {
      const { soalSeed } = await prisma.testAttempt.findUniqueOrThrow({ where: { id: a.id }, select: { soalSeed: true } });
      const kotak = soalDariBenih(soalSeed!, soal.length);
      // BUG-023: Kraepelin kotak hanya menerima soal berikutnya — berurutan.
      for (const [i, s] of soal.entries()) {
        const n = s.itemNumber;
        const suku = kotak[i].kotak.flatMap((b, bi) => b.filter((_, kk) => kotak[i].tanda[bi][kk] === 'B'));
        const kunci = (suku[0] + suku[1]) % 10;
        if (n % 4 === 0 && n <= 124) await jawab(s.id, { pindah: true });
        else await jawab(s.id, { angka: n % 9 === 0 ? (kunci + 1) % 10 : kunci });
      }
    } else if (c === 'CFIT') {
      const cfg = a.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] };
      for (const b of cfg.bagian) {
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { lanjut: false });
        await serentak(
          soal.filter((x) => (x.payload as { bagian?: number } | null)?.bagian === b.nomor),
          (s) => {
            const n = b.jumlahJawaban ?? 1;
            const kunci = s.options.filter((o) => o.weight > 0).map((o) => o.optionKey);
            const huruf = s.itemNumber % 2 === 1 ? kunci : s.options.filter((o) => o.weight <= 0).map((o) => o.optionKey).slice(0, n);
            return jawab(s.id, { pilihan: n === 1 ? huruf[0] : huruf });
          },
        );
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { tutup: true });
      }
    }
    await kirim(anon, `${api}/attempt/${a.id}/submit`, {});
  }
  await anon.dispose();
  await expect
    .poll(() => prisma.testResult.count({ where: { testAttempt: { testSessionId: sesiId }, status: 'CALCULATED' } }), { timeout: 240_000 })
    .toBe(5);

  // Dikirim ke user (alamat @contoh.test) → salinan beku.
  await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [user.id] });
  await expect.poll(() => prisma.hasilTerkirim.count({ where: { resultLink: { testSessionId: sesiId } } }), { timeout: 60_000 }).toBe(5);

  // Bentuk hasil LAMA: tanpa versi tafsir, di hasil dan di salinan beku.
  await prisma.testResult.updateMany({ where: { testAttempt: { testSessionId: sesiId } }, data: { tafsirVersiId: null } });
  await prisma.hasilTerkirim.updateMany({ where: { resultLink: { testSessionId: sesiId } }, data: { tafsirVersiId: null } });

  const hasil = await prisma.testResult.findMany({
    where: { testAttempt: { testSessionId: sesiId } },
    select: { id: true, summary: true, testAttempt: { select: { testDefinitionId: true, testDefinition: { select: { code: true } } } } },
  });
  const beku = await prisma.hasilTerkirim.findMany({ where: { resultLink: { testSessionId: sesiId } }, select: { testResultId: true, summary: true } });
  // NULL = versi 1 (`pilihTafsirHasil`).
  const tafsirV1 = new Map<string, unknown>();
  for (const h of hasil) {
    const v = await prisma.tafsirVersi.findFirst({ where: { testDefinitionId: h.testAttempt.testDefinitionId, versi: 1 }, select: { isi: true } });
    tafsirV1.set(h.id, v?.isi ?? null);
  }

  type Baris = { layar: string; server: 'lama' | 'baru'; periksa: Periksa[]; urutan: string[] };
  const laporan: Baris[] = [];
  const lama = await halaman(browser, LAMA!);
  const baru = await halaman(browser, BARU);
  const server = [
    { nama: 'lama' as const, s: lama },
    { nama: 'baru' as const, s: baru },
  ];

  for (const h of hasil) {
    const c = h.testAttempt.testDefinition.code;
    const bag = bagianDari(c, h.summary as S, tafsirV1.get(h.id), false);
    for (const { nama, s } of server) {
      await s.page.goto(`/hrd/results/${h.id}`);
      const t = await isiTeks(s.page, 'main');
      laporan.push({ layar: `halaman hasil HRD · ${c}`, server: nama, periksa: periksaUrut(t, bag), urutan: urutanLayar(t, bag) });
    }
  }

  for (const { s } of server) {
    await s.page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${L.id}`);
    await tindakanBaris(s.page, k.nama, 'Tinjau hasil');
  }
  const polaTab: Record<string, RegExp> = { PAPI: /PAPI/, DISC: /DISC/, BELBIN: /Belbin/, KRAEPELIN_KOTAK: /Kraepelin/, CFIT: /CFIT/ };
  for (const h of hasil) {
    const c = h.testAttempt.testDefinition.code;
    const bag = bagianDari(c, h.summary as S, tafsirV1.get(h.id), false);
    for (const { nama, s } of server) {
      const dlg = s.page.getByRole('dialog', { name: 'Hasil psikotes' });
      await dlg.getByRole('tab', { name: polaTab[c] }).first().click();
      await s.page.waitForTimeout(1500);
      const t = await isiTeks(s.page, '[role=dialog]');
      laporan.push({ layar: `Tinjau hasil · ${c}`, server: nama, periksa: periksaUrut(t, bag), urutan: urutanLayar(t, bag) });
    }
  }

  // /u membaca SALINAN BEKU — kalimatnya disusun dari salinan itu, bukan dari hasil.
  const tl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { tokenId: true } });
  const jalur = new URL(rebuildResultLink(tl.tokenId)).pathname;
  const bagU = beku.flatMap((b) => {
    const h = hasil.find((x) => x.id === b.testResultId)!;
    return bagianDari(h.testAttempt.testDefinition.code, b.summary as S, tafsirV1.get(h.id), true);
  });
  for (const base of [LAMA!, BARU]) {
    const p = await browser.newPage({ baseURL: base });
    await p.goto(jalur);
    const t = await isiTeks(p, 'body');
    laporan.push({ layar: '/u (salinan beku)', server: base === LAMA ? 'lama' : 'baru', periksa: periksaUrut(t, bagU), urutan: urutanLayar(t, bagU) });
    await p.close();
  }

  // Membuka halaman tidak menulis apa pun.
  const sesudah = await prisma.testResult.findMany({ where: { testAttempt: { testSessionId: sesiId } }, select: { tafsirVersiId: true } });
  expect(sesudah.every((x) => x.tafsirVersiId === null), 'membuka halaman tidak mengisi versi').toBe(true);

  writeFileSync('uji/hasil/urutan-tafsir.json', JSON.stringify({ sesiId, laporan }, null, 2));
  const layarUnik = [...new Set(laporan.map((b) => b.layar))];
  for (const l of layarUnik) {
    const [a, b] = (['lama', 'baru'] as const).map((s) => laporan.find((x) => x.layar === l && x.server === s)!);
    const gagal = (x: Baris) => x.periksa.filter((p) => !p.ada);
    console.log(
      `${gagal(a).length === 0 && gagal(b).length === 0 && JSON.stringify(a.urutan) === JSON.stringify(b.urutan) ? 'SAMA' : 'BEDA'} — ${l}: ` +
        `${b.periksa.length} bagian, ${b.urutan.length} kalimat`,
    );
    expect(gagal(a), `${l} (kode lama): semua bagian lengkap & berurutan`).toEqual([]);
    expect(gagal(b), `${l} (kode baru): semua bagian lengkap & berurutan`).toEqual([]);
    expect(b.urutan, `${l}: urutan kalimat sama di kode lama & baru`).toEqual(a.urutan);
  }
  await lama.tutup();
  await baru.tutup();
});
