/**
 * Sidik hasil psikotes lama yang dirujuk (Samaran 26, Samaran 27, Panduan Gita) — BACA SAJA.
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/sidik.ts > sebelum.txt
 * Dibandingkan sebelum & sesudah "pakai hasil lama" / "psikotes ulang": harus SAMA persis.
 */
import { createHash } from 'node:crypto';
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';

const EMAIL = ['samaran-26@contoh.test', 'samaran-27@contoh.test', 'panduan.gita@contoh.test'];

async function main() {
  await pastikanStaging();
  const hasil = await prisma.testResult.findMany({
    where: { testAttempt: { testSession: { lamaranPemilik: { applicantEmail: { in: EMAIL }, applicantName: { not: { startsWith: 'UJI-GANDA' } } } } } },
    orderBy: { id: 'asc' },
  });
  for (const h of hasil) {
    const sidik = createHash('sha256').update(JSON.stringify(h)).digest('hex').slice(0, 16);
    console.log(`${h.id} ${h.status} ${sidik}`);
  }
  console.log(`jumlah hasil: ${hasil.length}`);
}
main().finally(() => prisma.$disconnect());
