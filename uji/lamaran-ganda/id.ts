/** Id lamaran uji "UJI-GANDA —" per nama (BACA SAJA, STAGING) — dipakai uji panggilan API langsung. */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';
async function main() {
  await pastikanStaging();
  const a = await prisma.application.findMany({
    where: { applicantName: { startsWith: 'UJI-GANDA — ' } },
    orderBy: { receivedAt: 'asc' },
    select: { id: true, applicantName: true, receivedAt: true },
  });
  console.log(JSON.stringify(a.map((x) => ({ id: x.id, nama: (x.applicantName ?? '').replace('UJI-GANDA — ', ''), pada: x.receivedAt }))));
}
main().finally(() => prisma.$disconnect());
