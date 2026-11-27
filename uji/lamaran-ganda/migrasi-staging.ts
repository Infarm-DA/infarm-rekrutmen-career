/** Migrasi terpasang di STAGING (baca saja). STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/migrasi-staging.ts */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';
async function main() {
  await pastikanStaging();
  const r = await prisma.$queryRaw<{ migration_name: string; finished_at: Date | null }[]>`SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY migration_name DESC LIMIT 4`;
  for (const x of r) console.log(x.migration_name, x.finished_at ? 'terpasang' : 'BELUM SELESAI');
}
main().finally(() => prisma.$disconnect());
