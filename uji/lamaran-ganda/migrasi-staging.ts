/**
 * Migrasi di STAGING dibanding folder `prisma/migrations` (baca saja) — pengganti
 * `prisma migrate status` yang aman: `prisma migrate` membaca `.env` (= produksi), skrip
 * ini memuat env staging lewat pengaman `pastikanStaging()`.
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/migrasi-staging.ts
 */
import { readdirSync } from 'node:fs';
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';

async function main() {
  await pastikanStaging();
  const folder = readdirSync('prisma/migrations', { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  const r = await prisma.$queryRaw<{ migration_name: string; finished_at: Date | null; rolled_back_at: Date | null }[]>`
    SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations`;
  const ok = new Set(r.filter((x) => x.finished_at && !x.rolled_back_at).map((x) => x.migration_name));
  const belum = folder.filter((f) => !ok.has(f));
  const asing = [...ok].filter((m) => !folder.includes(m));
  console.log(`folder: ${folder.length} · terpasang di staging: ${ok.size}`);
  console.log(`terakhir: ${folder.slice(-2).join(' → ')}`);
  console.log(belum.length ? `BELUM terpasang: ${belum.join(', ')}` : 'staging up to date (semua folder terpasang)');
  if (asing.length) console.log(`terpasang tapi tidak ada foldernya: ${asing.join(', ')}`);
}
main().finally(() => prisma.$disconnect());
