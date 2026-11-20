/**
 * K1 uji Preview: memundurkan masa berlaku link kandidat "Uji Preview — 04 Link Kedaluwarsa"
 * ke 1 jam yang lalu, SESUDAH pemilik mengirim linknya dari Preview. STAGING saja
 * (`_staging-env` dimuat pertama), dan HANYA lamaran bernama persis itu.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/preview/mundurkan-k1.ts
 */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
async function main() {
  const l = await prisma.application.findFirst({
    where: { applicantName: 'Uji Preview — 04 Link Kedaluwarsa' },
    select: { id: true, testSessionId: true },
  });
  if (!l?.testSessionId) throw new Error('Kandidat 04 belum punya link tes — kirim link psikotesnya dulu dari Preview.');
  await prisma.testSession.update({ where: { id: l.testSessionId }, data: { expiresAt: new Date(Date.now() - 3600_000) } });
  console.log('Masa berlaku link kandidat 04 dimundurkan ke 1 jam yang lalu. Buka linknya di HP sekarang.');
  await prisma.$disconnect();
}
void main();
