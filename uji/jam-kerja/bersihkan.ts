/**
 * Membuang data uji Pengaturan (Jam kerja · Batas waktu · Batas "diam") dari STAGING.
 *   npx tsx uji/jam-kerja/bersihkan.ts          lihat saja
 *   npx tsx uji/jam-kerja/bersihkan.ts --hapus  hapus
 * SEMUA baris `pengaturan` (staging kembali tanpa baris = nilai bawaan) beserta catatan
 * `catatan_pengaturan` jenis PENGATURAN. Kandidat "Jam Uji —" dibuang terpisah lewat
 * uji/f1f2/bersihkan.ts (UJI_AWALAN="Jam Uji —" UJI_EMAIL="jam.uji."). Hari libur tidak disentuh.
 */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
import { pastikanPenanda } from '../../scripts/_staging';

const HAPUS = process.argv.includes('--hapus');

(async () => {
  await pastikanPenanda(prisma);
  const catatan = { jenis: 'PENGATURAN' };
  console.log('pengaturan:', await prisma.pengaturan.count(), '· catatan PENGATURAN:', await prisma.catatanPengaturan.count({ where: catatan }));
  if (HAPUS) {
    const [a, b] = await prisma.$transaction([prisma.pengaturan.deleteMany({}), prisma.catatanPengaturan.deleteMany({ where: catatan })]);
    console.log(`Dihapus: pengaturan ${a.count}, catatan ${b.count}.`);
  }
  console.log('hari_libur:', await prisma.hariLibur.count(), 'baris (tidak disentuh).');
  await prisma.$disconnect();
})();
