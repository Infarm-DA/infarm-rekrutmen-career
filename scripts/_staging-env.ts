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
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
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

export { bacaBerkasEnv } from './_baca-env';
import { bacaBerkasEnv } from './_baca-env';

function berhenti(pesan: string[]): never {
  console.error('\n✗ DIHENTIKAN — bukan lingkungan staging.\n');
  for (const p of pesan) console.error(`  - ${p}`);
  console.error('\nTidak ada yang disambungi. Lihat bagian "Staging & uji alur" di CLAUDE.md.\n');
  process.exit(2);
}

/**
 * Berkas `.env` yang akan dimuat Prisma atau Next SENDIRI (23 Oktober 2026).
 *
 * Bukan cuma `.env` di folder kerja: Prisma Client yang ter-generate menyimpan
 * `schemaEnvPath` relatif terhadap LETAK ASLINYA (`node_modules/.prisma/client`
 * → `../../../.env`). Di salinan kode yang `node_modules`-nya junction/symlink ke
 * repo utama (git worktree), jalur itu berujung ke `.env` PRODUKSI repo utama —
 * dan kunci yang tidak disebut `.env.staging` (mis. `SUPABASE_URL`) terisi nilai
 * produksi tanpa satu pun tanda. Terjadi 23 Oktober 2026; yang menangkapnya
 * penolakan boot `periksaLingkungan()`, bukan pengaman ini.
 */
function berkasEnvYangDimuat(akar: string): string[] {
  const calon = [join(akar, '.env'), join(akar, 'prisma', '.env')];
  try {
    calon.push(resolve(realpathSync(join(akar, 'node_modules', '.prisma', 'client')), '..', '..', '..', '.env'));
  } catch {
    // Prisma Client belum di-generate — tidak ada yang akan dimuatnya.
  }
  return [...new Set(calon.map((p) => resolve(p)))].filter((p) => existsSync(p));
}

/** Variabel yang dimuat dari `.env.staging`, untuk diteruskan ke proses anak. */
export const ENV_STAGING: Record<string, string> = {};

/**
 * Klien Prisma yang SUDAH ADA sebelum berkas ini dimuat (24 Oktober 2026).
 *
 * `src/lib/prisma.ts` memakai `globalThis.prisma` yang sudah ada. Kalau klien
 * itu dibuat sebelum `.env.staging` dimuat — urutan impor yang salah, atau
 * `NODE_OPTIONS=--require scripts/_prisma-ulang.cjs` di shell — ia membaca
 * `.env` = PRODUKSI, dan seluruh pengaman di bawah memeriksa `process.env`
 * yang benar sementara kliennya menyambung ke tempat lain. Terjadi 24 Oktober
 * 2026 (pra-peluncuran §5: satu pembacaan penanda staging ke produksi).
 *
 * Satu-satunya klien yang boleh sudah ada: buatan `_prisma-ulang.cjs` di proses
 * ANAK yang env-nya sudah staging (server uji, `next dev` dari dev:staging) —
 * ia mencatat `DATABASE_URL` saat dibuat, dan alamat itu harus sama persis
 * dengan milik staging.
 */
function periksaKlienLebihDulu() {
  const g = globalThis as unknown as { prisma?: unknown; __prismaDibuatDenganUrl?: string | null };
  if (!g.prisma) return;
  if (g.__prismaDibuatDenganUrl && g.__prismaDibuatDenganUrl === process.env.DATABASE_URL) return;
  berhenti([
    'Klien Prisma sudah dibuat SEBELUM .env.staging dimuat — urutan impor/preload salah.',
    'Klien itu membaca .env (produksi). Pastikan _staging-env diimpor PERTAMA, dan',
    'jangan memasang NODE_OPTIONS=--require scripts/_prisma-ulang.cjs di shell.',
  ]);
}

(function muat() {
  const akar = process.cwd();
  const berkas = join(akar, BERKAS_ENV_STAGING);
  if (!existsSync(berkas)) {
    berhenti([`${BERKAS_ENV_STAGING} tidak ada. Salin .env.staging.example lalu isi dengan proyek Supabase STAGING.`]);
  }
  const staging = bacaBerkasEnv(readFileSync(berkas, 'utf8'));
  const produksi: Record<string, string> = {};
  for (const p of berkasEnvYangDimuat(akar)) Object.assign(produksi, bacaBerkasEnv(readFileSync(p, 'utf8')));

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
  periksaKlienLebihDulu();
})();

/**
 * Penegasan untuk skrip penghapus (22 Oktober 2026, temuan audit 10): orangnya
 * mengetik `staging` atau ref proyek staging persis. Lapis kedua di atas
 * penolakan ref produksi di atas — yang dijaga di sini terminal yang salah,
 * bukan berkas yang salah. Mengembalikan false = batal; pemanggil berhenti
 * tanpa menyentuh apa pun.
 */
export async function tegaskanHapusStaging(apa: string): Promise<boolean> {
  const { createInterface } = await import('node:readline/promises');
  const ref = process.env.STAGING_PROJECT_REF?.trim() ?? '';
  console.log(
    `\n${apa} di database STAGING (ref ${ref}). Permanen, tidak bisa dibatalkan.\n` +
      `Ketik "staging" atau "${ref}" untuk melanjutkan, atau Enter untuk batal.`,
  );
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const jawab = (await rl.question('> ')).trim();
  rl.close();
  const ok = jawab === 'staging' || (ref !== '' && jawab === ref);
  if (!ok) console.log('\nDibatalkan. Tidak ada yang berubah.\n');
  return ok;
}
