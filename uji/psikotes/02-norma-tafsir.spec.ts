/**
 * Norma & tafsir berversi (1 November 2026) — ke dev:staging :3200.
 *
 * Satu kandidat mengerjakan DISC + CFIT, hasilnya dikirim ke user (beku). Lalu:
 *  - (c) BANDINGKAN kalimat CFIT baru sebelum menyimpan → hasil itu terhitung berubah;
 *  - (a) SIMPAN → hasil lama tetap versi 1 (HRD & /u), kolom "versi terbaru" menampilkan yang baru;
 *  - non-admin: route 403, halaman baca-saja;
 *  - aturan DISC: yang membuat kombinasi kehilangan profil DITOLAK; menukar urutan dua
 *    aturan berpasangan DITERIMA (asal UBAH_ATURAN); kalimat profil diubah;
 *  - (b) hitung ulang CFIT tanpa "perbarui terkirim" → /u tetap lama; DISC dengan
 *    "perbarui terkirim" → /u ikut berubah.
 * Versi tafsir & catatan yang dibuat di sini DIBUANG pembersih
 * (`uji/f1f2/bersihkan.ts --hapus`, awalan "UJI-PSIKOTES —").
 */
import { test, expect, prisma, buatLinkTes, ditolak, isiProfil, kirim, sesiDari, tokenDari } from '../bantu/uji';
import { buatKandidat, buatLowongan, kode, lolosCv, tambahUser } from '../f1f2/bantu';
import { AWALAN } from '../f1f2/snapshot';
import { rebuildResultLink } from '../../src/lib/hasil-token';
import { bacaKategoriCfit } from '../../src/lib/cfit-kategori';
import type { IsiUntuk } from '../../src/lib/tafsir';

const EMAIL = process.env.UJI_EMAIL ?? 'uji-psikotes.';
const hariIni = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

async function tafsirAktif<K extends 'CFIT' | 'DISC'>(kodeTes: K) {
  const v = await prisma.tafsirVersi.findFirstOrThrow({
    where: { aktif: true, testDefinition: { code: kodeTes } },
    select: { id: true, versi: true, isi: true },
  });
  return { ...v, isi: v.isi as unknown as IsiUntuk<K> };
}

async function hitungUlang(api: Parameters<typeof kirim>[0], kodeTes: string, perbaruiTerkirim: boolean) {
  const m = await kirim<{ jalanId: string; sasaran: number }>(api, '/api/hrd/psikotes/norma', {
    aksi: 'MULAI_HITUNG_ULANG',
    kode: kodeTes,
    dari: hariIni(),
    sampai: hariIni(),
    perbaruiTerkirim,
  });
  let setelahId: string | null = null;
  for (let i = 0; i < 50; i++) {
    const r: { selesai: boolean; setelahId: string | null; gagal: string[] } = await kirim(api, '/api/hrd/psikotes/norma', {
      aksi: 'HITUNG_ULANG',
      kode: kodeTes,
      jalanId: m.jalanId,
      setelahId,
    });
    expect(r.gagal, 'tidak ada yang gagal dihitung').toEqual([]);
    setelahId = r.setelahId;
    if (r.selesai) break;
  }
  return m;
}

test('Norma & tafsir: kalimat CFIT, aturan DISC, tiga pilihan penerapan', async ({ admin, hrd1, anon }) => {
  // ---------- data: satu kandidat DISC + CFIT, hasil dikirim ke user ----------
  const L = await buatLowongan(admin, { nama: 'Tafsir', tes: ['DISC', 'CFIT'] });
  const emailU = `${EMAIL}user.${kode()}@contoh.test`;
  const user = await tambahUser(admin, L.id, 'Tafsir', emailU, { terimaPsikotes: true });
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
      // Lembar hitung docs/lembar-hitung/disc.md: Paling = A, Kurang = D → profil 17 · 25 · 25.
      for (const s of soal) await jawab(s.id, { most: 'A', least: 'D' });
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
  await expect
    .poll(() => prisma.testResult.count({ where: { testAttempt: { testSessionId: sesiId }, status: 'CALCULATED' } }), { timeout: 180_000 })
    .toBe(2);
  const hasilOf = async (kodeTes: string) =>
    prisma.testResult.findFirstOrThrow({
      where: { testAttempt: { testSessionId: sesiId, testDefinition: { code: kodeTes } } },
      select: { id: true, summary: true, tafsirVersiId: true },
    });
  const cfit1 = await tafsirAktif('CFIT');
  const disc1 = await tafsirAktif('DISC');
  expect((await hasilOf('CFIT')).tafsirVersiId, 'hasil baru mencatat versi tafsir berlaku').toBe(cfit1.id);
  expect((await hasilOf('DISC')).tafsirVersiId).toBe(disc1.id);

  await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [user.id] });
  await expect.poll(() => prisma.hasilTerkirim.count({ where: { resultLink: { testSessionId: sesiId } } }), { timeout: 30_000 }).toBe(2);
  const tl = await prisma.resultLink.findFirstOrThrow({ where: { testSessionId: sesiId }, select: { tokenId: true } });
  const alamatU = new URL(rebuildResultLink(tl.tokenId)).pathname;
  const teksU = async () => {
    const p = await admin.page.context().browser()!.newPage();
    await p.goto(alamatU);
    const t = (await p.locator('body').textContent()) ?? '';
    await p.close();
    return t;
  };
  const teksHrd = async (url: string) => {
    const p = await admin.page.context().newPage();
    await p.goto(url);
    const t = (await p.locator('body').textContent()) ?? '';
    await p.close();
    return t;
  };

  // ---------- CFIT: kalimat kategori kandidat ini ----------
  const sCfit = (await hasilOf('CFIT')).summary as { iq: number | null; iqTeks: string | null; iqBerupaBatas?: boolean };
  const kat = bacaKategoriCfit({ iq: sCfit.iq, iqTeks: sCfit.iqBerupaBatas ? sCfit.iqTeks : null }, cfit1.isi)!.kategori!;
  const lama = kat.interpretasi;
  const baru = `${lama} ${AWALAN} kalimat uji ${kode()}.`;
  const isiBaru = structuredClone(cfit1.isi);
  isiBaru.kategori.find((x) => x.label === kat.label)!.interpretasi = baru;

  // (c) sebelum menyimpan: hasil ini terhitung berubah, dengan contoh lama vs baru.
  const banding = await kirim<{ berubah: number; berubahTerkirim: number; contoh: { resultId: string }[] }>(admin.api, '/api/hrd/psikotes/tafsir', {
    aksi: 'BANDINGKAN',
    kode: 'CFIT',
    asal: 'LAYAR',
    isi: isiBaru,
    dari: hariIni(),
    sampai: hariIni(),
  });
  expect(banding.berubah).toBeGreaterThanOrEqual(1);
  expect(banding.berubahTerkirim).toBeGreaterThanOrEqual(1);
  expect(banding.contoh.map((c) => c.resultId)).toContain((await hasilOf('CFIT')).id);

  // Kalimat kosong DITOLAK.
  const kosong = structuredClone(cfit1.isi);
  kosong.kategori[0].interpretasi = ' ';
  const tolakKosong = await ditolak(admin.api, '/api/hrd/psikotes/tafsir', {
    aksi: 'SIMPAN', kode: 'CFIT', asal: 'LAYAR', isi: kosong, dariVersiId: cfit1.id, alasan: `${AWALAN} kalimat kosong`,
  }, [400]);
  expect(tolakKosong.teks).toContain('interpretasi kosong');

  // Non-admin: route 403, halaman baca-saja.
  await ditolak(hrd1.api, '/api/hrd/psikotes/tafsir', { aksi: 'SIMPAN', kode: 'CFIT', asal: 'LAYAR', isi: isiBaru, dariVersiId: cfit1.id, alasan: `${AWALAN} bukan admin` }, [403]);
  {
    const p = await hrd1.page.context().newPage();
    await p.goto('/hrd/psikotes/norma/cfit?tab=tafsir');
    await expect(p.getByText(/Hanya admin yang bisa mengubah norma, kalimat tafsir/)).toBeVisible();
    await p.close();
  }

  // (a) simpan: hanya hasil sesudahnya. Hasil lama tetap versi 1 di HRD & /u.
  const simpan = await kirim<{ versi: number; asal: string }>(admin.api, '/api/hrd/psikotes/tafsir', {
    aksi: 'SIMPAN', kode: 'CFIT', asal: 'LAYAR', isi: isiBaru, dariVersiId: cfit1.id,
    alasan: `${AWALAN} kalimat CFIT baru`, ditinjauNama: 'Dr. Uji Psikolog', ditinjauPada: hariIni(),
  });
  expect(simpan.versi).toBe(cfit1.versi + 1);
  expect(simpan.asal).toBe('UBAH_KALIMAT');
  const cfit2 = await tafsirAktif('CFIT');
  expect((await hasilOf('CFIT')).tafsirVersiId, '(a) hasil lama tidak disentuh').toBe(cfit1.id);
  const idCfit = (await hasilOf('CFIT')).id;
  let hrdTeks = await teksHrd(`/hrd/results/${idCfit}`);
  expect(hrdTeks).toContain(lama.slice(0, 50));
  expect(hrdTeks).not.toContain(baru.slice(-30));
  expect(hrdTeks).toContain(`tafsir versi ${cfit1.versi}`);
  expect(hrdTeks).toContain('Bandingkan dengan versi terbaru');
  hrdTeks = await teksHrd(`/hrd/results/${idCfit}?banding=1`);
  expect(hrdTeks, '(c) kolom versi terbaru menampilkan kalimat baru').toContain(baru.slice(-30));
  expect(hrdTeks).toContain('Versi saat dihitung');
  let u = await teksU();
  expect(u, '/u tetap kalimat versi saat dikirim').not.toContain(baru.slice(-30));
  expect(u).toContain(lama.slice(0, 50));

  // ---------- DISC: aturan ----------
  const vektor = await kirim<{ vektor: unknown[] }>(admin.api, '/api/hrd/psikotes/tafsir', { aksi: 'KOMBINASI_DISC' });
  expect(vektor.vektor.length).toBeGreaterThan(100);

  const hilang = structuredClone(disc1.isi);
  hilang.aturan[0].signs.C = '<=0';
  const tolak = await ditolak(admin.api, '/api/hrd/psikotes/tafsir', {
    aksi: 'SIMPAN', kode: 'DISC', asal: 'LAYAR', isi: hilang, dariVersiId: disc1.id, alasan: `${AWALAN} aturan yang menghilangkan profil`,
  }, [400]);
  expect(tolak.teks).toContain('TANPA profil');

  const tanda = (a: (typeof disc1.isi.aturan)[number]) => ['D', 'I', 'S', 'C'].map((d) => a.signs[d]).join('');
  const pasangan = disc1.isi.aturan.flatMap((a, i) =>
    disc1.isi.aturan
      .slice(i + 1)
      .filter((b) => tanda(a) === tanda(b) && a.order.length === 1 && b.order.length === 1 && a.order[0][0] === b.order[0][1] && a.order[0][1] === b.order[0][0])
      .map((b) => [a.nomor, b.nomor] as const),
  )[0];
  expect(pasangan, 'ada dua aturan berurutan berlawanan').toBeTruthy();
  const tukar = structuredClone(disc1.isi);
  const [x, y] = [tukar.aturan[pasangan[0] - 1], tukar.aturan[pasangan[1] - 1]];
  [x.order, y.order] = [y.order, x.order];
  const sAturan = await kirim<{ asal: string }>(admin.api, '/api/hrd/psikotes/tafsir', {
    aksi: 'SIMPAN', kode: 'DISC', asal: 'LAYAR', isi: tukar, dariVersiId: disc1.id, alasan: `${AWALAN} tukar urutan aturan ${pasangan.join(' & ')}`,
  });
  expect(sAturan.asal).toBe('UBAH_ATURAN');

  // Kalimat profil yang dipakai kandidat ini (Line 3 → profil 25).
  const disc2 = await tafsirAktif('DISC');
  const sDisc = (await hasilOf('DISC')).summary as { mirrorPerceivedSelf: { profileNumber: number } };
  const noProfil = sDisc.mirrorPerceivedSelf.profileNumber;
  const isiDisc3 = structuredClone(disc2.isi);
  const pf = isiDisc3.profil.find((p) => p.nomor === noProfil)!;
  const deskBaru = `${pf.deskripsi} ${AWALAN} deskripsi uji ${kode()}.`;
  pf.deskripsi = deskBaru;
  const sProfil = await kirim<{ asal: string }>(admin.api, '/api/hrd/psikotes/tafsir', {
    aksi: 'SIMPAN', kode: 'DISC', asal: 'LAYAR', isi: isiDisc3, dariVersiId: disc2.id, alasan: `${AWALAN} deskripsi profil ${noProfil}`,
  });
  expect(sProfil.asal).toBe('UBAH_KALIMAT');
  const disc3 = await tafsirAktif('DISC');

  // ---------- (b) hitung ulang rentang hari ini ----------
  // CFIT, salinan user TETAP BEKU.
  await hitungUlang(admin.api, 'CFIT', false);
  expect((await hasilOf('CFIT')).tafsirVersiId).toBe(cfit2.id);
  const bekuCfit = await prisma.hasilTerkirim.findFirstOrThrow({ where: { testResultId: idCfit }, select: { tafsirVersiId: true, sumber: true } });
  expect(bekuCfit.tafsirVersiId, 'salinan user tetap versi saat dikirim').toBe(cfit1.id);
  expect(await teksHrd(`/hrd/results/${idCfit}`)).toContain(baru.slice(-30));
  u = await teksU();
  expect(u).not.toContain(baru.slice(-30));

  // DISC, "perbarui juga yang terkirim".
  await hitungUlang(admin.api, 'DISC', true);
  const idDisc = (await hasilOf('DISC')).id;
  expect((await hasilOf('DISC')).tafsirVersiId).toBe(disc3.id);
  const bekuDisc = await prisma.hasilTerkirim.findFirstOrThrow({ where: { testResultId: idDisc }, select: { tafsirVersiId: true, sumber: true } });
  expect(bekuDisc.tafsirVersiId).toBe(disc3.id);
  expect(bekuDisc.sumber).toBe('HITUNG_ULANG');
  u = await teksU();
  expect(u, '/u ikut deskripsi baru').toContain(deskBaru.slice(-30));

  // ---------- halaman ----------
  const riwayat = await teksHrd('/hrd/psikotes/norma/disc?tab=riwayat');
  expect(riwayat).toContain('Versi tafsir');
  expect(riwayat).toContain('ubah aturan profil');
  expect(await teksHrd('/hrd/psikotes/norma/cfit?tab=riwayat')).toContain('ditinjau Dr. Uji Psikolog');
  const tes = await teksHrd('/hrd/psikotes?tab=tes');
  expect(tes, 'versi buatan layar tidak merah').not.toContain('tafsir ≠ berkas repo');
  for (const slug of ['papi', 'disc', 'belbin', 'kraepelin', 'cfit']) {
    const t = await teksHrd(`/hrd/psikotes/norma/${slug}?tab=tafsir`);
    expect(t, `halaman ${slug}`).not.toMatch(/Application error|Unhandled Runtime Error/);
  }
});
