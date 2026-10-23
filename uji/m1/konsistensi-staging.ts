/**
 * `cek:konsistensi` ke STAGING (baca saja) — pola yang sama dengan `uji:alur`:
 * `_staging-env` dimuat lebih dulu (menolak ref produksi), lalu skripnya
 * dijalankan dengan DATABASE_URL staging.   npx tsx uji/m1/konsistensi-staging.ts
 */
import '../../scripts/_staging-env';
import { spawnSync } from 'node:child_process';

const r = spawnSync('npx tsx scripts/cek-konsistensi.ts', {
  shell: true,
  stdio: 'inherit',
  env: { ...process.env, KONSISTENSI_DATABASE_URL: process.env.DATABASE_URL, KONSISTENSI_ULANG_SAMBUNGAN: '1' },
});
process.exitCode = r.status ?? 1;
