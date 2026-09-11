/** Sekali jalan, BACA SAJA. Angka yang seharusnya tampil di tab. */
import { PrismaClient, ApplicationStatus } from '@prisma/client';
const prisma = new PrismaClient();

const KOTAK_MASUK = {
  testSessionId: null,
  screenings: { none: {} },
  status: { in: [ApplicationStatus.NEW, ApplicationStatus.IGNORED] },
};

async function main() {
  const total = await prisma.application.count();
  const kotak = await prisma.application.groupBy({
    by: ['status'],
    where: KOTAK_MASUK,
    _count: { _all: true },
  });
  const perStatus = await prisma.application.groupBy({ by: ['status'], _count: { _all: true } });
  const state = await prisma.mailSyncState.findUnique({ where: { id: 'default' } });

  const ambil = (s: ApplicationStatus) =>
    kotak.find((k) => k.status === s)?._count._all ?? 0;

  console.log(`total lamaran tercatat : ${total}`);
  console.log(`\nAngka yang seharusnya tampil di tab:`);
  console.log(`  Belum screening      : ${ambil(ApplicationStatus.NEW)}`);
  console.log(`  Tidak lolos (dari CV): ${ambil(ApplicationStatus.IGNORED)}`);
  console.log(`\nSeluruh status:`);
  for (const s of perStatus) console.log(`  ${String(s.status).padEnd(12)} ${s._count._all}`);
  console.log(`\nPenarikan terakhir: ${state?.lastRunAt?.toISOString() ?? '-'}  lastUid=${state?.lastUid}  terakhir ditarik=${state?.lastFetched}`);
  if (state?.lastError) console.log(`  ADA ERROR: ${state.lastError}`);
}
main().catch(console.error).finally(() => prisma.$disconnect());
