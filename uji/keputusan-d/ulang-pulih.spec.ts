/**
 * Uji ulang 19 November 2026 — PEMULIHAN sesudah norma 04 & psikotes/02.
 * Isi versi yang berlaku SEBELUM uji disimpan lagi sebagai versi BARU lewat route
 * yang sama dengan layar (admin, alasan wajib, TANPA hitung ulang). Tidak ada yang
 * dihapus. Sidik versi baru harus sama dengan sidik versi sebelum uji.
 *
 *   PULIH_NORMA_PAPI=<id> PULIH_TAFSIR_CFIT=<id> PULIH_TAFSIR_DISC=<id> \
 *   npx playwright test -c uji/keputusan-d/playwright.config.ts ulang-pulih
 */
import { test, expect, prisma, kirim } from '../bantu/uji';
import { bacaNormaAktif, bacaVersiNorma, sidikTersimpan } from '../../src/lib/norma-simpan';
import { dariBand } from '../../src/lib/norma';

const ALASAN = 'Uji ulang 19/11: pulihkan isi sebelum uji norma & tafsir (tanpa hitung ulang)';

test('pulihkan norma PAPI & tafsir CFIT/DISC ke isi sebelum uji, sidik sama', async ({ admin }) => {
  // Norma PAPI.
  const asalNorma = await bacaVersiNorma(process.env.PULIH_NORMA_PAPI!);
  expect(asalNorma?.testDefinition.code).toBe('PAPI');
  const aktif = await bacaNormaAktif('PAPI');
  await kirim(admin.api, '/api/hrd/psikotes/norma', {
    aksi: 'SIMPAN',
    kode: 'PAPI',
    asal: 'UBAH_SEL',
    dariVersiId: aktif!.tabel!.id,
    isi: dariBand('PAPI', asalNorma!.bands),
    alasan: ALASAN,
    hitungUlang: false,
  });
  const n = await bacaNormaAktif('PAPI');
  const sidikBaru = sidikTersimpan(n!.tabel!.bands);
  console.log(`[pulih] norma PAPI v${n!.tabel!.version} sidik ${sidikBaru} (asal ${asalNorma!.sidik})`);
  expect(sidikBaru).toBe(asalNorma!.sidik ?? sidikTersimpan(asalNorma!.bands));

  // Tafsir CFIT & DISC.
  for (const [kode, id] of [['CFIT', process.env.PULIH_TAFSIR_CFIT!], ['DISC', process.env.PULIH_TAFSIR_DISC!]] as const) {
    const asal = await prisma.tafsirVersi.findUniqueOrThrow({ where: { id }, select: { isi: true, sidik: true, testDefinition: { select: { code: true } } } });
    expect(asal.testDefinition.code).toBe(kode);
    const sekarang = await prisma.tafsirVersi.findFirstOrThrow({ where: { aktif: true, testDefinition: { code: kode } }, select: { id: true } });
    await kirim(admin.api, '/api/hrd/psikotes/tafsir', { aksi: 'SIMPAN', kode, asal: 'LAYAR', isi: asal.isi, dariVersiId: sekarang.id, alasan: ALASAN });
    const baru = await prisma.tafsirVersi.findFirstOrThrow({ where: { aktif: true, testDefinition: { code: kode } }, select: { versi: true, sidik: true } });
    console.log(`[pulih] tafsir ${kode} v${baru.versi} sidik ${baru.sidik} (asal ${asal.sidik})`);
    expect(baru.sidik).toBe(asal.sidik);
  }
});
