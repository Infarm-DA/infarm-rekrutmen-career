/**
 * Lembar hitung manual `docs/lembar-hitung/` dicocokkan dengan aplikasi
 * (23 Oktober 2026), sesudah tafsir berversi — ke dev:staging :3200.
 *
 * Satu kandidat mengerjakan KELIMA tes lewat API kandidat (jalur yang sama
 * dengan layar), dengan pola jawaban persis seperti di lembar:
 *   PAPI   nomor 1–90 pilih A
 *   DISC   Paling = A, Kurang = D
 *   Belbin A 4 · B 3 · C 2 · D 1
 *   Kraepelin kotak  sampai soal 124 merata 470 detik; kelipatan 4 PINDAH,
 *                    kelipatan 9 (bukan penanda) salah; tunggu waktu habis 480 detik
 *   CFIT   ganjil = kunci (bagian 2 dua huruf, KECUALI soal 15 satu huruf),
 *          genap = bukan kunci
 *
 * Angka yang DIHARAPKAN ditulis dari lembar, bukan dihitung ulang di sini.
 * Kalimat tafsir yang diharapkan dibaca dari BERKAS repo (sumber lembar),
 * bukan dari database — jadi yang diuji sekaligus "versi tafsir berlaku =
 * berkas". Kalimatnya dicari di halaman hasil HRD, Tinjau hasil, dan /u.
 *
 * Laporan per tes (sama / beda) ditulis ke `uji/hasil/lembar-hitung.json`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { test, expect, prisma, buatLinkTes, isiProfil, kirim, sesiDari, tokenDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, bukaLamaran, kode, lolosCv, tambahUser, tindakanBaris } from '../f1f2/bantu';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { soalDariBenih } from '../../src/lib/kraepelin-soal';
import { SPEK_TAFSIR, bacaBerkasTafsir, type IsiUntuk, type KodeTafsir } from '../../src/lib/tafsir';
import { bacaLembarPapi } from '../../scripts/_papi-lembar';

const EMAIL = process.env.UJI_EMAIL ?? 'uji-psikotes.';
const rapi = (s: string) => s.replace(/\s+/g, ' ').trim();
const tunggu = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
/**
 * `LEMBAR_TES=PAPI,BELBIN` menjalankan sebagian tes saja (12 November 2026) —
 * supaya satu putaran tetap di bawah 10 menit. Bawaan: kelima tes. Kode TEST,
 * bukan kode tafsir (KRAEPELIN_KOTAK, bukan KRAEPELIN).
 */
const SEMUA = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'];
const PILIHAN = (process.env.LEMBAR_TES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const DIPILIH = PILIHAN.length ? SEMUA.filter((c) => PILIHAN.includes(c)) : SEMUA;
const tafsirDari = (c: string) => (c === 'KRAEPELIN_KOTAK' ? 'KRAEPELIN' : c);
const DIPILIH_TAFSIR = DIPILIH.map(tafsirDari);
const ikut = (c: string) => DIPILIH.includes(c);

function berkas<K extends KodeTafsir>(k: K): IsiUntuk<K> {
  const teks: Record<string, string> = {};
  for (const b of SPEK_TAFSIR[k].berkas) teks[b.id] = readFileSync(b.path, 'utf8');
  const h = bacaBerkasTafsir(k, teks);
  if (!h.isi) throw new Error(`berkas ${k} tidak terbaca: ${h.masalah.join('; ')}`);
  return h.isi as IsiUntuk<K>;
}

type Cek = { judul: string; ok: boolean; dapat?: unknown; harap?: unknown };
const laporan: Record<string, Cek[]> = { PAPI: [], DISC: [], BELBIN: [], KRAEPELIN: [], CFIT: [] };
function cek(tes: string, judul: string, dapat: unknown, harap: unknown) {
  // Tanpa memandang urutan kunci: JSONB menyusun ulang kunci objek.
  const ok = isDeepStrictEqual(dapat, harap);
  laporan[tes].push(ok ? { judul, ok } : { judul, ok, dapat, harap });
}
function cekTeks(tes: string, layar: string, teksLayar: string, kalimat: string[]) {
  const t = rapi(teksLayar);
  for (const k of kalimat) {
    const ada = t.includes(rapi(k));
    laporan[tes].push(ada ? { judul: `${layar}: "${rapi(k).slice(0, 60)}…"`, ok: true } : { judul: `${layar}: kalimat tidak ditemukan`, ok: false, harap: k });
  }
}

test('Lembar hitung kelima tes = aplikasi, termasuk kalimat tafsir', async ({ admin, anon }) => {
  test.setTimeout(25 * 60_000);
  const L = await buatLowongan(admin, { nama: 'Lembar hitung', tes: DIPILIH });
  const emailU = `${EMAIL}user.${kode()}@contoh.test`;
  const user = await tambahUser(admin, L.id, 'Lembar', emailU, { terimaPsikotes: true });
  const k = await buatKandidat(admin, L.id, 'Kandidat lembar', `${EMAIL}${kode()}@contoh.test`);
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
  expect(attempts.map((a) => a.testDefinition.code).sort()).toEqual([...DIPILIH].sort());

  // Kraepelin DIKERJAKAN TERAKHIR walau urutannya di tengah: delapan menit
  // penuhnya ditunggu sekali saja. Server tidak memeriksa urutan antar-tes.
  const urut = [...attempts.filter((a) => a.testDefinition.code !== 'KRAEPELIN_KOTAK'), ...attempts.filter((a) => a.testDefinition.code === 'KRAEPELIN_KOTAK')];
  for (const a of urut) {
    const kodeTes = a.testDefinition.code;
    const soal = await prisma.testItem.findMany({
      where: { testDefinitionId: a.testDefinitionId },
      orderBy: { itemNumber: 'asc' },
      select: { id: true, itemNumber: true, payload: true, options: { orderBy: { displayOrder: 'asc' }, select: { optionKey: true, weight: true } } },
    });
    const jawab = (testItemId: string, answer: unknown) => kirim(anon, `${api}/attempt/${a.id}/answer`, { testItemId, answer, timeSpentMs: 400 });
    await kirim(anon, `${api}/attempt/${a.id}/start`, {});

    if (kodeTes === 'PAPI') for (const s of soal) await jawab(s.id, { choice: 'A' });
    else if (kodeTes === 'DISC') for (const s of soal) await jawab(s.id, { most: 'A', least: 'D' });
    else if (kodeTes === 'BELBIN') for (const s of soal) await jawab(s.id, { allocations: { A: 4, B: 3, C: 2, D: 1 } });
    else if (kodeTes === 'CFIT') {
      const cfg = a.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] };
      for (const b of cfg.bagian) {
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { lanjut: false });
        for (const s of soal.filter((x) => (x.payload as { bagian?: number } | null)?.bagian === b.nomor)) {
          const n = b.jumlahJawaban ?? 1;
          const kunci = s.options.filter((o) => o.weight > 0).map((o) => o.optionKey);
          const bukan = s.options.filter((o) => o.weight <= 0).map((o) => o.optionKey).slice(0, n);
          const huruf = s.itemNumber === 15 ? kunci.slice(0, 1) : s.itemNumber % 2 === 1 ? kunci : bukan;
          await jawab(s.id, { pilihan: n === 1 ? huruf[0] : huruf });
        }
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { tutup: true });
      }
    } else if (kodeTes === 'KRAEPELIN_KOTAK') {
      const t0 = Date.now();
      const { soalSeed } = await prisma.testAttempt.findUniqueOrThrow({ where: { id: a.id }, select: { soalSeed: true } });
      expect(soalSeed, 'benih diberikan saat Mulai').not.toBeNull();
      const kotak = soalDariBenih(soalSeed!, soal.length);
      for (const [i, s] of soal.entries()) {
        const n = s.itemNumber;
        if (n > 124) break;
        await tunggu(t0 + Math.round((n * 470_000) / 124) - Date.now());
        const suku = kotak[i].kotak.flatMap((baris, b) => baris.filter((_, kk) => kotak[i].tanda[b][kk] === 'B'));
        const kunci = (suku[0] + suku[1]) % 10;
        if (n % 4 === 0) await jawab(s.id, { pindah: true });
        else await jawab(s.id, { angka: n % 9 === 0 ? (kunci + 1) % 10 : kunci });
      }
      // Waktu habis (480 detik) + kelonggaran tombol kirim 5 detik.
      await tunggu(t0 + 488_000 - Date.now());
    }
    await kirim(anon, `${api}/attempt/${a.id}/submit`, {});
  }

  await expect
    .poll(() => prisma.testResult.count({ where: { testAttempt: { testSessionId: sesiId }, status: 'CALCULATED' } }), { timeout: 240_000 })
    .toBe(DIPILIH.length);
  const hasil = await prisma.testResult.findMany({
    where: { testAttempt: { testSessionId: sesiId } },
    select: { id: true, summary: true, warnings: true, tafsirVersiId: true, testAttempt: { select: { testDefinition: { select: { code: true } } } } },
  });
  const dari = (c: string) => hasil.find((h) => h.testAttempt.testDefinition.code === c)!;

  // ---------------- angka (summary) vs lembar ----------------
  const tafsirFile = { PAPI: berkas('PAPI'), DISC: berkas('DISC'), BELBIN: berkas('BELBIN'), KRAEPELIN: berkas('KRAEPELIN'), CFIT: berkas('CFIT') };
  const kalimat: Record<string, string[]> = {};

  // PAPI
  if (ikut('PAPI')) {
    const sp = dari('PAPI').summary as { factors: { dimension: string; score: number; deskripsi: string[] }[] };
    const skorPapi = Object.fromEntries(sp.factors.map((f) => [f.dimension, f.score]));
    cek('PAPI', 'skor 20 faktor', skorPapi, { A: 1, N: 0, G: 9, C: 1, D: 2, R: 3, T: 7, V: 4, W: 8, F: 8, L: 7, P: 3, I: 7, S: 5, B: 4, O: 5, X: 3, E: 0, K: 7, Z: 6 });
    cek('PAPI', 'jumlah skor', sp.factors.reduce((a, f) => a + f.score, 0), 90);
    const lembarPapi = bacaLembarPapi();
    for (const f of sp.factors) {
      const r = lembarPapi.find((x) => x.faktor === f.dimension && f.score >= x.min && f.score <= x.max)!;
      cek('PAPI', `butir ${f.dimension}${f.score} = lembar HRD (${r.min}–${r.max})`, f.deskripsi, r.butir);
    }
    kalimat.PAPI = lembarPapi.filter((x) => ['A', 'W'].includes(x.faktor) && x.min <= skorPapi[x.faktor] && skorPapi[x.faktor] <= x.max).flatMap((x) => x.butir);
  }

  // DISC
  if (ikut('DISC')) {
    type Line = { profileNumber: number | null; scores: Record<string, number | null>; personality: string | null };
    const sd = dari('DISC').summary as { maskPublicSelf: Line; corePrivateSelf: Line; mirrorPerceivedSelf: Line; deskripsiKepribadian: string | null; profile: { dimension: string; graphI: { raw: number }; graphII: { raw: number }; graphIII: { raw: number } }[] };
    cek('DISC', 'tally Paling D I S C', sd.profile.map((p) => p.graphI.raw), [5, 3, 6, 4]);
    cek('DISC', 'tally Kurang D I S C', sd.profile.map((p) => p.graphII.raw), [6, 0, 4, 8]);
    cek('DISC', 'selisih D I S C', sd.profile.map((p) => p.graphIII.raw), [-1, 3, 2, -4]);
    cek('DISC', 'Line 1 skor standar', sd.maskPublicSelf.scores, { D: -1.3, I: -1.3, S: 1, C: 0.5 });
    cek('DISC', 'Line 2 skor standar', sd.corePrivateSelf.scores, { D: 0, I: 7, S: 2.5, C: -1.3 });
    cek('DISC', 'Line 3 skor standar', sd.mirrorPerceivedSelf.scores, { D: -0.25, I: 3, S: 2, C: -0.5 });
    cek('DISC', 'No Profil Line 1 · 2 · 3', [sd.maskPublicSelf.profileNumber, sd.corePrivateSelf.profileNumber, sd.mirrorPerceivedSelf.profileNumber], [17, 25, 25]);
    const p17 = tafsirFile.DISC.profil.find((p) => p.nomor === 17)!;
    const p25 = tafsirFile.DISC.profil.find((p) => p.nomor === 25)!;
    cek('DISC', 'nama profil 17 · 25 = berkas', [sd.maskPublicSelf.personality, sd.mirrorPerceivedSelf.personality], [p17.personality, p25.personality]);
    cek('DISC', 'deskripsi kepribadian = profil 25 berkas', sd.deskripsiKepribadian, p25.deskripsi);
    kalimat.DISC = [p17.personality, p25.personality, p25.deskripsi!];
  }

  // Belbin
  if (ikut('BELBIN')) {
    const sb = dari('BELBIN').summary as { totalPoin: number; roles: { dimension: string; total: number; rank: number | null }[]; topRoles: { dimension: string; name: string; strengths: string[]; weaknesses: string[] }[] };
    cek('BELBIN', 'total poin', sb.totalPoin, 70);
    cek('BELBIN', 'peringkat & total', sb.roles.map((r) => `${r.rank}:${r.dimension}=${r.total}`), ['1:TW=12', '2:IM=10', '3:SP=9', '4:ME=8', '5:PL=7', '6:RI=7', '7:CO=6', '8:SH=6', '9:CF=5']);
    for (const t of sb.topRoles) {
      const r = tafsirFile.BELBIN.peran.find((p) => p.kode === t.dimension)!;
      cek('BELBIN', `${t.dimension} kelebihan & kekurangan = berkas`, [t.name, t.strengths, t.weaknesses], [r.nama, r.kelebihan, r.kekurangan]);
    }
    kalimat.BELBIN = sb.topRoles.flatMap((t) => {
      const r = tafsirFile.BELBIN.peran.find((p) => p.kode === t.dimension)!;
      return [r.nama, ...r.kelebihan, ...r.kekurangan];
    });
  }

  // Kraepelin
  if (ikut('KRAEPELIN_KOTAK')) {
    const sk = dari('KRAEPELIN_KOTAK').summary as Record<string, unknown>;
    cek('KRAEPELIN', 'dicapai · pindah · terjawab', [sk.soalDicapai, sk.jumlahPindah, sk.dikerjakan], [124, 31, 93]);
    cek('KRAEPELIN', 'benar · salah', [sk.benar, sk.salah], [83, 10]);
    cek('KRAEPELIN', 'waktu habis → 480 detik, seharusnya pindah 31', [sk.kehabisanSoal, sk.waktuPengerjaanDetik, sk.penandaSeharusnya], [false, 480, 31]);
    cek('KRAEPELIN', 'kekurangan · kelebihan pindah', [sk.kekuranganPindah, sk.kelebihanPindah], [0, 0]);
    cek('KRAEPELIN', 'benar & salah dinilai', [sk.benarDinilai, sk.salahDinilai], [83, 10]);
    cek('KRAEPELIN', 'Kecepatan · Ketelitian', [sk.skorKecepatan, sk.skorKetelitian], [4, 2]);
    const kombi = tafsirFile.KRAEPELIN.kombinasi.find((x) => x.ketelitian === 2 && x.kecepatan === 4)!;
    cek('KRAEPELIN', 'judul kombinasi 2 × 4 (lembar)', kombi.judul, 'Kecepatan Rata-rata, Ceroboh — Tempo Standar, Rawan Salah');
    kalimat.KRAEPELIN = [kombi.judul, kombi.profilUmum, kombi.polaKerja, kombi.implikasi, kombi.rekomendasi];
  }

  // CFIT
  if (ikut('CFIT')) {
    const sc = dari('CFIT').summary as { benar: number; iq: number | null; jawabanKurangLengkap: number; bagian: { nomor: number; benar: number }[] };
    cek('CFIT', 'benar per bagian', sc.bagian.map((b) => b.benar), [7, 6, 6, 5]);
    cek('CFIT', 'jumlah benar · IQ', [sc.benar, sc.iq], [24, 106]);
    cek('CFIT', 'jawaban kurang lengkap (soal 15)', sc.jawabanKurangLengkap, 1);
    const kat = tafsirFile.CFIT.kategori.find((x) => x.batasBawah === 90)!;
    cek('CFIT', 'kategori 106 (lembar: Average / Rata-Rata)', kat.label, 'Average / Rata-Rata');
    kalimat.CFIT = [kat.label, kat.interpretasi, '106/90'];
  }

  // Versi tafsir yang tercatat di hasil = versi berlaku (yang isinya = berkas).
  for (const c of DIPILIH) {
    const tk = c === 'KRAEPELIN_KOTAK' ? 'KRAEPELIN' : c;
    const aktif = await prisma.tafsirVersi.findFirst({ where: { aktif: true, testDefinition: { code: c } }, select: { id: true, isi: true } });
    cek(tk, 'hasil mencatat versi tafsir berlaku', dari(c).tafsirVersiId, aktif?.id ?? null);
    cek(tk, 'isi versi berlaku = berkas repo', aktif?.isi, tafsirFile[tk as KodeTafsir]);
  }

  // ---------------- kalimat di layar ----------------
  for (const c of DIPILIH) {
    const tk = c === 'KRAEPELIN_KOTAK' ? 'KRAEPELIN' : c;
    const p = await admin.page.context().newPage();
    await p.goto(`/hrd/results/${dari(c).id}`);
    const t = (await p.locator('body').textContent()) ?? '';
    expect(t).not.toMatch(/Unhandled Runtime Error|Application error/);
    cekTeks(tk, 'halaman hasil HRD', t, kalimat[tk]);
    await p.close();
  }

  await bukaLamaran(admin.page, 'PSIKOTES', L.id);
  await tindakanBaris(admin.page, k.nama, 'Tinjau hasil');
  const dlg = admin.page.getByRole('dialog', { name: 'Hasil psikotes' });
  for (const [tk, pola] of [['PAPI', /PAPI/], ['DISC', /DISC/], ['BELBIN', /Belbin/], ['KRAEPELIN', /Kraepelin/], ['CFIT', /CFIT/]] as const) {
    if (!DIPILIH_TAFSIR.includes(tk)) continue;
    await dlg.getByRole('tab', { name: pola }).first().click();
    await tunggu(800);
    cekTeks(tk, 'Tinjau hasil', (await dlg.textContent()) ?? '', kalimat[tk]);
  }
  await admin.page.keyboard.press('Escape');

  await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [user.id] });
  await expect.poll(() => prisma.hasilTerkirim.count({ where: { resultLink: { testSessionId: sesiId } } }), { timeout: 60_000 }).toBe(DIPILIH.length);
  const tl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { tokenId: true } });
  const u = await admin.page.context().browser()!.newPage();
  await u.goto(new URL(rebuildResultLink(tl.tokenId)).pathname);
  const tu = (await u.locator('body').textContent()) ?? '';
  for (const tk of DIPILIH_TAFSIR) cekTeks(tk, '/u', tu, kalimat[tk]);
  await u.close();

  const ringkas = Object.fromEntries(
    Object.entries(laporan).filter(([tes]) => DIPILIH_TAFSIR.includes(tes)).map(([tes, d]) => [tes, { hasil: d.every((x) => x.ok) ? 'SAMA' : 'BEDA', diperiksa: d.length, beda: d.filter((x) => !x.ok) }]),
  );
  writeFileSync(`uji/hasil/lembar-hitung${PILIHAN.length ? '-' + DIPILIH.join('-').toLowerCase() : ''}.json`, JSON.stringify({ sesiId, ringkas, rinci: laporan }, null, 2));
  console.log(JSON.stringify(Object.fromEntries(Object.entries(ringkas).map(([t, r]) => [t, `${r.hasil} (${r.diperiksa} pemeriksaan)`])), null, 2));
  for (const [tes, r] of Object.entries(ringkas)) expect(r.beda, `${tes} berbeda dari lembar`).toEqual([]);
});
