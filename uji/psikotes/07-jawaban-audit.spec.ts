/**
 * Tampilan JAWABAN + hitung ulang audit (M4, 23 Oktober 2026) — ke dev:staging :3200.
 *
 *   UJI_AWALAN="UJI-M4 —" UJI_EMAIL="uji-m4." npx playwright test -c uji/psikotes/playwright.config.ts 07
 *   UJI_AWALAN="UJI-M4 —" UJI_EMAIL="uji-m4." npx tsx uji/f1f2/bersihkan.ts --hapus
 *
 * SATU SESI PER TES (lima kandidat, lima lowongan), dikerjakan lewat API
 * kandidat — jalur yang sama dengan layar, bukan simulasi (simulasi tidak
 * pernah dinilai). Yang diperiksa:
 *   - hitung ulang tiap hasil = COCOK;
 *   - angka per soal di tampilan Jawaban = ringkasan engine (tanpa aturan kedua);
 *   - route Jawaban menolak tanpa login, dan tidak membocorkan benih Kraepelin;
 *   - `/u` tidak memuat apa pun dari tampilan Jawaban;
 *   - tangkapan layar tiap tes berdampingan dengan mockupnya → uji/hasil/tangkap-m4/.
 * Tidak mengirim surat ke orang sungguhan: semua alamat @contoh.test.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser, Page } from '@playwright/test';
import { test, expect, prisma, buatLinkTes, isiProfil, kirim, sesiDari, tokenDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, kode, lolosCv, tambahUser, tindakanBaris } from '../f1f2/bantu';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { soalDariBenih } from '../../src/lib/kraepelin-soal';
import type { DataJawaban } from '../../src/lib/jawaban-audit';

const EMAIL = process.env.UJI_EMAIL ?? 'uji-m4.';
const KELUAR = 'uji/hasil/tangkap-m4';
const TES = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'] as const;
const NAMA_TAB: Record<(typeof TES)[number], RegExp> = { PAPI: /PAPI/, DISC: /DISC/, BELBIN: /Belbin/, KRAEPELIN_KOTAK: /Kraepelin/, CFIT: /CFIT/ };
const MOCKUP: Partial<Record<(typeof TES)[number], string>> = { CFIT: 'Hasil-CFIT-Jawaban.dc.html', KRAEPELIN_KOTAK: 'Hasil-Kraepelin-Jawaban.dc.html' };

async function foto(browser: Browser, berkas: string): Promise<Buffer> {
  const p = await browser.newPage({ viewport: { width: 1360, height: 1000 } });
  await p.goto(pathToFileURL(resolve('docs/mockup/hasil-psikotes', berkas)).href);
  await p.waitForTimeout(800);
  const b = await p.screenshot({ fullPage: true });
  await p.close();
  return b;
}
async function berdampingan(browser: Browser, nama: string, kiri: Buffer | null, kanan: Buffer, catatan: string) {
  const p = await browser.newPage({ viewport: { width: 2800, height: 1000 } });
  const img = (b: Buffer) => `data:image/png;base64,${b.toString('base64')}`;
  await p.setContent(`<!doctype html><body style="margin:0;font:14px system-ui;background:#fff">
    <p style="margin:12px 16px;color:#3f3f46">${catatan}</p>
    <div style="display:flex;gap:24px;align-items:flex-start;padding:0 16px 16px">
      <figure style="margin:0;flex:1"><figcaption style="font-weight:600;margin-bottom:6px">Mockup</figcaption>${
        kiri ? `<img style="width:100%;border:1px solid #e4e4e7" src="${img(kiri)}">` : '<p>(tidak ada mockup — mengikuti gaya CFIT)</p>'
      }</figure>
      <figure style="margin:0;flex:1"><figcaption style="font-weight:600;margin-bottom:6px">Aplikasi</figcaption><img style="width:100%;border:1px solid #e4e4e7" src="${img(kanan)}"></figure>
    </div></body>`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${KELUAR}/${nama}.png`, fullPage: true });
  await p.close();
}

/** Satu lowongan + satu kandidat + satu sesi berisi SATU tes, dikerjakan lewat API kandidat. */
async function kerjakan(admin: Parameters<typeof buatLowongan>[0], anon: Parameters<typeof isiProfil>[0], tes: (typeof TES)[number]) {
  const L = await buatLowongan(admin, { nama: `Jawaban ${tes}`, tes: [tes] });
  const k = await buatKandidat(admin, L.id, `Kandidat ${tes}`, `${EMAIL}${tes.toLowerCase()}.${kode()}@contoh.test`);
  await lolosCv(admin, k);
  const { link } = await buatLinkTes(admin, k);
  const sesiId = await sesiDari(k.id);
  await isiProfil(anon, link!, k.nama, k.email);
  const api = `/api/candidate/${tokenDari(link!)}`;
  const a = await prisma.testAttempt.findFirstOrThrow({
    where: { testSessionId: sesiId },
    select: { id: true, testDefinitionId: true, testDefinition: { select: { config: true } } },
  });
  const soal = await prisma.testItem.findMany({
    where: { testDefinitionId: a.testDefinitionId, isActive: true },
    orderBy: { itemNumber: 'asc' },
    select: { id: true, itemNumber: true, payload: true, options: { orderBy: { displayOrder: 'asc' }, select: { optionKey: true, weight: true } } },
  });
  const jawab = (testItemId: string, answer: unknown, ms = 1200) => kirim(anon, `${api}/attempt/${a.id}/answer`, { testItemId, answer, timeSpentMs: ms });
  await kirim(anon, `${api}/attempt/${a.id}/start`, {});

  if (tes === 'PAPI') for (const s of soal) await jawab(s.id, { choice: s.itemNumber % 3 === 0 ? 'B' : 'A' });
  else if (tes === 'DISC') for (const s of soal) await jawab(s.id, { most: s.itemNumber % 2 ? 'A' : 'B', least: 'D' });
  else if (tes === 'BELBIN') for (const s of soal) await jawab(s.id, { allocations: { A: 4, B: 3, C: 2, D: 1 } });
  else if (tes === 'CFIT') {
    const cfg = a.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] };
    for (const b of cfg.bagian) {
      await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { lanjut: false });
      for (const s of soal.filter((x) => (x.payload as { bagian?: number } | null)?.bagian === b.nomor)) {
        const n = b.jumlahJawaban ?? 1;
        const kunci = s.options.filter((o) => o.weight > 0).map((o) => o.optionKey);
        const bukan = s.options.filter((o) => o.weight <= 0).map((o) => o.optionKey).slice(0, n);
        if (s.itemNumber === 50) continue; // satu soal sengaja tidak dijawab
        // 15, 16, 17: kunci ganda dijawab satu huruf → "kurang 1 huruf".
        const huruf = [15, 16, 17].includes(s.itemNumber) ? kunci.slice(0, 1) : s.itemNumber % 2 === 1 ? kunci : bukan;
        await jawab(s.id, { pilihan: huruf.length === 1 ? huruf[0] : huruf });
      }
      await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { tutup: true });
    }
  } else {
    const { soalSeed } = await prisma.testAttempt.findUniqueOrThrow({ where: { id: a.id }, select: { soalSeed: true } });
    const kotak = soalDariBenih(soalSeed!, soal.length);
    // Sampai soal 120 saja: sisanya "tidak dicapai". Kelipatan 4 PINDAH, kelipatan 9 salah.
    for (const [i, s] of soal.entries()) {
      const n = s.itemNumber;
      if (n > 120) break;
      const suku = kotak[i].kotak.flatMap((baris, b) => baris.filter((_, kk) => kotak[i].tanda[b][kk] === 'B'));
      const kunci = (suku[0] + suku[1]) % 10;
      if (n % 4 === 0) await jawab(s.id, { pindah: true }, 900 + (n % 7) * 200);
      else await jawab(s.id, { angka: n % 9 === 0 ? (kunci + 1) % 10 : kunci }, 900 + (n % 7) * 200);
    }
    // Belum habis soal → tombol kirim baru ada setelah lamanya tes lewat (lihat di bawah).
  }
  if (tes !== 'KRAEPELIN_KOTAK') await kirim(anon, `${api}/attempt/${a.id}/submit`, {});
  return { L, k, sesiId, attemptId: a.id, api };
}

test('Tampilan Jawaban & hitung ulang audit, satu sesi per tes', async ({ admin, anon, browser }) => {
  test.setTimeout(20 * 60_000);
  mkdirSync(KELUAR, { recursive: true });
  const laporan: Record<string, unknown> = {};

  const kerja: Record<string, Awaited<ReturnType<typeof kerjakan>>> = {};
  for (const tes of TES) kerja[tes] = await kerjakan(admin, anon, tes);

  // Kraepelin kotak yang belum menghabiskan soal hanya bisa ditutup waktu habis.
  // Batasnya dipajukan lewat API sesi yang dipakai HRD? Tidak ada — jadi kirim
  // dengan waktu habis sungguhan: tunggu batas tes (8 menit) + kelonggaran.
  const kr = kerja.KRAEPELIN_KOTAK;
  const mulai = await prisma.testAttempt.findUniqueOrThrow({ where: { id: kr.attemptId }, select: { startedAt: true } });
  const sisa = mulai.startedAt!.getTime() + 488_000 - Date.now();
  if (sisa > 0) await new Promise((r) => setTimeout(r, sisa));
  await kirim(anon, `${kr.api}/attempt/${kr.attemptId}/submit`, {});

  for (const tes of TES) {
    await expect
      .poll(() => prisma.testResult.count({ where: { testAttemptId: kerja[tes].attemptId, status: 'CALCULATED' } }), { timeout: 180_000 })
      .toBe(1);
  }

  for (const tes of TES) {
    const r = await prisma.testResult.findUniqueOrThrow({
      where: { testAttemptId: kerja[tes].attemptId },
      select: { id: true, summary: true, testAttempt: { select: { soalSeed: true, _count: { select: { responses: true } } } } },
    });
    const s = r.summary as Record<string, unknown>;

    // Tanpa login: ditolak, tanpa isi.
    const tanpa = await anon.get(`/api/hrd/hasil/${r.id}/jawaban`, { maxRedirects: 0 });
    expect(tanpa.status(), `${tes}: tanpa login`).not.toBe(200);

    const res = await admin.api.get(`/api/hrd/hasil/${r.id}/jawaban`);
    expect(res.status()).toBe(200);
    const teks = await res.text();
    const d = JSON.parse(teks) as DataJawaban;
    expect(d.hitungUlang, `${tes}: hitung ulang`).toEqual({ status: 'COCOK', jumlahJawaban: r.testAttempt._count.responses });
    if (r.testAttempt.soalSeed !== null) expect(teks.includes(String(r.testAttempt.soalSeed)), 'benih tidak ikut').toBe(false);

    const j = d.jawaban;
    const cek: Record<string, [unknown, unknown]> = {};
    if (j.jenis === 'CFIT') {
      cek.benar = [j.soal.filter((x) => x.status === 'BENAR').length, s.benar];
      cek.salah = [j.soal.filter((x) => x.status === 'SALAH').length, s.salah];
      cek.kosong = [j.soal.filter((x) => x.status === 'KOSONG').length, s.kosong];
      cek.kurangHuruf = [j.soal.filter((x) => x.kurangHuruf > 0).length, s.jawabanKurangLengkap];
    } else if (j.jenis === 'KRAEPELIN_KOTAK') {
      cek.benar = [j.soal.filter((x) => x.status === 'BENAR').length, s.benar];
      cek.salah = [j.soal.filter((x) => x.status === 'SALAH').length, s.salah];
      cek.pindah = [j.soal.filter((x) => x.status === 'PINDAH').length, s.jumlahPindah];
      cek.tidakDicapai = [j.soal.filter((x) => x.status === 'TIDAK_DICAPAI').length, (s.jumlahSoal as number) - (s.soalDicapai as number)];
      cek.versiSoal = [j.versiSoal, r.testAttempt.soalSeed! < 0 ? 'v2' : 'v1'];
      cek.segmen = [j.segmen.map((g) => [g.benar, g.salah]), (s.segmen as { benar: number; salah: number }[]).map((g) => [g.benar, g.salah])];
    } else if (j.jenis === 'PAPI') {
      const f = s.factors as { dimension: string; score: number }[];
      cek.perFaktor = [f.map((x) => j.soal.filter((q) => q.faktorPoin === x.dimension).length), f.map((x) => x.score)];
    } else if (j.jenis === 'DISC') {
      const p = s.profile as { dimension: string; graphI: { raw: number }; graphII: { raw: number } }[];
      cek.line1 = [p.map((x) => j.blok.flatMap((b) => b.poin).filter((q) => q.line === 1 && q.dimensi === x.dimension).length), p.map((x) => x.graphI.raw)];
      cek.line2 = [p.map((x) => j.blok.flatMap((b) => b.poin).filter((q) => q.line === 2 && q.dimensi === x.dimension).length), p.map((x) => x.graphII.raw)];
    } else if (j.jenis === 'BELBIN') {
      cek.perPeran = [j.peran.map((p) => j.soal.reduce((a, q) => a + q.pernyataan.filter((x) => x.peran === p.kode).reduce((m, x) => m + x.poin, 0), 0)), j.peran.map((p) => p.total)];
    }
    for (const [nama, [dapat, harap]] of Object.entries(cek)) expect(dapat, `${tes}: ${nama} di Jawaban = ringkasan engine`).toEqual(harap);
    laporan[tes] = { hasil: r.id, hitungUlang: d.hitungUlang, cek: Object.fromEntries(Object.entries(cek).map(([k, [a]]) => [k, a])) };
  }

  // ---------------- layar: Tinjau hasil → saklar Jawaban, satu tes per kandidat ----------------
  const page: Page = admin.page;
  await page.setViewportSize({ width: 1360, height: 1000 });
  for (const tes of TES) {
    const { L, k } = kerja[tes];
    await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${L.id}`);
    await tindakanBaris(page, k.nama, /Tinjau hasil/);
    const dlg = page.getByRole('dialog', { name: 'Hasil psikotes' });
    await dlg.waitFor();
    await dlg.getByRole('tab', { name: NAMA_TAB[tes] }).first().click();
    // Bilah satu baris (M3c): "Dihitung ulang: cocok", kalimat lengkapnya di tooltip.
    const status = dlg.getByText('Dihitung ulang: cocok', { exact: true });
    await expect(status).toBeVisible({ timeout: 60_000 });
    await expect(status).toHaveAttribute('title', /Dihitung ulang dari \d+ (jawaban|soal tersimpan): cocok/);
    const ringkas = await dlg.screenshot();
    if (tes === 'CFIT') {
      await dlg.getByRole('button', { name: /Lihat 3 soal ini/ }).click();
      await expect(dlg.getByRole('button', { name: /Kunci ganda kurang huruf/ })).toHaveAttribute('aria-pressed', 'true');
    } else if (tes === 'PAPI') {
      await dlg.locator('button[title^="Lihat soal yang menyumbang poin"]').first().click();
    } else {
      await dlg.getByRole('group', { name: 'Tampilan hasil tes' }).getByRole('button', { name: 'Jawaban' }).click();
    }
    await expect(dlg.getByText('Hanya untuk HRD. Jawaban mentah tidak ikut terkirim ke user.')).toBeVisible();
    await expect(dlg.getByText(/Membaca jawaban dan soalnya/)).toHaveCount(0, { timeout: 60_000 });
    if (tes === 'KRAEPELIN_KOTAK') await dlg.getByRole('button', { name: /^Soal \d+, Salah$/ }).first().click();
    await page.waitForTimeout(1500);
    const tampil = await dlg.screenshot();
    writeFileSync(`${KELUAR}/${tes}-ringkasan.png`, ringkas);
    const m = MOCKUP[tes];
    await berdampingan(browser, `${tes}-jawaban`, m ? await foto(browser, m) : null, tampil, `${tes} — tampilan Jawaban di jendela Tinjau hasil`);
    const isi = (await dlg.textContent()) ?? '';
    expect(isi).not.toMatch(/Unhandled Runtime Error|Application error/);
    await page.keyboard.press('Escape');
  }

  // Halaman hasil per tes & /u: spek 08 (memakai sesi CFIT yang dibuat di sini).

  writeFileSync('uji/hasil/jawaban-audit.json', JSON.stringify(laporan, null, 2));
  console.log(JSON.stringify(laporan, null, 2));
});
