/** Keadaan staging untuk uji Jam kerja — BACA saja. */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
import { pastikanPenanda, LOWONGAN_UJI } from '../../scripts/_staging';

(async () => {
  await pastikanPenanda(prisma);
  console.log('pengaturan:', await prisma.pengaturan.count(), '· catatan PENGATURAN:', await prisma.catatanPengaturan.count({ where: { jenis: 'PENGATURAN' } }));
  console.log('hari_libur:', await prisma.hariLibur.count(), '(2026–2027:', await prisma.hariLibur.count({ where: { tanggal: { gte: new Date('2026-01-01'), lt: new Date('2028-01-01') } } }), ')');
  const jam = await prisma.application.count({ where: { applicantName: { startsWith: 'Jam Uji —' } } });
  console.log('kandidat "Jam Uji —":', jam);
  for (const [k, posisi] of Object.entries(LOWONGAN_UJI)) {
    const p = await prisma.position.findFirst({ where: { posisi }, select: { id: true, isActive: true } });
    console.log(`lowongan ${k} ${posisi}:`, p ? (p.isActive ? 'ada, buka' : 'ada, tutup') : 'TIDAK ADA');
  }
  await prisma.$disconnect();
})();
