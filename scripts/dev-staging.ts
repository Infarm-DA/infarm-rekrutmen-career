/**
 * Server PENGEMBANGAN di laptop yang memakai database STAGING (22 Oktober 2026).
 *
 *   npm run dev:staging                 # http://localhost:3200
 *   npm run dev:staging -- --port 3300
 *
 * `npm run dev` biasa memuat `.env` — database, SMTP, dan IMAP PRODUKSI. Untuk
 * mencoba fitur di layar tanpa menyentuh data pelamar sungguhan, pakai ini.
 *
 * Tidak menulis apa pun ke database selain yang Anda lakukan di layar: tidak
 * ada seed, tidak ada data contoh.
 *
 * Pengamannya sama dengan `uji:alur`:
 *  - `_staging-env` (impor PERTAMA) memuat `.env.staging`, menolak isinya kalau
 *    menunjuk produksi, dan MENGOSONGKAN kunci `.env` yang tidak disebut di
 *    `.env.staging` — SMTP/IMAP/Supabase produksi tidak terbawa.
 *  - Database wajib bertanda staging (`PENANDA_STAGING`).
 *  - Aplikasi sendiri menolak start kalau ref database/kotak suratnya produksi,
 *    dan menampilkan lencana STAGING di bilah atas.
 *
 * Surat: tanpa SMTP di `.env.staging`, semua surat DITAHAN. Dengan SMTP kotak
 * uji + `MAIL_UJI_KIRIM_LANGSUNG=true`, surat DIKIRIM seperti produksi — hanya
 * ke tujuan yang diizinkan (K2). Isinya (termasuk tautan) selalu dicatat di
 * `uji/hasil/surat-dev-staging.jsonl`.
 *
 * Folder build sendiri (`.next-dev-staging/`): berbagi `.next/` dengan
 * `npm run dev` yang sedang jalan membuat keduanya rusak (lihat "Jebakan" di
 * CLAUDE.md).
 */
import { ENV_STAGING } from './_staging-env';
import { suratDitahan } from '../src/lib/env';
import { keteranganLencanaUji } from '../src/lib/lingkungan';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { prisma } from '../src/lib/prisma';
import { arg, pastikanPenanda } from './_staging';

const PORT = Number(arg('port') ?? 3200);
const BASE = `http://localhost:${PORT}`;
const AKAR = process.cwd();
// Garis miring biasa: NODE_OPTIONS memakan garis miring terbalik jalur Windows.
const PRISMA_ULANG = resolve(AKAR, 'scripts', '_prisma-ulang.cjs').split('\\').join('/');

async function main() {
  await pastikanPenanda(prisma);
  await prisma.$disconnect();

  mkdirSync(join(AKAR, 'uji', 'hasil'), { recursive: true });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...ENV_STAGING,
    APP_BASE_URL: BASE,
    NEXTAUTH_URL: BASE,
    SURAT_UJI_BERKAS: resolve(AKAR, 'uji', 'hasil', 'surat-dev-staging.jsonl'),
    // Port uji tambahan (mis. 3400 untuk uji menyeluruh di samping server 3300 milik
    // pemilik) memakai folder build SENDIRI: dua next dev pada satu folder saling merusak.
    NEXT_DIST_DIR: PORT === 3200 || PORT === 3300 ? '.next-dev-staging' : `.next-dev-staging-${PORT}`,
    NEXT_TELEMETRY_DISABLED: '1',
    // Pengulang sambungan Prisma — sama dengan server uji; kode aplikasi tidak berubah.
    NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --require "${PRISMA_ULANG}"`.trim(),
  };

  console.log(`\n━━ Server STAGING di ${BASE}`);
  // BUG-033: bunyinya dari fungsi yang SAMA dengan pengirim & lencana STAGING
  // (suratDitahan + keteranganLencanaUji) — dulu hanya membaca
  // MAIL_UJI_KIRIM_LANGSUNG, sehingga surat yang DIALIHKAN dan benar-benar
  // terkirim dicetak "surat ditahan".
  const surat = keteranganLencanaUji(env, !suratDitahan()).replace(/^Lingkungan uji — /, '');
  console.log(`   database: ${process.env.STAGING_PROJECT_REF}  ·  ${surat}  ·  catatan: uji/hasil/surat-dev-staging.jsonl`);
  console.log('   Pastikan lencana STAGING terlihat di bilah atas. Ctrl+C untuk berhenti.\n');

  // -H 127.0.0.1: GHSA-p293-qw3h-jr36 (RCE next@14 di server Windows) — server di
  // laptop tidak boleh terjangkau perangkat lain di jaringan yang sama.
  const server = spawn(`npx next dev --webpack -H 127.0.0.1 -p ${PORT}`, { shell: true, env, stdio: 'inherit' });
  server.on('exit', (kode) => process.exit(kode ?? 0));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
