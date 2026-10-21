/**
 * Mengosongkan data KANDIDAT di database STAGING saja — isi halaman Progress
 * rekrutmen — tanpa menyentuh lowongan, norma, bank soal, template, form, atau
 * akun.
 *
 *   npm run staging:hapus-kandidat                      lihat dulu, TANPA menghapus
 *   npm run staging:hapus-kandidat -- --hapus           hapus
 *   npm run staging:hapus-kandidat -- --hapus --mailbox sekaligus lupakan email yang
 *                                                       sudah ditarik (Tarik email
 *                                                       berikutnya membaca dari awal)
 *
 * Isinya `reset:kandidat` apa adanya — satu aturan "apa yang dihapus" untuk
 * kedua database. Yang ditambahkan cuma sasarannya: `reset:kandidat` biasa
 * membaca `.env`, yang di laptop ini menunjuk PRODUKSI. Di sini `.env.staging`
 * dimuat lebih dulu (`_staging-env`), lalu database wajib bertanda staging.
 */
import { ENV_STAGING } from './_staging-env';
import './_prisma-ulang.cjs';
import { spawnSync } from 'node:child_process';
import { sep } from 'node:path';
import { prisma } from '../src/lib/prisma';
import { pastikanPenanda } from './_staging';

// Ditulis di sini, BUKAN diimpor dari seed-staging.ts: mengimpor berkas itu
// ikut menjalankan seed-nya (main() di tingkat modul).
const GALAT_SAMBUNGAN = /Can't reach database server|P1001|P2024|Timed out fetching a new connection/;

(async () => {
  await pastikanPenanda(prisma);
  await prisma.$disconnect();
  console.log(`Sasaran: database STAGING ${process.env.STAGING_PROJECT_REF}`);

  const pengulang = `${process.cwd().split(sep).join('/')}/scripts/_prisma-ulang.cjs`;
  const args = process.argv.slice(2).join(' ');
  for (let coba = 1; coba <= 4; coba++) {
    const r = spawnSync(`npx tsx scripts/reset-kandidat.ts ${args}`, {
      shell: true,
      encoding: 'utf8',
      env: { ...process.env, ...ENV_STAGING, NODE_OPTIONS: `--require "${pengulang}"` },
    });
    const keluaran = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    if (r.status !== 0 && coba < 4 && GALAT_SAMBUNGAN.test(keluaran)) {
      console.log(`(sambungan putus — ulang ${coba})`);
      continue;
    }
    process.stdout.write(keluaran.replace(/postgres(ql)?:\/\/\S+/g, '<url>'));
    process.exitCode = r.status ?? 1;
    break;
  }
})();
