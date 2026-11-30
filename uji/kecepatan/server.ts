/**
 * Server UKUR KECEPATAN — build produksi lokal (`next build` + `next start`, BUKAN `next dev`)
 * ke database STAGING, surat DITAHAN, setiap kueri Prisma dicatat (30 November 2026).
 *
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/kecepatan/server.ts build
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/kecepatan/server.ts start
 *
 * Folder build `.next-dev-staging-3400` dipilih karena sudah tercantum di `tsconfig.json`
 * (Next tidak menambah baris baru di sana). Hapus foldernya sesudah selesai.
 * Port 3600, hanya 127.0.0.1. Log kueri: `uji/hasil/kecepatan/kueri.jsonl`.
 */
import '../../scripts/_staging-env';
import { ENV_STAGING } from '../../scripts/_staging-env';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

export const PORT = 3600;
export const BASE = `http://127.0.0.1:${PORT}`;
export const DIST = '.next-dev-staging-3400';
export const LOG_KUERI = resolve('uji', 'hasil', 'kecepatan', 'kueri.jsonl');

function main() {
  mkdirSync(resolve('uji', 'hasil', 'kecepatan'), { recursive: true });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...ENV_STAGING,
    APP_BASE_URL: BASE,
    NEXTAUTH_URL: BASE,
    NEXT_DIST_DIR: DIST,
    NEXT_TELEMETRY_DISABLED: '1',
    SURAT_UJI_BERKAS: resolve('uji', 'hasil', 'kecepatan', 'surat.jsonl'),
    KECEPATAN_LOG_KUERI: LOG_KUERI,
    MAIL_UJI_KIRIM_LANGSUNG: '',
  };
  const mode = process.argv[2];
  if (mode === 'build') {
    const r = spawnSync('npx next build', { shell: true, env: { ...env, NODE_ENV: 'production' }, stdio: 'inherit' });
    process.exit(r.status ?? 1);
  }
  if (mode === 'start') {
    // Garis miring biasa: NODE_OPTIONS memakan garis miring terbalik jalur Windows.
    const pencatat = resolve('uji', 'kecepatan', 'catat-kueri.cjs').split('\\').join('/');
    const s = spawn(`npx next start -H 127.0.0.1 -p ${PORT}`, {
      shell: true,
      env: { ...env, NODE_OPTIONS: `--require "${pencatat}"` },
      stdio: 'inherit',
    });
    s.on('exit', (k) => process.exit(k ?? 0));
    return;
  }
  console.error('Pakai: server.ts build | start');
  process.exit(1);
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('uji/kecepatan/server.ts')) main();
