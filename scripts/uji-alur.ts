/**
 * UJI ALUR ujung ke ujung — HANYA ke staging (keputusan HRD 21 Oktober 2026).
 *
 *   npm run uji:alur                       # seed ulang, nyalakan server lokal, uji, cek:konsistensi
 *   npm run uji:alur -- --tanpa-seed       # pakai data staging yang sudah ada
 *   npm run uji:alur -- --base https://…   # uji Preview Vercel yang memakai database staging
 *   npm run uji:alur -- --grep "Izin"      # hanya skenario yang namanya cocok
 *   npm run uji:alur -- --dev              # next dev alih-alih build + start (lebih cepat dinyalakan, kurang stabil)
 *
 * Urutan pengamannya:
 *  1. `_staging-env` (impor pertama) menolak `.env.staging` yang menunjuk produksi;
 *  2. seed menolak database berisi akun tanpa penanda staging;
 *  3. uji menolak database tanpa penanda, lalu menolak server yang tidak
 *     menampilkan lencana STAGING — akun uji hanya ada di staging, jadi server
 *     produksi bahkan tidak bisa dimasuki.
 *
 * Server lokal memakai `.next-uji/`, bukan `.next/`: build/dev yang berbagi
 * folder saling mematikan (lihat "Jebakan" di CLAUDE.md).
 */
import { ENV_STAGING } from './_staging-env';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { arg } from './_staging';

const AKAR = process.cwd();
const HASIL = join(AKAR, 'uji', 'hasil');
const PORT = Number(arg('port') ?? 3100);
const BASE = (arg('base') ?? `http://localhost:${PORT}`).replace(/\/$/, '');
const LOKAL = !arg('base');
const SURAT = resolve(HASIL, 'surat-tertahan.jsonl');
// Garis miring biasa: NODE_OPTIONS memakan garis miring terbalik jalur Windows.
const PRISMA_ULANG = resolve(AKAR, 'scripts', '_prisma-ulang.cjs').split('\\').join('/');

const envUji: NodeJS.ProcessEnv = {
  ...process.env,
  ...ENV_STAGING,
  UJI_BASE_URL: BASE,
  SURAT_UJI_BERKAS: SURAT,
  ...(LOKAL ? { APP_BASE_URL: BASE, NEXTAUTH_URL: BASE } : {}),
};

function langkah(judul: string) {
  console.log(`\n━━ ${judul}`);
}

function jalankan(perintah: string, env = envUji): number {
  return spawnSync(perintah, { stdio: 'inherit', shell: true, env }).status ?? 1;
}

function hentikan(p: ChildProcess | null) {
  if (!p?.pid) return;
  if (process.platform === 'win32') spawnSync(`taskkill /pid ${p.pid} /T /F`, { shell: true, stdio: 'ignore' });
  else p.kill('SIGTERM');
}

async function tungguServer(batasMs: number) {
  const mulai = Date.now();
  while (Date.now() - mulai < batasMs) {
    try {
      const r = await fetch(`${BASE}/hrd/login`);
      if (r.status < 500) return true;
    } catch {
      /* belum menyala */
    }
    await new Promise((s) => setTimeout(s, 2000));
  }
  return false;
}

type Spek = { title: string; file?: string; specs?: Spek[]; suites?: Spek[]; tests?: Uji[] };
type Uji = {
  annotations?: { type: string; description?: string }[];
  results?: { status: string; error?: { message?: string } }[];
  status?: string;
};

function laporan(kodeKonsistensi: number) {
  const berkas = join(HASIL, 'hasil.json');
  const baris: string[] = [];
  let gagal = 0;
  let lolos = 0;
  let temuan = 0;
  if (existsSync(berkas)) {
    const json = JSON.parse(readFileSync(berkas, 'utf8')) as { suites: Spek[] };
    const telusuri = (s: Spek, induk: string[]) => {
      for (const sp of s.specs ?? []) {
        for (const t of (sp as unknown as { tests: Uji[] }).tests ?? []) {
          const status = t.results?.[t.results.length - 1]?.status ?? 'skipped';
          const tk = (t.annotations ?? []).filter((a) => a.type === 'temuan-diketahui');
          const nama = [...induk, sp.title].filter(Boolean).join(' › ');
          if (status === 'passed' || status === 'expected') {
            if (tk.length) {
              temuan += 1;
              baris.push(`  ⚠ TEMUAN DIKETAHUI  ${nama}`);
              for (const a of tk) baris.push(`      ${a.description}`);
            } else {
              lolos += 1;
              baris.push(`  ✓ LOLOS             ${nama}`);
            }
          } else if (status === 'skipped') {
            baris.push(`  – DILEWATI          ${nama}`);
          } else {
            gagal += 1;
            const pesan = (t.results?.[t.results.length - 1]?.error?.message ?? '').split('\n')[0].slice(0, 200);
            baris.push(`  ✗ GAGAL             ${nama}`);
            if (pesan) baris.push(`      ${pesan.replace(/\u001b\[[0-9;]*m/g, '')}`);
          }
        }
      }
      for (const anak of s.suites ?? []) telusuri(anak, [...induk, anak.title]);
    };
    for (const s of json.suites) telusuri(s, []);
  } else {
    baris.push('  (hasil.json tidak ada — Playwright tidak selesai berjalan)');
    gagal += 1;
  }
  // Nol skenario yang berjalan bukan "semuanya lolos" — biasanya saringan
  // --grep yang salah ketik, dan laporan hijau di situ menyesatkan.
  if (lolos + temuan + gagal === 0) {
    baris.push('  ✗ Tidak ada satu skenario pun yang berjalan.');
    gagal += 1;
  }

  const surat = existsSync(SURAT) ? readFileSync(SURAT, 'utf8').split('\n').filter(Boolean) : [];
  const keluar = surat
    .map((b) => JSON.parse(b) as { tujuanAsli: string[]; dikirimKe: string | null })
    .flatMap((s) => s.tujuanAsli)
    .filter((t) => !/@contoh\.test$/i.test(t));

  const ringkas = [
    `Laporan uji alur — ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
    `Sasaran: ${BASE} · database ${process.env.STAGING_PROJECT_REF}`,
    '',
    ...baris,
    '',
    `Skenario: ${lolos} lolos · ${temuan} temuan diketahui · ${gagal} gagal`,
    `Surat tertahan: ${surat.length}${keluar.length ? ` — ${keluar.length} tujuan BUKAN @contoh.test: ${[...new Set(keluar)].join(', ')}` : ' (semua tujuan @contoh.test)'}`,
    `cek:konsistensi: ${kodeKonsistensi === 0 ? 'BERES' : `TIDAK BERES (kode ${kodeKonsistensi})`}`,
  ];
  const teks = ringkas.join('\n');
  console.log(`\n${teks}\n`);
  writeFileSync(join(HASIL, 'laporan.md'), `\`\`\`\n${teks}\n\`\`\`\n`, 'utf8');
  return gagal === 0 && kodeKonsistensi === 0;
}

async function main() {
  mkdirSync(HASIL, { recursive: true });
  rmSync(SURAT, { force: true });
  rmSync(join(HASIL, 'hasil.json'), { force: true });

  if (!process.argv.includes('--tanpa-seed')) {
    langkah('Mengisi ulang data contoh staging');
    if (jalankan('npx tsx scripts/seed-staging.ts --dari-nol') !== 0) process.exit(1);
  }

  let server: ChildProcess | null = null;
  if (LOKAL) {
    /**
     * Bawaannya BUILD + START, bukan `next dev`. Mode dev mengompilasi route
     * sambil jalan, dan di Windows ia sempat tersangkut di tengah putaran penuh
     * (21 Oktober 2026): satu permintaan tidak pernah dijawab, CPU nol,
     * database diam — lalu setiap skenario sesudahnya habis waktunya. Build
     * juga lebih dekat ke produksi. `--dev` tetap ada untuk iterasi cepat.
     */
    const dev = process.argv.includes('--dev');
    const envServer: NodeJS.ProcessEnv = { ...envUji, NEXT_DIST_DIR: '.next-uji', NEXT_TELEMETRY_DISABLED: '1' };
    if (!dev) {
      langkah('Build aplikasi untuk server uji (folder .next-uji)');
      // Build TANPA pengulang sambungan: tidak ada kueri saat build, dan yang
      // terbit dari build ini tetap kode aplikasi apa adanya.
      if (jalankan('npx next build', envServer) !== 0) process.exit(1);
    }
    langkah(`Menyalakan server staging di ${BASE} (${dev ? 'next dev' : 'next start'}, folder .next-uji)`);
    server = spawn(`npx next ${dev ? 'dev' : 'start'} -p ${PORT}`, {
      shell: true,
      // Server uji (dan HANYA server uji) memuat pengulang sambungan Prisma
      // lewat --require: ia mengisi globalThis.prisma sebelum aplikasi
      // memuat src/lib/prisma. Kode aplikasi tidak berubah sebaris pun.
      env: { ...envServer, NODE_OPTIONS: `${envServer.NODE_OPTIONS ?? ''} --require "${PRISMA_ULANG}"`.trim() },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stdout?.on('data', (d: Buffer) => process.env.UJI_LOG_SERVER && process.stdout.write(d));
    server.stderr?.on('data', (d: Buffer) => process.stderr.write(d));
    const keluar = () => hentikan(server);
    process.on('exit', keluar);
    process.on('SIGINT', () => {
      keluar();
      process.exit(130);
    });
    if (!(await tungguServer(180_000))) {
      console.error('✗ Server tidak menyala dalam 3 menit.');
      hentikan(server);
      process.exit(1);
    }
  }

  let kodeKonsistensi = 1;
  try {
    langkah('Skenario (Playwright)');
    const grep = arg('grep');
    jalankan(`npx playwright test -c uji/playwright.config.ts${grep ? ` --grep "${grep}"` : ''}`);

    langkah('cek:konsistensi ke staging');
    // Diulang hanya kalau gagal karena SAMBUNGAN, bukan karena temuan: temuan
    // ✗ adalah hasil, dan mengulangnya cuma menunda kabar buruk.
    for (let coba = 1; coba <= 3; coba++) {
      const r = spawnSync('npx tsx scripts/cek-konsistensi.ts', {
        shell: true,
        encoding: 'utf8',
        env: { ...envUji, KONSISTENSI_DATABASE_URL: '', KONSISTENSI_ULANG_SAMBUNGAN: '1' },
      });
      const keluaran = `${r.stdout ?? ''}${r.stderr ?? ''}`;
      kodeKonsistensi = r.status ?? 1;
      if (kodeKonsistensi !== 0 && coba < 3 && /Can't reach database server|P1001|P2024/.test(keluaran)) {
        console.log(`  (sambungan putus saat cek:konsistensi — ulang ${coba})`);
        continue;
      }
      process.stdout.write(keluaran);
      break;
    }
  } finally {
    hentikan(server);
  }

  langkah('Laporan');
  process.exit(laporan(kodeKonsistensi) ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
