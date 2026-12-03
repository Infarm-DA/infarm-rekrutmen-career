/** Keadaan staging untuk uji lanjutan — BACA saja. */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
import { pastikanPenanda, LOWONGAN_UJI } from '../../scripts/_staging';

(async () => {
  await pastikanPenanda(prisma);
  console.log('alasan_pilihan:', await prisma.alasanPilihan.count(), '· catatan ALASAN:', await prisma.catatanPengaturan.count({ where: { jenis: 'ALASAN' } }));
  console.log('template surat internal:', await prisma.templateKiriman.count({ where: { sasaran: { startsWith: 'SURAT_INTERNAL|' } } }), '· catatan SURAT_INTERNAL:', await prisma.catatanPengaturan.count({ where: { jenis: 'SURAT_INTERNAL' } }));
  console.log('pengaturan:', await prisma.pengaturan.count(), '· hari_libur:', await prisma.hariLibur.count());
  console.log('kandidat "Lanjut Uji —":', await prisma.application.count({ where: { applicantName: { startsWith: 'Lanjut Uji —' } } }));
  for (const k of ['C', 'E'] as const) {
    const p = await prisma.position.findFirst({ where: { posisi: LOWONGAN_UJI[k] }, select: { id: true, users: { where: { isActive: true }, select: { nama: true, email: true, ikutInterview: true } } } });
    console.log(`lowongan ${k}:`, JSON.stringify(p?.users));
  }
  await prisma.$disconnect();
})();
