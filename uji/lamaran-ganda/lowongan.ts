/**
 * Lowongan staging beserta pemakaiannya (prescreening / psikotes / tes teknis) — BACA SAJA.
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/lowongan.ts
 */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';
import { ringkasSemuaLowongan } from '../../src/lib/screening-paket';

async function main() {
  await pastikanStaging();
  const low = await ringkasSemuaLowongan();
  const tes = await prisma.positionTest.findMany({ select: { positionId: true, testCode: true }, orderBy: { sequence: 'asc' } });
  for (const l of low) {
    const m = l.memakai;
    console.log(
      `${l.id} · ${l.name} · aktif=${l.isActive} · pre=${m?.prescreening ? 'ya' : '-'} · tes=${tes.filter((t) => t.positionId === l.id).map((t) => t.testCode).join(',') || '-'} · teknis=${m?.ujian ? 'ya' : '-'}`,
    );
  }
}
main().finally(() => prisma.$disconnect());
