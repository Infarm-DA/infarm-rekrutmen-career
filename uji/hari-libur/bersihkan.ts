/**
 * Membuang data uji Hari libur dari STAGING — TANGGAL PERSIS, bukan pola.
 *   npx tsx uji/hari-libur/bersihkan.ts          lihat saja
 *   npx tsx uji/hari-libur/bersihkan.ts --hapus  hapus
 * Kandidat "Libur Uji —" dibuang terpisah lewat uji/f1f2/bersihkan.ts
 * (UJI_AWALAN="Libur Uji —" UJI_EMAIL="libur.uji.").
 * Isi awal 2026–2027 (51 baris) tidak disentuh — diperiksa sesudahnya.
 */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
import { pastikanPenanda } from '../../scripts/_staging';

const TANGGAL = ['2031-03-05', '2031-03-06', '2031-03-07'];
const HAPUS = process.argv.includes('--hapus');

(async () => {
  await pastikanPenanda(prisma);
  const where = { tanggal: { in: TANGGAL.map((t) => new Date(`${t}T00:00:00.000Z`)) } };
  const catatan = { jenis: 'HARI_LIBUR', sasaran: { in: TANGGAL.map((t) => `libur:${t}`) } };
  console.log('hari_libur uji:', await prisma.hariLibur.count({ where }), '· catatan uji:', await prisma.catatanPengaturan.count({ where: catatan }));
  if (HAPUS) {
    await prisma.$transaction([prisma.hariLibur.deleteMany({ where }), prisma.catatanPengaturan.deleteMany({ where: catatan })]);
    console.log('Dihapus.');
  }
  const sisa = await prisma.hariLibur.count();
  const isiAwal = await prisma.hariLibur.count({ where: { asal: 'ISI_AWAL' } });
  console.log(`Sekarang hari_libur: ${sisa} baris (isi awal ${isiAwal}).`);
  await prisma.$disconnect();
})();
