/**
 * UJI ALUR ujung ke ujung — HANYA ke staging (keputusan HRD 21 Oktober 2026).
 *
 *   npm run uji:alur                       # pakai data staging yang ADA, nyalakan server lokal, uji, cek:konsistensi
 *   npm run uji:alur -- --isi-ulang        # KOSONGKAN staging & isi data contoh dulu (seed:staging --dari-nol)
 *   npm run uji:alur -- --base https://…   # uji Preview Vercel yang memakai database staging
 *   npm run uji:alur -- --base http://127.0.0.1:3400   # server dev:staging --port 3400 yang sudah menyala (tanpa build)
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
 *
 * **Bawaannya TIDAK lagi mengosongkan staging** (keputusan 22 Oktober 2026):
 * staging berisi psikotes salinan produksi + data yang diisi HRD sendiri, dan
 * seed `--dari-nol` menghapus semuanya. Mengisi ulang harus diminta tegas
 * (`--isi-ulang`; `--tanpa-seed` lama tetap diterima, dan tidak berarti apa-apa
 * lagi). Sebelum server dinyalakan, `periksaDataUji()` memastikan data yang
 * dibutuhkan skenario ada — yang kurang disebut satu per satu, bukan dibiarkan
 * jadi puluhan skenario gagal. Skenario MENAMBAH data ("Uji …", "Contoh …",
 * kandidat `@contoh.test`) dan tidak membersihkannya.
 */
import { ENV_STAGING } from './_staging-env';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AKUN_UJI, LOWONGAN_UJI, arg } from './_staging';

const AKAR = process.cwd();
const HASIL = join(AKAR, 'uji', 'hasil');
const PORT = Number(arg('port') ?? 3100);
const BASE = (arg('base') ?? `http://localhost:${PORT}`).replace(/\/$/, '');
const LOKAL = !arg('base');
const MULAI = new Date();
/**
 * Keluaran setiap lari di folder BERTANGGAL sendiri (T116, 16 November 2026):
 * `uji/hasil/alur-<YYYY-MM-DD-HHmmss WIB>/` berisi hasil.json, laporan.md,
 * laporan-html/, artefak/, dan (server lokal) surat-tertahan.jsonl. Dulu skrip
 * MENGHAPUS uji/hasil/hasil.json & surat-tertahan.jsonl di awal, sebelum data
 * diperiksa, dan Playwright mengosongkan uji/hasil/artefak & laporan-html.
 * Sekarang tidak ada satu pun berkas di uji/hasil yang dihapus atau ditimpa.
 */
const STEMPEL = new Date(MULAI.getTime() + 7 * 3_600_000).toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '');
const KELUARAN = join(HASIL, `alur-${STEMPEL}`);
/**
 * Surat tertahan: server LOKAL (3100) menulis ke folder lari ini. Server LUAR
 * (`--base`, mis. dev:staging 3400) menulis ke berkasnya sendiri — bawaan
 * dev:staging `uji/hasil/surat-dev-staging.jsonl`, bisa diganti `--surat` — yang
 * juga dipakai skenario untuk membaca tautan. Laporan hanya menghitung surat
 * yang dicatat SESUDAH lari ini mulai.
 */
const SURAT = LOKAL
  ? join(KELUARAN, 'surat-tertahan.jsonl')
  : resolve(AKAR, arg('surat') ?? join('uji', 'hasil', 'surat-dev-staging.jsonl'));
// Garis miring biasa: NODE_OPTIONS memakan garis miring terbalik jalur Windows.
const PRISMA_ULANG = resolve(AKAR, 'scripts', '_prisma-ulang.cjs').split('\\').join('/');

const envUji: NodeJS.ProcessEnv = {
  ...process.env,
  ...ENV_STAGING,
  // Uji alur TIDAK PERNAH mengirim langsung, walau `.env.staging` menyalakannya
  // untuk `dev:staging` (22 Oktober 2026): ratusan surat skenario ke alamat
  // `@contoh.test` akan memakan jatah kirim hosting yang dipakai bersama produksi.
  // Tanpa saklar ini surat ditahan (atau dialihkan ke MAIL_ALIHKAN_KE kalau diisi).
  MAIL_UJI_KIRIM_LANGSUNG: '',
  UJI_BASE_URL: BASE,
  SURAT_UJI_BERKAS: SURAT,
  // Dibaca uji/playwright.config.ts: hasil.json, laporan-html, artefak.
  UJI_ALUR_KELUARAN: KELUARAN,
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
  const berkas = join(KELUARAN, 'hasil.json');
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

  const surat = (existsSync(SURAT) ? readFileSync(SURAT, 'utf8').split('\n').filter(Boolean) : []).filter(
    // Berkas server luar dipakai bersama lari lain — hanya yang dicatat sesudah lari ini mulai.
    (b) => LOKAL || new Date((JSON.parse(b) as { waktu?: string }).waktu ?? 0).getTime() >= MULAI.getTime(),
  );
  const keluar = surat
    .map((b) => JSON.parse(b) as { tujuanAsli: string[]; dikirimKe: string | null })
    .flatMap((s) => s.tujuanAsli)
    .filter((t) => !/@contoh\.test$/i.test(t));

  const ringkas = [
    `Laporan uji alur — ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`,
    `Sasaran: ${BASE} · database ${process.env.STAGING_PROJECT_REF}`,
    `Keluaran: ${KELUARAN}`,
    `Berkas surat: ${SURAT}${LOKAL ? '' : ' (hanya surat sesudah lari ini mulai)'}`,
    '',
    ...baris,
    '',
    `Skenario: ${lolos} lolos · ${temuan} temuan diketahui · ${gagal} gagal`,
    `Surat tertahan: ${surat.length}${keluar.length ? ` — ${keluar.length} tujuan BUKAN @contoh.test: ${[...new Set(keluar)].join(', ')}` : ' (semua tujuan @contoh.test)'}`,
    `cek:konsistensi: ${kodeKonsistensi === 0 ? 'BERES' : `TIDAK BERES (kode ${kodeKonsistensi})`}`,
  ];
  const teks = ringkas.join('\n');
  console.log(`\n${teks}\n`);
  writeFileSync(join(KELUARAN, 'laporan.md'), `\`\`\`\n${teks}\n\`\`\`\n`, 'utf8');
  return gagal === 0 && kodeKonsistensi === 0;
}

/**
 * Data yang dibutuhkan skenario di `uji/alur/` — BACA saja. Kosong = lengkap.
 * Dibaca dengan PrismaClient dari `.env.staging` (sudah dimuat `_staging-env`).
 */
async function periksaDataUji(): Promise<string[]> {
  const { prisma } = await import('../src/lib/prisma');
  const kurang: string[] = [];
  try {
    if ((await prisma.catatanPengaturan.count({ where: { jenis: 'PENANDA_STAGING' } })) === 0) {
      kurang.push('penanda staging (PENANDA_STAGING) — database ini belum pernah disiapkan seed:staging');
    }
    for (const a of Object.values(AKUN_UJI)) {
      if (!(await prisma.hrdUser.findUnique({ where: { email: a.email }, select: { id: true } }))) {
        kurang.push(`akun ${a.email} (password = UJI_PASSWORD di .env.staging)`);
      }
    }
    for (const kode of ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT']) {
      const t = await prisma.testDefinition.findUnique({
        where: { code: kode },
        select: { isActive: true, _count: { select: { items: true } } },
      });
      if (!t || !t.isActive || t._count.items === 0) kurang.push(`tes ${kode} aktif dengan bank soal (npm run staging:salin-psikotes)`);
    }
    // Lowongan contoh yang dipakai skenario lewat `lowonganContoh()` — susunannya di tabel CLAUDE.md.
    for (const [kunci, posisi] of Object.entries(LOWONGAN_UJI)) {
      if (kunci === 'G') continue;
      if (!(await prisma.position.findFirst({ where: { posisi }, select: { id: true } }))) {
        kurang.push(`lowongan contoh ${kunci} — posisi "${posisi}"`);
      }
    }
    if (!(await prisma.agreementDoc.findFirst({ where: { akarId: null, publishedAt: { not: null } }, select: { id: true } }))) {
      kurang.push('naskah SoW pustaka yang sudah terbit');
    }
    for (const peran of ['FORM', 'UJIAN', 'PRESCREENING'] as const) {
      const ada = await prisma.screeningForm.findFirst({
        where: { peran, akarId: null, arsipPada: null, publishedAt: { not: null } },
        select: { id: true },
      });
      if (!ada) kurang.push(`form ${peran} di pustaka yang sudah terbit (versi pertama)`);
    }
  } finally {
    await prisma.$disconnect();
  }
  return kurang;
}

async function main() {
  if (existsSync(KELUARAN)) {
    console.error(`✗ Folder keluaran ${KELUARAN} sudah ada — tidak ditimpa. Ulangi sesaat lagi.`);
    process.exit(1);
  }
  mkdirSync(KELUARAN, { recursive: true });
  console.log(`Keluaran lari ini: ${KELUARAN}`);

  if (process.argv.includes('--isi-ulang')) {
    langkah('Mengisi ulang data contoh staging (--isi-ulang: staging DIKOSONGKAN)');
    if (jalankan('npx tsx scripts/seed-staging.ts --dari-nol') !== 0) process.exit(1);
  }

  langkah('Memeriksa data yang dibutuhkan skenario');
  const kurang = await periksaDataUji();
  if (kurang.length > 0) {
    console.error(
      `✗ Data staging belum lengkap untuk uji alur — tidak ada yang diubah:\n${kurang.map((k) => `   - ${k}`).join('\n')}\n` +
        '  Siapkan dulu (lihat CLAUDE.md "Data yang dibutuhkan uji alur"), atau --isi-ulang kalau staging boleh dikosongkan.',
    );
    process.exit(1);
  }
  console.log('✓ Lengkap.');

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
      if (jalankan('npx next build --webpack', envServer) !== 0) process.exit(1);
    }
    langkah(`Menyalakan server staging di ${BASE} (${dev ? 'next dev' : 'next start'}, folder .next-uji)`);
    // -H 127.0.0.1: GHSA-p293-qw3h-jr36 (RCE next@14 di server Windows) — server
    // uji di laptop tidak boleh terjangkau perangkat lain di jaringan yang sama.
    server = spawn(`npx next ${dev ? 'dev --webpack' : 'start'} -H 127.0.0.1 -p ${PORT}`, {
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
