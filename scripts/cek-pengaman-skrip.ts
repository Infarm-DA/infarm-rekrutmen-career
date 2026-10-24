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
import { join } from 'node:path';
import { PRODUKSI_REF } from '../src/lib/lingkungan';

const PALSU = `postgresql://postgres.${PRODUKSI_REF}:bukan-sandi@127.0.0.1:1/postgres`;
const TSX = join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');

let lolos = 0;
let gagal = 0;

function jalankan(berkas: string, argumen: string[]) {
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
harusDitolak('sisakan:kandidat --hapus --periksa', 'scripts/sisakan-kandidat.ts', ['--nama', 'X', '--hapus', '--periksa']);
harusDitolak('rapikan:tanggal --tulis --periksa', 'scripts/rapikan-tanggal-lamaran.ts', ['--tulis', '--periksa']);
harusDitolak('import:papi --produksi=<ref salah>', 'prisma/import-papi.ts', ['--produksi=bukan-ref']);
harusDitolak('import:papi --produksi tanpa terminal untuk mengetik ref', 'prisma/import-papi.ts', ['--produksi']);
harusDitolak('set-password (dulu tanpa pengaman)', 'scripts/set-password.ts', ['--email', 'admin@contoh.test']);
harusDitolak('posisi:rapikan --tulis (dulu tanpa pengaman)', 'scripts/rapikan-posisi.ts', ['--tulis']);
harusDitolak('bekukan:hasil-terkirim --tulis (dulu tanpa pengaman)', 'scripts/bekukan-hasil-terkirim.ts', ['--tulis']);
harusDitolak('cfit:pindah-gambar --tulis (dulu tanpa pengaman)', 'scripts/pindah-gambar-cfit.ts', ['--tulis']);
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

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
