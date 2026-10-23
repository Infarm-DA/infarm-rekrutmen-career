/**
 * Cadangan tujuh tabel yang disentuh migrasi tafsir berversi — SEBELUM
 * `db:deploy` (daftar periksa docs/pasang-produksi-tafsir-2026-10.md, langkah B2).
 *
 *   node scripts/cadangan-tafsir.cjs
 *
 * HANYA MEMBACA produksi (`.env` → DIRECT_URL): `pg_dump -Fc` lalu hitung baris
 * per tabel dengan transaksi read-only, dan hitung baris di DALAM berkas dump
 * (`pg_restore` ke teks, bukan ke database). Keduanya harus sama.
 *
 * - Kata sandi lewat PGPASSWORD ke proses anak saja — tidak dicetak, tidak
 *   tertinggal di terminal.
 * - Berkas disimpan di LUAR repo (CADANGAN_DIR, bawaan C:/Users/LENOVO/cadangan-infarm);
 *   folder di dalam repo ditolak, supaya data pelamar tidak ikut ter-commit.
 * - Klien PostgreSQL di PG_BIN (bawaan C:/Users/LENOVO/pgsql-klien/pgsql/bin),
 *   versinya harus >= versi server (produksi 17.6, 23 Oktober 2026).
 *
 * CommonJS tanpa Prisma: Prisma memuat `.env` sendiri, dan skrip cadangan tidak
 * butuh apa pun selain klien PostgreSQL.
 */
const { existsSync, mkdirSync, readFileSync, statSync } = require('node:fs');
const { resolve, relative, isAbsolute } = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO = resolve(__dirname, '..');
const PG_BIN = process.env.PG_BIN || 'C:/Users/LENOVO/pgsql-klien/pgsql/bin';
const DIR = resolve(process.env.CADANGAN_DIR || 'C:/Users/LENOVO/cadangan-infarm');
const TABEL = ['test_results', 'hasil_terkirim', 'norm_tables', 'profile_rules', 'profile_references', 'dimension_references', 'test_definitions'];

function berhenti(pesan) {
  console.error(`\n✗ ${pesan}\n`);
  process.exit(1);
}

const rel = relative(REPO, DIR);
if (!rel.startsWith('..') && !isAbsolute(rel)) berhenti(`CADANGAN_DIR (${DIR}) ada di dalam repo — pilih folder di luar repo.`);
for (const exe of ['pg_dump', 'pg_restore', 'psql']) {
  if (!existsSync(resolve(PG_BIN, `${exe}.exe`)) && !existsSync(resolve(PG_BIN, exe))) berhenti(`${exe} tidak ada di ${PG_BIN} (isi PG_BIN).`);
}

const env = {};
for (const b of readFileSync(resolve(REPO, '.env'), 'utf8').split(/\r?\n/)) {
  const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(b);
  if (m) env[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
}
if (!env.DIRECT_URL) berhenti('DIRECT_URL tidak ada di .env.');
const u = new URL(env.DIRECT_URL);
const sandi = decodeURIComponent(u.password);
u.password = '';
u.search = '';
const ref = /postgres\.([a-z0-9]+)/.exec(decodeURIComponent(u.username))?.[1] ?? u.hostname;
const anak = { ...process.env, PGPASSWORD: sandi };
const jalankan = (exe, args) => spawnSync(resolve(PG_BIN, exe), args, { env: anak, encoding: 'utf8', maxBuffer: 1 << 30 });

const versiKlien = jalankan('pg_dump', ['--version']).stdout.trim();
const versiServer = jalankan('psql', [u.toString(), '-At', '-c', 'show server_version']);
if (versiServer.status !== 0) berhenti(versiServer.stderr);
const angka = (s) => (/(\d+)\.(\d+)/.exec(s) || []).slice(1).map(Number);
const [km, kn] = angka(versiKlien);
const [sm, sn] = angka(versiServer.stdout);
console.log(`sasaran   : ref ${ref} (${u.hostname}:${u.port})`);
console.log(`klien     : ${versiKlien}`);
console.log(`server    : PostgreSQL ${versiServer.stdout.trim()}`);
if (km < sm || (km === sm && kn < sn)) berhenti('pg_dump lebih tua daripada server — pasang klien yang lebih baru.');

mkdirSync(DIR, { recursive: true });
const waktu = new Date();
const cap = waktu.toISOString().replace(/[-:]/g, '').slice(0, 15);
const berkas = resolve(DIR, `cadangan-sebelum-tafsir-${cap}Z.dump`);
const d = jalankan('pg_dump', [u.toString(), '-Fc', '--lock-wait-timeout=10s', '--no-owner', ...TABEL.flatMap((t) => ['-t', `public.${t}`]), '-f', berkas]);
if (d.status !== 0) berhenti(d.stderr);

const q = 'set default_transaction_read_only = on; ' + TABEL.map((t) => `select '${t}', count(*) from public.${t}`).join(' union all ');
const c = jalankan('psql', [u.toString(), '-AtF', '\t', '-v', 'ON_ERROR_STOP=1', '-c', q]);
if (c.status !== 0) berhenti(c.stderr);
const diDb = Object.fromEntries(c.stdout.trim().split('\n').filter((l) => l.includes('\t')).map((l) => [l.split('\t')[0], Number(l.split('\t')[1])]));

const r = jalankan('pg_restore', ['--data-only', '-f', '-', berkas]);
if (r.status !== 0) berhenti(r.stderr);
const diDump = {};
let tabel = null;
// CRLF di Windows: tanpa \r? baris penutup "\." tidak dikenali.
for (const baris of r.stdout.split(/\r?\n/)) {
  const m = /^COPY public\.(\w+) /.exec(baris);
  if (m) { tabel = m[1]; diDump[tabel] = 0; continue; }
  if (tabel && baris === '\\.') { tabel = null; continue; }
  if (tabel) diDump[tabel] += 1;
}

console.log(`waktu     : ${waktu.toISOString()} (UTC) · ${waktu.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB`);
console.log(`berkas    : ${berkas} (${statSync(berkas).size} byte)\n`);
let cocok = true;
for (const t of TABEL) {
  const sama = diDb[t] === diDump[t];
  cocok &&= sama;
  console.log(`  ${t.padEnd(22)} database ${String(diDb[t]).padStart(6)} · dump ${String(diDump[t] ?? '—').padStart(6)}  ${sama ? 'cocok' : 'BEDA'}`);
}
if (!cocok) berhenti('Jumlah baris di dump berbeda dari database — jangan lanjut ke langkah C.');
console.log('\nCadangan lengkap. Catat waktu & nama berkas di atas di daftar periksa.');
