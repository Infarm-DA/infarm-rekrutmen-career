/**
 * PENGAMAN SKRIP STAGING — wajib jadi impor PERTAMA setiap skrip staging.
 *
 *   import './_staging-env';      // sebelum apa pun yang menyentuh prisma
 *
 * Diimpor demi efek sampingnya: memuat `.env.staging` lalu MENGHENTIKAN proses
 * sebelum satu sambungan database pun dibuka kalau sasarannya bukan staging.
 * Urutan impor dievaluasi berurutan, jadi PrismaClient yang dibuat modul
 * sesudahnya sudah membaca URL staging.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 *
 *  - **Nilai `.env.staging` MENANG** atas yang sudah ada di shell. Kalau
 *    sebaliknya, `DATABASE_URL` yang kebetulan tertinggal di terminal (dari
 *    pekerjaan di produksi) mengalahkan berkas staging tanpa ada yang tahu.
 *  - **Kunci yang ada di `.env` tapi tidak di `.env.staging` DIKOSONGKAN.**
 *    Prisma dan Next sama-sama memuat `.env` sendiri, tanpa menimpa yang sudah
 *    ada — kunci yang dikosongkan tetap kosong, sedangkan yang tidak disebut
 *    terisi nilai PRODUKSI (SMTP, IMAP, kunci Supabase).
 *  - **Ref harus SAMA dengan `STAGING_PROJECT_REF`**, bukan sekadar "bukan
 *    produksi": URL yang salah tempel dari proyek lain pun tertangkap.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRODUKSI_REF, periksaLingkungan, refSupabase } from '../src/lib/lingkungan';

/** Bisa diganti lewat `STAGING_ENV_BERKAS` (mis. `.env.staging.lokal` untuk Postgres di mesin sendiri). */
export const BERKAS_ENV_STAGING = process.env.STAGING_ENV_BERKAS || '.env.staging';

/** `STAGING_PROJECT_REF=lokal`: Postgres di localhost, bukan proyek Supabase. */
export const REF_LOKAL = 'lokal';

function hostLokal(url: string): boolean {
  try {
    const h = new URL(url).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
  } catch {
    return false;
  }
}

/** Pembaca `.env` sederhana: KUNCI=nilai, tanda kutip dibuang, `#` = komentar. */
export function bacaBerkasEnv(teks: string): Record<string, string> {
  const hasil: Record<string, string> = {};
  for (const mentah of teks.split(/\r?\n/)) {
    const baris = mentah.trim();
    if (!baris || baris.startsWith('#')) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(baris);
    if (!m) continue;
    let nilai = m[2].trim();
    if ((nilai.startsWith('"') && nilai.endsWith('"')) || (nilai.startsWith("'") && nilai.endsWith("'"))) {
      nilai = nilai.slice(1, -1);
    } else {
      nilai = nilai.replace(/\s+#.*$/, '');
    }
    hasil[m[1]] = nilai;
  }
  return hasil;
}

function berhenti(pesan: string[]): never {
  console.error('\n✗ DIHENTIKAN — bukan lingkungan staging.\n');
  for (const p of pesan) console.error(`  - ${p}`);
  console.error('\nTidak ada yang disambungi. Lihat bagian "Staging & uji alur" di CLAUDE.md.\n');
  process.exit(2);
}

/** Variabel yang dimuat dari `.env.staging`, untuk diteruskan ke proses anak. */
export const ENV_STAGING: Record<string, string> = {};

(function muat() {
  const akar = process.cwd();
  const berkas = join(akar, BERKAS_ENV_STAGING);
  if (!existsSync(berkas)) {
    berhenti([`${BERKAS_ENV_STAGING} tidak ada. Salin .env.staging.example lalu isi dengan proyek Supabase STAGING.`]);
  }
  const staging = bacaBerkasEnv(readFileSync(berkas, 'utf8'));
  const produksi = existsSync(join(akar, '.env')) ? bacaBerkasEnv(readFileSync(join(akar, '.env'), 'utf8')) : {};

  for (const kunci of Object.keys(produksi)) {
    if (!(kunci in staging)) ENV_STAGING[kunci] = '';
  }
  Object.assign(ENV_STAGING, staging);
  Object.assign(process.env, ENV_STAGING);

  const tolak: string[] = [];
  if (process.env.APP_LINGKUNGAN !== 'staging') tolak.push('APP_LINGKUNGAN harus "staging" di .env.staging.');
  const ref = process.env.STAGING_PROJECT_REF?.trim();
  if (!ref) tolak.push('STAGING_PROJECT_REF belum diisi (project ref Supabase staging).');
  if (ref === PRODUKSI_REF) tolak.push('STAGING_PROJECT_REF berisi ref PRODUKSI.');
  for (const kunci of ['DATABASE_URL', 'DIRECT_URL'] as const) {
    const url = process.env[kunci];
    const r = refSupabase(url);
    if (!url) tolak.push(`${kunci} belum diisi.`);
    else if (r === PRODUKSI_REF) tolak.push(`${kunci} menunjuk proyek PRODUKSI (${PRODUKSI_REF}).`);
    else if (ref === REF_LOKAL) {
      // Postgres di mesin ini sendiri — tidak mungkin produksi. Dipakai untuk
      // mencoba uji alur tanpa proyek Supabase.
      if (!hostLokal(url)) tolak.push(`STAGING_PROJECT_REF=${REF_LOKAL} hanya untuk database di localhost; ${kunci} menunjuk host lain.`);
    } else if (ref && r !== ref) {
      tolak.push(`${kunci} menunjuk proyek "${r ?? 'tak dikenal'}", bukan STAGING_PROJECT_REF "${ref}".`);
    }
  }
  tolak.push(...periksaLingkungan(process.env));
  if (tolak.length) berhenti([...new Set(tolak)]);
})();
