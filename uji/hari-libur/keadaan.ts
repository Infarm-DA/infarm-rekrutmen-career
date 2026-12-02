import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
(async () => {
  const libur = await prisma.hariLibur.findMany({ where: { tanggal: { gte: new Date('2031-01-01T00:00:00Z'), lt: new Date('2033-01-01T00:00:00Z') } }, select: { tanggal: true, jenis: true, nama: true, kantorMasuk: true } });
  const total = await prisma.hariLibur.count();
  const kand = await prisma.application.findMany({ where: { applicantName: { startsWith: 'Libur Uji —' } }, select: { id: true, applicantName: true, testSessionId: true } });
  console.log(JSON.stringify({ total, libur, kand }, null, 1));
  await prisma.$disconnect();
})();
