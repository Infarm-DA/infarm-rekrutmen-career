/**
 * Hasil TANPA versi tafsir tampil sama seperti sebelum tafsir berversi
 * (23 Oktober 2026).
 *
 * Butuh DUA server ke database staging yang sama:
 *   - :3200  kode sekarang (`npm run dev:staging`)
 *   - :3300  kode SEBELUM tafsir berversi (commit 4a8fd36), dari git worktree:
 *       git worktree add <folder> 4a8fd36   (+ .env.staging, node_modules)
 *       npx tsx scripts/dev-staging.ts --port 3300   (di folder itu)
 *
 *   UJI_BASE_LAMA=http://localhost:3300 npx playwright test -c uji/psikotes/playwright.config.ts 04
 *
 * Kandidat mengerjakan kelima tes, dan PENILAIANNYA dikerjakan kode lama
 * (submit ke :3300) — kode lama tidak tahu kolom `tafsir_versi_id`, jadi
 * barisnya persis seperti hasil yang dihitung sebelum migrasi: NULL. Hasilnya
 * dikirim ke user juga lewat kode lama, jadi salinan bekunya pun tanpa versi.
 *
 * Lalu halaman hasil HRD (5 tes), Tinjau hasil (5 tab), dan /u dibaca dari
 * KEDUA server dan dibandingkan baris per baris — harus IDENTIK. Hasil berversi
 * kosong tidak menyebut versi tafsir (23 Oktober 2026).
 *
 * Sesudahnya tafsir CFIT diberi versi baru (berawalan uji, dibuang pembersih),
 * lalu "Bandingkan dengan versi terbaru" pada hasil berversi KOSONG harus muncul
 * dan menampilkan kalimat lama (versi 1) berdampingan dengan kalimat baru.
 * Laporan: `uji/hasil/hasil-lama.json`.
 *
 * SEJAK M3 (23 Oktober 2026) perbandingan baris-per-baris ini BEDA dengan
 * sendirinya terhadap kode sebelum M3 — tata letak & teks UI hasil berubah.
 * Kalimat tafsir dan urutannya dijaga spek 05 (`05-urutan-tafsir`).
 */
import { writeFileSync } from 'node:fs';
import { request, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { test, expect, prisma, buatLinkTes, isiProfil, kirim, masuk, sesiDari, tokenDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, kode, lolosCv, tambahUser, tindakanBaris } from '../f1f2/bantu';
import { AKUN_UJI } from '../../scripts/_staging';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { soalDariBenih } from '../../src/lib/kraepelin-soal';
import { bacaKategoriCfit } from '../../src/lib/cfit-kategori';
import type { IsiUntuk } from '../../src/lib/tafsir';
import { AWALAN } from '../f1f2/snapshot';

const LAMA = process.env.UJI_BASE_LAMA;
const BARU = process.env.UJI_BASE_URL || 'http://localhost:3200';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-psikotes.';

async function serentak<T>(daftar: T[], f: (x: T) => Promise<unknown>, lebar = 6) {
  for (let i = 0; i < daftar.length; i += lebar) await Promise.all(daftar.slice(i, i + lebar).map(f));
}

async function halaman(browser: Browser, base: string): Promise<{ page: Page; api: APIRequestContext; tutup: () => Promise<void> }> {
  const ctx = await browser.newContext({ baseURL: base, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  await masuk(ctx.request, AKUN_UJI.admin.email);
  return { page: await ctx.newPage(), api: ctx.request, tutup: () => ctx.close() };
}

/** Baris teks yang terlihat, dengan seluruh <details> dibuka lebih dulu. */
async function baris(page: Page, pemilih: string): Promise<string[]> {
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => ((d as HTMLDetailsElement).open = true)));
  const t = await page.locator(pemilih).first().innerText();
  return t.split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

type Banding = { layar: string; sama: boolean; hanyaLama: string[]; hanyaBaru: string[] };
function banding(layar: string, lama: string[], baru: string[]): Banding {
  const hitung = (a: string[]) => a.reduce((m, s) => m.set(s, (m.get(s) ?? 0) + 1), new Map<string, number>());
  const ml = hitung(lama);
  const mb = hitung(baru);
  const kurang = (a: Map<string, number>, b: Map<string, number>) =>
    [...a].flatMap(([s, n]) => Array<string>(Math.max(0, n - (b.get(s) ?? 0))).fill(s));
  const hanyaLama = kurang(ml, mb);
  const hanyaBaru = kurang(mb, ml);
  return { layar, sama: hanyaLama.length === 0 && hanyaBaru.length === 0, hanyaLama, hanyaBaru };
}

test('Hasil tanpa versi tafsir (dihitung kode lama) tampil sama di kode baru', async ({ admin, browser }) => {
  test.skip(!LAMA, 'UJI_BASE_LAMA belum diisi — butuh server kode lama, lihat kepala berkas.');
  test.setTimeout(30 * 60_000);

  // Sesi dibuat lewat kode baru (tidak ada urusannya dengan tafsir).
  const L = await buatLowongan(admin, { nama: 'Hasil lama', tes: ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'] });
  const emailU = `${EMAIL}user.${kode()}@contoh.test`;
  const user = await tambahUser(admin, L.id, 'Hasil lama', emailU, { terimaPsikotes: true });
  const k = await buatKandidat(admin, L.id, 'Kandidat hasil lama', `${EMAIL}${kode()}@contoh.test`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  const sesiId = await sesiDari(k.id);

  // Kandidat mengerjakan lewat SERVER LAMA → penilaiannya kode lama.
  const anonLama = await request.newContext({ baseURL: LAMA });
  await isiProfil(anonLama, link!, k.nama, k.email);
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
    const jawab = (testItemId: string, answer: unknown) => kirim(anonLama, `${api}/attempt/${a.id}/answer`, { testItemId, answer, timeSpentMs: 400 });
    await kirim(anonLama, `${api}/attempt/${a.id}/start`, {});
    const c = a.testDefinition.code;
    if (c === 'PAPI') await serentak(soal, (s) => jawab(s.id, { choice: 'A' }));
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
        await kirim(anonLama, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { lanjut: false });
        await serentak(
          soal.filter((x) => (x.payload as { bagian?: number } | null)?.bagian === b.nomor),
          (s) => {
            const n = b.jumlahJawaban ?? 1;
            const kunci = s.options.filter((o) => o.weight > 0).map((o) => o.optionKey);
            const huruf = s.itemNumber % 2 === 1 ? kunci : s.options.filter((o) => o.weight <= 0).map((o) => o.optionKey).slice(0, n);
            return jawab(s.id, { pilihan: n === 1 ? huruf[0] : huruf });
          },
        );
        await kirim(anonLama, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { tutup: true });
      }
    }
    await kirim(anonLama, `${api}/attempt/${a.id}/submit`, {});
  }
  await anonLama.dispose();
  await expect
    .poll(() => prisma.testResult.count({ where: { testAttempt: { testSessionId: sesiId }, status: 'CALCULATED' } }), { timeout: 240_000 })
    .toBe(5);

  const lama = await halaman(browser, LAMA!);
  const baru = await halaman(browser, BARU);
  // Dikirim ke user lewat KODE LAMA → salinan beku tanpa versi tafsir.
  await kirim(lama.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [user.id] });
  await expect.poll(() => prisma.hasilTerkirim.count({ where: { resultLink: { testSessionId: sesiId } } }), { timeout: 60_000 }).toBe(5);

  const hasil = await prisma.testResult.findMany({
    where: { testAttempt: { testSessionId: sesiId } },
    select: { id: true, tafsirVersiId: true, testAttempt: { select: { testDefinition: { select: { code: true } } } } },
  });
  const beku = await prisma.hasilTerkirim.findMany({ where: { resultLink: { testSessionId: sesiId } }, select: { tafsirVersiId: true } });
  expect(hasil.map((h) => h.tafsirVersiId), 'hasil kode lama tanpa versi tafsir').toEqual([null, null, null, null, null]);
  expect(beku.map((h) => h.tafsirVersiId), 'salinan beku tanpa versi tafsir').toEqual([null, null, null, null, null]);

  const laporan: Banding[] = [];
  for (const h of hasil) {
    const c = h.testAttempt.testDefinition.code;
    await lama.page.goto(`/hrd/results/${h.id}`);
    await baru.page.goto(`/hrd/results/${h.id}`);
    laporan.push(banding(`halaman hasil HRD · ${c}`, await baris(lama.page, 'main'), await baris(baru.page, 'main')));
  }

  for (const s of [lama, baru]) {
    await s.page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${L.id}`);
    await tindakanBaris(s.page, k.nama, 'Tinjau hasil');
  }
  for (const pola of [/PAPI/, /DISC/, /Belbin/, /Kraepelin/, /CFIT/]) {
    const isi: string[][] = [];
    for (const s of [lama, baru]) {
      const dlg = s.page.getByRole('dialog', { name: 'Hasil psikotes' });
      await dlg.getByRole('tab', { name: pola }).first().click();
      await s.page.waitForTimeout(1500);
      isi.push(await baris(s.page, '[role=dialog]'));
    }
    laporan.push(banding(`Tinjau hasil · ${pola.source}`, isi[0], isi[1]));
  }

  const tl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { tokenId: true } });
  const jalur = new URL(rebuildResultLink(tl.tokenId)).pathname;
  const isiU: string[][] = [];
  for (const base of [LAMA!, BARU]) {
    const p = await browser.newPage({ baseURL: base });
    await p.goto(jalur);
    // Seluruh tab /u dirender sekaligus (tersembunyi) — dibaca satu per satu.
    const tab = p.getByRole('tab');
    const n = await tab.count();
    const semua: string[] = [];
    for (let i = 0; i < Math.max(1, n); i++) {
      if (n > 0) await tab.nth(i).click();
      semua.push(...(await baris(p, 'body')));
    }
    isiU.push(semua);
    await p.close();
  }
  laporan.push(banding('/u (salinan beku)', isiU[0], isiU[1]));

  // Tampilan tidak menulis apa pun: hasil tetap tanpa versi.
  const sesudah = await prisma.testResult.findMany({ where: { testAttempt: { testSessionId: sesiId } }, select: { tafsirVersiId: true } });
  expect(sesudah.every((h) => h.tafsirVersiId === null), 'membuka halaman tidak mengisi versi').toBe(true);

  writeFileSync('uji/hasil/hasil-lama.json', JSON.stringify({ sesiId, laporan }, null, 2));
  for (const b of laporan) {
    console.log(`${b.sama ? 'SAMA' : 'BEDA'} — ${b.layar}${b.sama ? '' : `\n   hanya lama: ${JSON.stringify(b.hanyaLama)}\n   hanya baru: ${JSON.stringify(b.hanyaBaru)}`}`);
  }
  for (const b of laporan) {
    expect({ hanyaLama: b.hanyaLama, hanyaBaru: b.hanyaBaru }, `${b.layar}: harus identik`).toEqual({ hanyaLama: [], hanyaBaru: [] });
  }

  // ---------- "Bandingkan dengan versi terbaru" untuk hasil berversi KOSONG ----------
  const idCfit = hasil.find((h) => h.testAttempt.testDefinition.code === 'CFIT')!.id;
  const sCfit = (await prisma.testResult.findUniqueOrThrow({ where: { id: idCfit }, select: { summary: true } })).summary as {
    iq: number | null;
    iqTeks: string | null;
    iqBerupaBatas?: boolean;
  };
  const v1 = await prisma.tafsirVersi.findFirstOrThrow({
    where: { aktif: true, testDefinition: { code: 'CFIT' } },
    select: { id: true, versi: true, isi: true },
  });
  const isi1 = v1.isi as unknown as IsiUntuk<'CFIT'>;
  const kat = bacaKategoriCfit({ iq: sCfit.iq, iqTeks: sCfit.iqBerupaBatas ? sCfit.iqTeks : null }, isi1)!.kategori!;
  const ekor = `${AWALAN} kalimat uji ${kode()}.`;
  const isi2 = structuredClone(isi1);
  isi2.kategori.find((x) => x.label === kat.label)!.interpretasi = `${kat.interpretasi} ${ekor}`;
  const simpan = await kirim<{ versi: number }>(admin.api, '/api/hrd/psikotes/tafsir', {
    aksi: 'SIMPAN',
    kode: 'CFIT',
    asal: 'LAYAR',
    isi: isi2,
    dariVersiId: v1.id,
    alasan: `${AWALAN} banding hasil tanpa versi`,
  });
  expect(simpan.versi).toBe(v1.versi + 1);

  await baru.page.goto(`/hrd/results/${idCfit}`);
  const tanpaBanding = await baris(baru.page, 'main');
  const garisVersi = tanpaBanding.find((s) => s.startsWith('Dihitung dengan norma'))!;
  expect(garisVersi, 'baris versi tetap tanpa sebutan tafsir').not.toContain('tafsir versi');
  expect(tanpaBanding.join('\n')).toContain('Bandingkan dengan versi terbaru');
  expect(tanpaBanding.join('\n'), 'tampilan tetap kalimat versi 1').not.toContain(ekor);
  expect(tanpaBanding.join('\n')).toContain(kat.interpretasi.slice(0, 60));

  await baru.page.goto(`/hrd/results/${idCfit}?banding=1`);
  const denganBanding = (await baru.page.locator('main').textContent()) ?? '';
  expect(denganBanding).toContain('Versi saat dihitung');
  expect(denganBanding).toContain('Versi terbaru');
  expect(denganBanding, 'kolom versi terbaru memuat kalimat baru').toContain(ekor);
  expect(denganBanding).toContain(`tafsir versi ${v1.versi + 1}`);
  expect(denganBanding.indexOf(kat.interpretasi.slice(0, 60)), 'kolom versi saat dihitung memuat kalimat lama').toBeLessThan(
    denganBanding.indexOf(ekor),
  );
  const tetap = await prisma.testResult.findUniqueOrThrow({ where: { id: idCfit }, select: { tafsirVersiId: true } });
  expect(tetap.tafsirVersiId, 'perbandingan tidak menyimpan apa pun').toBeNull();
  console.log(`BANDINGKAN — hasil berversi kosong: tombol tampil, kolom versi terbaru = tafsir versi ${v1.versi + 1}, hasil tetap tanpa versi`);
  await baru.page.screenshot({ path: 'uji/hasil/psikotes-banding-hasil-lama.png', fullPage: true });
  await lama.tutup();
  await baru.tutup();
});
