/**
 * Hitungan baris staging sebelum/sesudah uji — BACA SAJA, STAGING.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/hitung-staging.ts
 * Patokan sebelum uji audit (28 Oktober 2026): 21 lamaran, 4 kandidat.
 */
import { pastikanStaging } from './_pengaman';
import { prisma } from '../../src/lib/prisma';

async function main() {
  await pastikanStaging();
  const [lamaran, kandidat, sesi, tautan, akunUji, percobaan, ujiAudit] = await Promise.all([
    prisma.application.count(),
    prisma.candidate.count(),
    prisma.testSession.count({ where: { simulasi: false } }),
    prisma.screeningSubmission.count({ where: { applicationId: null, jenis: { not: 'PRESCREENING_WA' } } }),
    prisma.hrdUser.count({ where: { email: { startsWith: 'uji-audit.' } } }),
    prisma.percobaanLogin.count(),
    prisma.application.count({ where: { OR: [{ applicantEmail: { startsWith: 'uji-audit.' } }, { applicantName: { startsWith: 'UJI-AUDIT' } }] } }),
  ]);
  console.log({ lamaran, kandidat, sesiBukanSimulasi: sesi, tautanTanpaLamaran: tautan, akunHrdUjiAudit: akunUji, percobaanLogin: percobaan, lamaranUjiAudit: ujiAudit });
}
main().finally(() => prisma.$disconnect());
