/**
 * Mencocokkan checksum migrasi yang TERCATAT di database dengan berkas di repo
 * (22 Oktober 2026, temuan audit 5 / X12). BACA SAJA.
 *
 *   npm run cek:checksum-migrasi -- --staging    # .env.staging, lewat _staging-env
 *   npm run cek:checksum-migrasi -- --produksi   # .env — hanya setelah disetujui
 *   npm run cek:checksum-migrasi -- --uji        # uji aturannya sendiri, TANPA database
 *
 * Kenapa ada: Prisma menyimpan sha256 isi `migration.sql` APA ADANYA saat
 * migrasi dipasang. Berkas di index git ber-LF, tapi salinan kerja di laptop
 * Windows bisa ber-CRLF — jadi checksum yang tercatat bergantung pada laptop
 * mana yang menjalankan `db:deploy`. Checksum yang tidak cocok tidak
 * menghentikan `migrate deploy`, tapi `migrate dev` menganggapnya migrasi yang
 * diubah sesudah dipasang dan menawarkan reset database. Sejak 22 Oktober 2026
 * `.gitattributes` memaksa `prisma/migrations/**` ber-LF; skrip ini memeriksa
 * apa yang SUDAH tercatat.
 *
 * Satu-satunya kueri: SELECT atas `_prisma_migrations`. Tidak ada penulisan.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type BarisMigrasi = {
  migration_name: string;
  checksum: string;
  finished_at: Date | null;
  rolled_back_at: Date | null;
  applied_steps_count: number;
};

export type Sidik = { apaAdanya: string; lf: string; crlf: string };

export type Keadaan =
  | 'COCOK_LF'
  | 'COCOK_CRLF'
  | 'TIDAK_COCOK'
  | 'DIPASANG_MANUAL'
  | 'GAGAL'
  | 'DIBATALKAN'
  | 'BELUM_TERPASANG'
  | 'TANPA_BERKAS';

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

/** Sidik satu berkas dalam tiga bentuk: apa adanya, dipaksa LF, dipaksa CRLF. */
export function sidikBerkas(isi: string): Sidik {
  const lf = isi.replace(/\r\n/g, '\n');
  return { apaAdanya: sha(isi), lf: sha(lf), crlf: sha(lf.replace(/\n/g, '\r\n')) };
}

/**
 * Keadaan satu migrasi. "Dipasang manual" = `migrate resolve --applied`
 * (applied_steps_count 0, finished_at terisi) — isinya dijalankan di luar
 * Prisma, mis. `docs/darurat-rls.sql` di SQL Editor. Checksum-nya tetap
 * dibandingkan; keadaan manual didahulukan karena itulah yang perlu dibaca
 * orang.
 */
export function keadaanMigrasi(baris: BarisMigrasi | undefined, sidik: Sidik | undefined): Keadaan {
  if (!baris) return 'BELUM_TERPASANG';
  if (!sidik) return 'TANPA_BERKAS';
  if (baris.rolled_back_at) return 'DIBATALKAN';
  if (!baris.finished_at) return 'GAGAL';
  if (baris.applied_steps_count === 0) return 'DIPASANG_MANUAL';
  if (baris.checksum === sidik.lf) return 'COCOK_LF';
  if (baris.checksum === sidik.crlf) return 'COCOK_CRLF';
  return 'TIDAK_COCOK';
}

const LABEL: Record<Keadaan, string> = {
  COCOK_LF: 'cocok LF',
  COCOK_CRLF: 'cocok CRLF',
  TIDAK_COCOK: 'TIDAK COCOK',
  DIPASANG_MANUAL: 'dipasang manual',
  GAGAL: 'GAGAL (finished_at kosong)',
  DIBATALKAN: 'dibatalkan (rolled_back_at)',
  BELUM_TERPASANG: 'BELUM terpasang',
  TANPA_BERKAS: 'di database, berkasnya TIDAK ADA',
};

function ujiSendiri() {
  let gagal = 0;
  const sama = (judul: string, dapat: unknown, harus: unknown) => {
    const ok = JSON.stringify(dapat) === JSON.stringify(harus);
    if (!ok) gagal++;
    console.log(`  ${ok ? '✓' : '✗'} ${judul}${ok ? '' : ` — dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harus)}`}`);
  };
  const isiLf = 'CREATE TABLE "x" ();\nALTER TABLE "x" ENABLE ROW LEVEL SECURITY;\n';
  const s = sidikBerkas(isiLf.replace(/\n/g, '\r\n'));
  sama('sidik LF berkas CRLF = sidik berkas LF', s.lf, sidikBerkas(isiLf).apaAdanya);
  const b = (checksum: string, o: Partial<BarisMigrasi> = {}): BarisMigrasi => ({
    migration_name: 'm',
    checksum,
    finished_at: new Date(),
    rolled_back_at: null,
    applied_steps_count: 1,
    ...o,
  });
  sama('cocok LF', keadaanMigrasi(b(s.lf), s), 'COCOK_LF');
  sama('cocok CRLF', keadaanMigrasi(b(s.crlf), s), 'COCOK_CRLF');
  sama('tidak cocok', keadaanMigrasi(b('0'.repeat(64)), s), 'TIDAK_COCOK');
  sama('dipasang manual didahulukan', keadaanMigrasi(b(s.lf, { applied_steps_count: 0 }), s), 'DIPASANG_MANUAL');
  sama('gagal', keadaanMigrasi(b(s.lf, { finished_at: null }), s), 'GAGAL');
  sama('dibatalkan', keadaanMigrasi(b(s.lf, { rolled_back_at: new Date() }), s), 'DIBATALKAN');
  sama('belum terpasang', keadaanMigrasi(undefined, s), 'BELUM_TERPASANG');
  sama('tanpa berkas', keadaanMigrasi(b(s.lf), undefined), 'TANPA_BERKAS');
  console.log(gagal === 0 ? '\nSemua lolos.' : `\n${gagal} gagal.`);
  if (gagal > 0) process.exitCode = 1;
}

async function main() {
  const arg = new Set(process.argv.slice(2));
  if (arg.has('--uji')) return ujiSendiri();

  const staging = arg.has('--staging');
  const produksi = arg.has('--produksi');
  if (staging === produksi) {
    console.error('Sebut sasarannya: --staging atau --produksi (ke produksi hanya setelah disetujui).');
    process.exit(2);
  }
  // Env dimuat SEBELUM Prisma diimpor. Staging lewat pengamannya sendiri.
  if (staging) {
    await import('./_staging-env');
  } else {
    const { bacaBerkasEnv } = await import('./_baca-env');
    Object.assign(process.env, bacaBerkasEnv(readFileSync('.env', 'utf8')));
  }
  const { refSupabase } = await import('../src/lib/lingkungan');
  const { PrismaClient } = await import('@prisma/client');
  console.log(`Sasaran: ${staging ? 'STAGING' : 'PRODUKSI'} (ref ${refSupabase(process.env.DATABASE_URL) ?? 'tak dikenal'}) — baca saja.\n`);

  const prisma = new PrismaClient();
  try {
    const baris = await prisma.$queryRaw<BarisMigrasi[]>`
      SELECT migration_name, checksum, finished_at, rolled_back_at, applied_steps_count
      FROM _prisma_migrations ORDER BY migration_name, started_at`;

    const akar = join('prisma', 'migrations');
    const folder = readdirSync(akar).filter((d) => statSync(join(akar, d)).isDirectory()).sort();
    const sidik = new Map<string, Sidik>();
    for (const d of folder) {
      const f = join(akar, d, 'migration.sql');
      if (existsSync(f)) sidik.set(d, sidikBerkas(readFileSync(f, 'utf8')));
    }
    // Satu migrasi bisa punya beberapa baris (gagal lalu diulang); yang terakhir yang berlaku.
    const perNama = new Map<string, BarisMigrasi>();
    for (const b of baris) perNama.set(b.migration_name, b);

    const semua = [...new Set([...folder, ...perNama.keys()])].sort();
    const hitung = new Map<Keadaan, number>();
    for (const nama of semua) {
      const k = keadaanMigrasi(perNama.get(nama), sidik.get(nama));
      hitung.set(k, (hitung.get(k) ?? 0) + 1);
      const tanda = k === 'COCOK_LF' ? '✓' : k === 'COCOK_CRLF' || k === 'DIPASANG_MANUAL' ? '·' : '✗';
      console.log(`  ${tanda} ${nama.padEnd(56)} ${LABEL[k]}`);
    }
    console.log('\nRingkasan:');
    for (const [k, n] of hitung) console.log(`  ${LABEL[k]}: ${n}`);
    const masalah = ['TIDAK_COCOK', 'GAGAL', 'BELUM_TERPASANG', 'TANPA_BERKAS'].some((k) => hitung.has(k as Keadaan));
    console.log(
      masalah
        ? '\nAda yang perlu dibaca orang. JANGAN menyunting berkas migrasi yang sudah terpasang untuk menyamakan checksum.'
        : '\nBERES — tidak ada migrasi yang hilang, gagal, atau isinya berbeda dari repo.',
    );
    if (masalah) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
