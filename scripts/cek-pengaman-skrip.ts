/**
 * `npm run cek:pengaman-skrip` — membuktikan skrip penulis MENOLAK produksi
 * tanpa ref yang benar (putaran 8, 24 Oktober 2026). TANPA database sungguhan:
 * tiap skrip dijalankan dengan DATABASE_URL/DIRECT_URL ber-ref PRODUKSI tapi
 * menunjuk 127.0.0.1:1 — kalau pengamannya bobol, yang terjadi cuma gagal
 * sambung (dan cek ini gagal), tidak ada yang tertulis di mana pun.
 *
 * Yang dikunci: celah `--periksa` (dulu meloloskan skrip yang tidak membacanya),
 * `--produksi=<ref salah>`, `--produksi` polos tanpa terminal untuk mengetik ref,
 * dan empat skrip yang dulu tanpa pengaman sama sekali.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRODUKSI_REF } from '../src/lib/lingkungan';

const PALSU = `postgresql://postgres.${PRODUKSI_REF}:bukan-sandi@127.0.0.1:1/postgres`;
const TSX = join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');

let lolos = 0;
let gagal = 0;

function jalankan(berkas: string, argumen: string[], tambahanEnv: Record<string, string> = {}) {
  const r = spawnSync(process.execPath, [TSX, berkas, ...argumen], {
    // Supabase/SMTP/IMAP DIKOSONGKAN: kalau pengamannya bobol, skrip pun tidak
    // punya alamat sungguhan untuk disentuh.
    env: {
      ...process.env,
      DATABASE_URL: PALSU,
      DIRECT_URL: PALSU,
      APP_LINGKUNGAN: '',
      SUPABASE_URL: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: '',
      IMAP_USER: '',
      IMAP_PASS: '',
      ...tambahanEnv,
    },
    encoding: 'utf8',
    timeout: 90_000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return { kode: r.status, teks: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

function harusDitolak(judul: string, berkas: string, argumen: string[]) {
  const { kode, teks } = jalankan(berkas, argumen);
  const ok = kode === 2 && /PRODUKSI|Tidak dijalankan|ref/i.test(teks);
  if (ok) {
    lolos++;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal++;
    console.log(`  ✗ ${judul} — kode ${kode}\n${teks.split('\n').slice(0, 6).map((l) => `      ${l}`).join('\n')}`);
  }
}

console.log('Skrip penulis ke PRODUKSI (palsu) harus ditolak sebelum menyambung:');
harusDitolak('import:belbin --periksa (tidak mendukung --periksa)', 'prisma/import-belbin.ts', ['--periksa']);
harusDitolak('isi:formulir-data-diri tanpa --target', 'scripts/isi-formulir-data-diri.ts', ['--jalankan']);
harusDitolak('isi:formulir-data-diri --target produksi tanpa --saya-pemilik-setuju', 'scripts/isi-formulir-data-diri.ts', ['--target', 'produksi', '--jalankan']);
harusDitolak('isi:formulir-data-diri --target produksi --saya-pemilik-setuju tanpa --produksi', 'scripts/isi-formulir-data-diri.ts', ['--target', 'produksi', '--saya-pemilik-setuju', '--jalankan']);
harusDitolak('isi:formulir-data-diri --target lokal ke database PRODUKSI', 'scripts/isi-formulir-data-diri.ts', ['--target', 'lokal', '--jalankan']);
harusDitolak('sisakan:kandidat --hapus --periksa', 'scripts/sisakan-kandidat.ts', ['--nama', 'X', '--hapus', '--periksa']);
harusDitolak('hapus:tidak-lolos --hapus (tanpa --produksi)', 'scripts/hapus-tidak-lolos.ts', ['--hapus']);
harusDitolak('hapus:tidak-lolos --hapus --produksi=<ref salah>', 'scripts/hapus-tidak-lolos.ts', ['--hapus', '--produksi=bukan-ref']);
harusDitolak('rapikan:tanggal --tulis --periksa', 'scripts/rapikan-tanggal-lamaran.ts', ['--tulis', '--periksa']);
harusDitolak('import:papi --produksi=<ref salah>', 'prisma/import-papi.ts', ['--produksi=bukan-ref']);
harusDitolak('import:papi --produksi tanpa terminal untuk mengetik ref', 'prisma/import-papi.ts', ['--produksi']);
harusDitolak('set-password (dulu tanpa pengaman)', 'scripts/set-password.ts', ['--email', 'admin@contoh.test']);
harusDitolak('posisi:rapikan --tulis (dulu tanpa pengaman)', 'scripts/rapikan-posisi.ts', ['--tulis']);
harusDitolak('bekukan:hasil-terkirim --tulis (dulu tanpa pengaman)', 'scripts/bekukan-hasil-terkirim.ts', ['--tulis']);
harusDitolak('cfit:pindah-gambar --tulis (dulu tanpa pengaman)', 'scripts/pindah-gambar-cfit.ts', ['--tulis']);
harusDitolak('libur:isi-awal --tulis (tanpa --produksi)', 'scripts/libur-isi-awal.ts', ['--tulis']);
harusDitolak('libur:isi-awal --tulis --produksi=<ref salah>', 'scripts/libur-isi-awal.ts', ['--tulis', '--produksi=bukan-ref']);
harusDitolak('link (create-link, dulu tanpa pengaman)', 'scripts/create-link.ts', ['--tests', 'DISC']);
harusDitolak('reset:kandidat --hapus --produksi=<ref benar> (produksi dilarang)', 'scripts/reset-kandidat.ts', [
  '--hapus',
  `--produksi=${PRODUKSI_REF}`,
]);

{
  // Yang MENDUKUNG --periksa tetap boleh — tanpa database sama sekali.
  const { kode, teks } = jalankan('prisma/import-papi-norms.ts', ['--periksa']);
  if (kode === 0) {
    lolos++;
    console.log('  ✓ import:papi-norms --periksa tetap boleh (baca berkas saja)');
  } else {
    gagal++;
    console.log(`  ✗ import:papi-norms --periksa — kode ${kode}\n      ${teks.split('\n').slice(0, 4).join('\n      ')}`);
  }
}

{
  // Klien Prisma yang dibuat SEBELUM .env.staging dimuat (pra-peluncuran §5,
  // 24 Oktober 2026): _prisma-ulang.cjs dipasang lewat NODE_OPTIONS di shell
  // sementara DATABASE_URL masih produksi (palsu). `.env.staging` di sini juga
  // PALSU (localhost:1), jadi kalau penjaganya bobol pun tidak ada yang
  // tersambung — cek ini hanya gagal.
  console.log('\nSkrip staging dengan klien Prisma dibuat lebih dulu (NODE_OPTIONS --require) harus berhenti:');
  const dir = join('uji', 'hasil');
  mkdirSync(dir, { recursive: true });
  const berkasPalsu = join(dir, '.env.staging.palsu-pengaman');
  writeFileSync(
    berkasPalsu,
    [
      'APP_LINGKUNGAN=staging',
      'STAGING_PROJECT_REF=lokal',
      'DATABASE_URL=postgresql://bukan:bukan@localhost:1/postgres',
      'DIRECT_URL=postgresql://bukan:bukan@localhost:1/postgres',
      'NEXTAUTH_SECRET=palsu-palsu-palsu-palsu-palsu-palsu',
      'CANDIDATE_TOKEN_SECRET=palsu-palsu-palsu-palsu-palsu-palsu',
      'APP_BASE_URL=http://localhost:1',
      'NEXTAUTH_URL=http://localhost:1',
      '',
    ].join('\n'),
  );
  // Garis miring biasa: NODE_OPTIONS memakan garis miring terbalik jalur Windows.
  const pengulang = join(process.cwd(), 'scripts', '_prisma-ulang.cjs').split('\\').join('/');
  try {
    for (const [judul, berkas] of [
      ['dev:staging', 'scripts/dev-staging.ts'],
      ['seed:staging', 'scripts/seed-staging.ts'],
      ['staging:migrasi', 'scripts/staging-migrasi.ts'],
    ] as const) {
      const { kode, teks } = jalankan(berkas, [], {
        NODE_OPTIONS: `--require "${pengulang}"`,
        STAGING_ENV_BERKAS: berkasPalsu,
      });
      if (kode === 2 && /Klien Prisma sudah dibuat SEBELUM/.test(teks)) {
        lolos++;
        console.log(`  ✓ ${judul}: berhenti sebelum menyambung`);
      } else {
        gagal++;
        console.log(`  ✗ ${judul} — kode ${kode}\n${teks.split('\n').slice(0, 6).map((l) => `      ${l}`).join('\n')}`);
      }
    }
  } finally {
    rmSync(berkasPalsu, { force: true });
  }
}

{
  // Pengosong kandidat & lowongan staging (19 November 2026): berkas env-nya
  // PALSU ber-ref produksi, menunjuk 127.0.0.1:1 — kalau bobol pun tidak tersambung.
  console.log('\nPengosong kandidat & lowongan staging dengan env ber-ref produksi harus berhenti:');
  const dir = join('uji', 'hasil');
  mkdirSync(dir, { recursive: true });
  const berkasPalsu = join(dir, '.env.staging.palsu-produksi');
  writeFileSync(
    berkasPalsu,
    [
      'APP_LINGKUNGAN=staging',
      `STAGING_PROJECT_REF=${PRODUKSI_REF}`,
      `DATABASE_URL=${PALSU}`,
      `DIRECT_URL=${PALSU}`,
      'NEXTAUTH_SECRET=palsu-palsu-palsu-palsu-palsu-palsu',
      'CANDIDATE_TOKEN_SECRET=palsu-palsu-palsu-palsu-palsu-palsu',
      'APP_BASE_URL=http://localhost:1',
      'NEXTAUTH_URL=http://localhost:1',
      '',
    ].join('\n'),
  );
  try {
    for (const argumen of [['--periksa'], ['--hapus']]) {
      const { kode, teks } = jalankan('scripts/kosongkan-kandidat-staging.ts', argumen, { STAGING_ENV_BERKAS: berkasPalsu });
      if (kode === 2 && /bukan lingkungan staging|PRODUKSI/i.test(teks)) {
        lolos++;
        console.log(`  ✓ kosongkan-kandidat-staging ${argumen[0]}: berhenti sebelum menyambung`);
      } else {
        gagal++;
        console.log(`  ✗ kosongkan-kandidat-staging ${argumen[0]} — kode ${kode}\n${teks.split('\n').slice(0, 6).map((l) => `      ${l}`).join('\n')}`);
      }
    }
  } finally {
    rmSync(berkasPalsu, { force: true });
  }
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
