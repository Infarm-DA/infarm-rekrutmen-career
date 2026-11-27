/**
 * Keadaan sesi lamaran uji "UJI-GANDA —" (S5–S7) — BACA SAJA, STAGING.
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/keadaan.ts
 */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';

async function main() {
  await pastikanStaging();
  const a = await prisma.application.findMany({
    where: { applicantName: { startsWith: 'UJI-GANDA — ' } },
    orderBy: { receivedAt: 'asc' },
    select: {
      applicantName: true, status: true, gandaDariId: true,
      testSession: { select: { status: true, hasilDipakaiPada: true, linkBaruSejak: true, attempts: { select: { status: true, hasilDariAttemptId: true, testDefinition: { select: { code: true } } } } } },
      riwayat: { orderBy: { dicatatPada: 'asc' }, select: { keadaan: true, tahapAsal: true, tahapTujuan: true } },
    },
  });
  for (const x of a) {
    const s = x.testSession;
    console.log(`${(x.applicantName ?? '').replace('UJI-GANDA — ', '')} · ${x.status}${x.gandaDariId ? ' (ganda)' : ''}` +
      (s ? ` · sesi ${s.status} · dipakai=${s.hasilDipakaiPada ? 'ya' : '-'} · linkBaru=${s.linkBaruSejak ? 'ya' : '-'} · ${s.attempts.map((t) => `${t.testDefinition.code}:${t.status}${t.hasilDariAttemptId ? '↩' : ''}`).join(' ')}` : '') +
      ` · riwayat: ${x.riwayat.map((r) => r.keadaan).join(' → ')}`);
  }
}
main().finally(() => prisma.$disconnect());
