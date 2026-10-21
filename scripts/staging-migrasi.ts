/**
 * Memasang seluruh migrasi ke database STAGING, lalu memeriksa RLS-nya.
 *
 *   npm run staging:migrasi
 *
 * Sama dengan `npm run db:deploy` + `npm run cek:rls`, hanya saja sasarannya
 * dipaksa staging oleh `_staging-env.ts` lebih dulu — `db:deploy` biasa membaca
 * `.env`, dan `.env` di mesin ini menunjuk produksi.
 */
import { ENV_STAGING } from './_staging-env';
import { spawnSync } from 'node:child_process';

function jalan(judul: string, perintah: string) {
  console.log(`\n▶ ${judul}`);
  const r = spawnSync(perintah, { stdio: 'inherit', shell: true, env: { ...process.env, ...ENV_STAGING } });
  if (r.status !== 0) {
    console.error(`\n✗ ${judul} gagal (kode ${r.status}).`);
    process.exit(r.status ?? 1);
  }
}

jalan('Migrasi (prisma migrate deploy)', 'npx prisma migrate deploy');
// cek:rls hanya bermakna di Supabase (peran anon/authenticated). Postgres
// lokal tidak punya peran itu, jadi pemeriksaannya dilewati di sana.
if (process.env.STAGING_PROJECT_REF !== 'lokal') jalan('Pemeriksaan RLS (cek:rls)', 'npx tsx scripts/cek-rls.ts');
console.log('\n✓ Staging siap dimigrasi. Lanjutkan dengan `npm run seed:staging -- --dari-nol`.\n');
