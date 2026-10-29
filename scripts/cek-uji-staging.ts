/**
 * Pengaman skrip uji tidak boleh hilang (aturan pemilik, 29 Oktober 2026) —
 * TANPA database, hanya membaca berkas.
 *
 *   npm run cek:uji-staging
 *
 * Setiap skrip uji di `uji/audit/` dan `uji/e2e/` wajib:
 *   - impor PERTAMA `./_pengaman` (yang memuat env staging lebih dulu);
 *   - memanggil `pastikanStaging(` SEBELUM kueri Prisma, peramban, atau fetch pertama;
 *   - kalau memakai server (BASE / masukHrd / peramban): `pastikanStaging({ server: BASE })`;
 *   - tidak menyalakan server Next sendiri dan tidak menunjuk URL Vercel/produksi.
 * Pembersih hanya boleh menyaring data bertanda uji.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

let lolos = 0;
let gagal = 0;
function benar(judul: string, nilai: boolean) {
  if (nilai) {
    lolos++;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal++;
    console.log(`  ✗ ${judul}`);
  }
}

const FOLDER = ['uji/audit', 'uji/e2e'];

console.log('\nPengaman bersama (uji/audit/_pengaman.ts)');
{
  const p = readFileSync('uji/audit/_pengaman.ts', 'utf8');
  benar('memuat env staging lewat scripts/_staging-env, sebagai impor pertama', /^import '\.\.\/\.\.\/scripts\/_staging-env';/m.test(p) && p.indexOf("import '../../scripts/_staging-env'") < p.indexOf("import {"));
  benar('memeriksa APP_LINGKUNGAN = staging', p.includes("lingkungan !== 'staging'"));
  benar('memeriksa ref staging di host database', p.includes("REF_STAGING = 'urckafwpgzgbvdyyjwjj'") && p.includes('host.includes(REF_STAGING)'));
  benar('menolak ref produksi', p.includes('PRODUKSI_REF'));
  benar('memeriksa suratDitahan()', p.includes('suratDitahan()'));
  benar("alamat alihan sah ditulis tetap: infarmdataanalyst@gmail.com", p.includes("ALAMAT_ALIHAN_UJI = 'infarmdataanalyst@gmail.com'"));
  benar('mode ALIHKAN butuh alamat PERSIS sama', p.includes('alamatAlihan() === ALAMAT_ALIHAN_UJI'));
  benar('kirim langsung = mode tidak sah', p.includes('if (kirimLangsungUji()) return null;'));
  benar("bawaan mode = TAHAN", p.includes("opsi.surat ?? 'TAHAN'"));
  benar('mode surat SERVER ikut diperiksa (lencana STAGING)', p.includes('modeSuratServer()') && p.includes('semua surat dialihkan ke'));
  benar('memeriksa server hanya di 127.0.0.1', p.includes("startsWith('127.0.0.1:')"));
  benar('tidak pernah menulis berkas env', !/writeFileSync|appendFileSync/.test(p));
}

console.log('\nPembungkus Prisma server staging (scripts/_prisma-ulang.cjs) — BUG-034');
{
  const u = readFileSync('scripts/_prisma-ulang.cjs', 'utf8');
  benar('kueri mentah TIDAK ditimpa di tingkat klien (lepas dari transaksi)', !/client:\s*\{[\s\S]*?\$queryRaw/.test(u));
  benar('kueri mentah diulang lewat ekstensi query', /\$queryRaw: ulangMentah\(/.test(u));
}

for (const folder of FOLDER) {
  if (!existsSync(folder)) continue;
  for (const nama of readdirSync(folder).filter((f) => f.endsWith('.ts') && !f.startsWith('_') && !f.endsWith('.d.ts'))) {
    const jalur = join(folder, nama).replace(/\\/g, '/');
    const s = readFileSync(jalur, 'utf8');
    console.log(`\n${jalur}`);
    const impor = s.match(/^import .*$/m)?.[0] ?? '';
    benar('impor pertama = ./_pengaman', /from '(\.\.\/audit|\.)\/_pengaman';$/.test(impor));
    const panggil = s.indexOf('await pastikanStaging(');
    benar('memanggil pastikanStaging()', panggil > 0);
    const badanUtama = s.slice(s.indexOf('async function main('));
    const iPanggil = badanUtama.indexOf('await pastikanStaging(');
    for (const [label, pola] of [
      ['kueri Prisma', /\bprisma\.(?!\$disconnect)/],
      ['peramban', /chromium\.launch\(/],
      ['fetch / masukHrd', /\b(fetch|masukHrd|hrd)\(/],
    ] as const) {
      const m = badanUtama.match(pola);
      if (m && m.index !== undefined) benar(`pengaman dipanggil sebelum ${label} pertama`, iPanggil >= 0 && iPanggil < m.index);
    }
    if (/\bBASE\b|masukHrd|chromium/.test(s)) benar('memakai server → pastikanStaging({ server: BASE })', /pastikanStaging\(\{ server: BASE(, surat: '(TAHAN|ALIHKAN)')? \}\)/.test(s));
    benar('tidak menyalakan server Next sendiri', !/from 'next'|next\(\{ dev/.test(s));
    benar('tidak menunjuk URL Vercel / produksi', !/vercel\.app|aeadrpxrfyavguiemxpn/.test(s));
    if (/deleteMany/.test(s)) {
      benar('tidak ada deleteMany tanpa syarat', !/deleteMany\(\s*\{\s*\}\s*\)|deleteMany\(\)/.test(s));
      if (nama === 'bersihkan.ts') {
        benar('pembersih menyaring data bertanda uji', /startsWith: 'uji-audit\.'/.test(s) && /startsWith: 'UJI-AUDIT —'/.test(s));
      } else {
        // Di luar pembersih, penghapusan hanya atas baris yang baru dibuat skrip
        // itu sendiri — ditandai tertulis supaya terbaca saat ditinjau.
        const baris = s.split('\n');
        const tanpaTanda = baris.filter(
          (b, i) => /deleteMany/.test(b) && !/milik skrip ini/.test(baris.slice(Math.max(0, i - 3), i).join('\n')),
        );
        benar('setiap deleteMany di luar pembersih ditandai "milik skrip ini"', tanpaTanda.length === 0);
      }
    }
  }
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
