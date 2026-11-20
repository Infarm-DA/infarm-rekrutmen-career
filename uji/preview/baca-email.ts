/** BACA saja: alamat izin staging mana yang sudah dipakai lamaran / user lowongan. */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
async function main() {
  const a = await prisma.application.groupBy({ by: ['applicantEmail'], where: { applicantEmail: { contains: 'infarmdataanalyst' } }, _count: true });
  console.log('lamaran', JSON.stringify(a.map((x) => [x.applicantEmail, x._count])));
  const u = await prisma.positionUser.groupBy({ by: ['email'], where: { email: { contains: 'infarmdataanalyst' } }, _count: true });
  console.log('user', JSON.stringify(u.map((x) => [x.email, x._count])));
  await prisma.$disconnect();
}
void main();
