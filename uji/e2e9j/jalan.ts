/**
 * Menjalankan kasus E2E tanpa mengulang yang sudah lulus. Berhenti di kegagalan pertama.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit UJI_BASE_URL=http://localhost:3500 \
 *     npx tsx uji/e2e9j/jalan.ts --hanya D6,G3
 *   … npx tsx uji/e2e9j/jalan.ts --lanjut      (hanya kasus yang belum lulus)
 *   … npx tsx uji/e2e9j/jalan.ts --daftar      (status tiap kasus, tidak menjalankan apa pun)
 *
 * Bagian A, B, C, E, F, P masih memakai data bersama (kasus "0." menyiapkannya); hanya D, G, W
 * yang tiap kasusnya berdiri sendiri. Menyebut kasus bagian lama sendirian bisa gagal karena itu.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bacaProgres, kodeKasus } from './_progres';

const DIR = 'uji/e2e9j';
const BERDIRI_SENDIRI = /^[DGW]/;
const args = process.argv.slice(2);
const cabang = process.env.E2E_CABANG ?? 'interview';

const semua = readdirSync(DIR)
  .filter((f) => f.endsWith('.spec.ts'))
  .flatMap((f) => [...readFileSync(join(DIR, f), 'utf8').matchAll(/^test\('([^']+)'/gm)].map((m) => kodeKasus(m[1]) ?? ''))
  .filter(Boolean);
const progres = bacaProgres()[cabang] ?? {};

if (args.includes('--daftar')) {
  for (const k of semua) {
    const s = progres[k];
    console.log(`${k.padEnd(5)} ${(s?.status ?? 'belum').padEnd(10)} ${s?.commit ?? ''} ${s?.alasan?.slice(0, 120) ?? ''}`);
  }
  process.exit(0);
}

const iHanya = args.indexOf('--hanya');
let pilih: string[];
if (iHanya >= 0) {
  pilih = (args[iHanya + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const asing = pilih.filter((k) => !semua.includes(k));
  if (asing.length) throw new Error(`Kasus tidak dikenal: ${asing.join(', ')}`);
} else if (args.includes('--lanjut')) {
  pilih = semua.filter((k) => !['lulus', 'diketahui', 'dilewati'].includes(progres[k]?.status ?? ''));
} else {
  throw new Error('Pilih --hanya D6,G3 · --lanjut · --daftar');
}
if (pilih.length === 0) {
  console.log('Tidak ada kasus yang perlu dijalankan.');
  process.exit(0);
}
const lama = pilih.filter((k) => !BERDIRI_SENDIRI.test(k));
if (lama.length) console.log(`Perhatian: ${lama.join(', ')} masih memakai data bersama antar kasus.`);
console.log(`Menjalankan (${cabang}): ${pilih.join(', ')}`);

const r = spawnSync(
  process.execPath,
  ['node_modules/@playwright/test/cli.js', 'test', '-c', 'uji/e2e9j/playwright.config.ts', '--max-failures=1', '-g', `(^|\\s)(${pilih.join('|')})\\. `],
  { stdio: 'inherit', env: process.env },
);
process.exit(r.status ?? 1);
