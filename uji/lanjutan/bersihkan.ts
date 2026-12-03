/**
 * Membuang data uji Alasan & Surat internal dari STAGING.
 *   npx tsx uji/lanjutan/bersihkan.ts          lihat saja
 *   npx tsx uji/lanjutan/bersihkan.ts --hapus  hapus
 * SEMUA baris `alasan_pilihan` (staging kembali = daftar bawaan di kode), template surat
 * internal (`template_kiriman` bersasaran `SURAT_INTERNAL|…`), dan catatan
 * `catatan_pengaturan` jenis ALASAN & SURAT_INTERNAL. Kandidat "Lanjut Uji —" dibuang
 * terpisah lewat uji/f1f2/bersihkan.ts. Hari libur & pengaturan tidak disentuh.
 */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
import { pastikanPenanda } from '../../scripts/_staging';

const HAPUS = process.argv.includes('--hapus');

(async () => {
  await pastikanPenanda(prisma);
  const catatan = { jenis: { in: ['ALASAN', 'SURAT_INTERNAL'] } };
  const surat = { sasaran: { startsWith: 'SURAT_INTERNAL|' } };
  console.log(
    'alasan_pilihan:', await prisma.alasanPilihan.count(),
    '· template surat internal:', await prisma.templateKiriman.count({ where: surat }),
    '· catatan ALASAN/SURAT_INTERNAL:', await prisma.catatanPengaturan.count({ where: catatan }),
  );
  if (HAPUS) {
    const [a, b, c] = await prisma.$transaction([
      prisma.alasanPilihan.deleteMany({}),
      prisma.templateKiriman.deleteMany({ where: surat }),
      prisma.catatanPengaturan.deleteMany({ where: catatan }),
    ]);
    console.log(`Dihapus: alasan ${a.count}, template ${b.count}, catatan ${c.count}.`);
  }
  console.log('hari_libur:', await prisma.hariLibur.count(), '· pengaturan:', await prisma.pengaturan.count(), '(tidak disentuh).');
  await prisma.$disconnect();
})();
