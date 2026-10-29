/**
 * Pemeriksaan sesudah migrasi 20261109100000_pengaman_audit — BACA SAJA, STAGING.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/cek-migrasi-pengaman.ts
 * Sama dengan Q3–Q5 di docs/sql/cek-duplikat-sebelum-indeks-unik.sql.
 */
import { pastikanStaging } from './_pengaman';
import { prisma } from '../../src/lib/prisma';

async function main() {
  await pastikanStaging();
  const [q3] = await prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM applications a JOIN test_sessions s ON s.id = a.test_session_id WHERE s.application_id IS DISTINCT FROM a.id`;
  const [terisi] = await prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM test_sessions WHERE application_id IS NOT NULL`;
  const [q4] = await prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM test_attempts WHERE urutan_dijaga`;
  const [q5] = await prisma.$queryRaw<{ rls: boolean; n: bigint }[]>`SELECT c.relrowsecurity AS rls, (SELECT COUNT(*) FROM percobaan_login) AS n FROM pg_class c WHERE c.relname = 'percobaan_login'`;
  const [mig] = await prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM _prisma_migrations WHERE migration_name = '20261109100000_pengaman_audit' AND finished_at IS NOT NULL`;
  console.log({ migrasiTerpasang: Number(mig.n), q3IsiAwalTerlewat: Number(q3.n), sesiBerlamaran: Number(terisi.n), q4AttemptDijaga: Number(q4.n), q5: { rls: q5?.rls, baris: Number(q5?.n) } });
}
main().finally(() => prisma.$disconnect());
