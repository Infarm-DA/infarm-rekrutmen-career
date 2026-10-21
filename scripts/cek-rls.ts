import { prisma } from '../src/lib/prisma';

/**
 * Apakah Data API Supabase masih tertutup? HANYA MEMBACA.
 *
 *   npm run cek:rls
 *
 * 21 Oktober 2026 Supabase Advisors menemukan seluruh tabel public tanpa RLS
 * dan `anon`/`authenticated` memegang hak penuh di semuanya — URL proyek +
 * anon key cukup untuk membaca, mengubah, dan mengosongkan data pelamar.
 * Ditutup lewat `docs/darurat-rls.sql` lalu migrasi `20261029120000_rls_semua_tabel`.
 *
 * Yang membukanya lagi tidak memunculkan error di mana pun: tabel baru yang
 * migrasinya lupa menyalakan RLS tetap bekerja normal untuk aplikasi, karena
 * Prisma masuk sebagai pemiliknya. Karena itu pemeriksaan ini ada, dan wajib
 * dijalankan setiap kali migrasi menambah tabel.
 *
 * Gagal (exit 1) kalau:
 *   - ada tabel public tanpa RLS;
 *   - anon/authenticated masih punya hak atas tabel, view, sequence, atau
 *     fungsi di public — termasuk lewat default privileges `postgres`;
 *   - ada bucket Storage yang publik, atau policy storage untuk anon/public.
 *
 * Aplikasi sendiri tidak memakai Data API untuk tabel sama sekali, jadi tidak
 * ada satu pun policy yang "seharusnya" ada. Kalau suatu hari ada, pemeriksaan
 * ini harus diubah bersama keputusannya — bukan dilonggarkan diam-diam.
 */

const PERAN = ['anon', 'authenticated'] as const;

let gagal = 0;
function salah(judul: string, isi: string[]) {
  if (isi.length === 0) {
    console.log(`  ✓ ${judul}: tidak ada`);
    return;
  }
  gagal++;
  console.log(`  ✗ ${judul}: ${isi.length}`);
  for (const baris of isi.slice(0, 30)) console.log(`      ${baris}`);
  if (isi.length > 30) console.log(`      … dan ${isi.length - 30} lagi`);
}

async function main() {
  console.log('Koneksi');
  const [koneksi] = await prisma.$queryRaw<{ peran: string; bypass: boolean; superuser: boolean }[]>`
    SELECT current_user AS peran, r.rolbypassrls AS bypass, r.rolsuper AS superuser
    FROM pg_roles r WHERE r.rolname = current_user`;
  console.log(`  peran ${koneksi.peran} · BYPASSRLS ${koneksi.bypass ? 'ya' : 'tidak'} · superuser ${koneksi.superuser ? 'ya' : 'tidak'}`);

  // Pemilik tabel tidak terkena RLS tanpa FORCE; peran BYPASSRLS tidak terkena
  // sama sekali. Kalau keduanya tidak berlaku, aplikasi membaca tabel kosong
  // tanpa error — itu yang dicari di sini.
  const bukanMilik = await prisma.$queryRaw<{ tabel: string; pemilik: string }[]>`
    SELECT tablename AS tabel, tableowner AS pemilik FROM pg_tables
    WHERE schemaname = 'public' AND tableowner <> current_user ORDER BY 1`;
  if (!koneksi.bypass && !koneksi.superuser) {
    salah(
      'tabel yang bukan milik peran koneksi (tanpa BYPASSRLS: aplikasi membacanya KOSONG)',
      bukanMilik.map((b) => `${b.tabel} — milik ${b.pemilik}`),
    );
  } else if (bukanMilik.length > 0) {
    console.log(`  · ${bukanMilik.length} tabel bukan milik ${koneksi.peran}, tapi BYPASSRLS — tidak terpengaruh`);
  }

  const dipaksa = await prisma.$queryRaw<{ tabel: string }[]>`
    SELECT c.relname AS tabel FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relforcerowsecurity ORDER BY 1`;
  if (dipaksa.length > 0 && !koneksi.bypass && !koneksi.superuser) {
    salah('tabel ber-FORCE RLS (mengunci pemiliknya juga)', dipaksa.map((d) => d.tabel));
  }

  console.log('\nTabel public');
  const tanpaRls = await prisma.$queryRaw<{ tabel: string }[]>`
    SELECT c.relname AS tabel FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity ORDER BY 1`;
  salah('tabel tanpa RLS', tanpaRls.map((t) => t.tabel));

  const [{ ada: adaPeran }] = await prisma.$queryRaw<{ ada: number }[]>`
    SELECT count(*)::int AS ada FROM pg_roles WHERE rolname IN ('anon', 'authenticated')`;
  if (adaPeran === 0) {
    console.log('  · peran anon/authenticated tidak ada di database ini (bukan Supabase) — hak tidak diperiksa');
  } else {
    // has_*_privilege ikut menghitung hak yang diwarisi dari PUBLIC, jadi yang
    // terbuka lewat jalur mana pun tertangkap.
    const hakTabel = await prisma.$queryRaw<{ peran: string; objek: string; jenis: string }[]>`
      SELECT p.peran, c.relname AS objek,
             CASE c.relkind WHEN 'S' THEN 'sequence' WHEN 'v' THEN 'view' WHEN 'm' THEN 'view' ELSE 'tabel' END AS jenis
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      CROSS JOIN unnest(ARRAY['anon', 'authenticated']) AS p(peran)
      WHERE n.nspname = 'public'
        AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = p.peran)
        AND (
          (c.relkind IN ('r', 'p', 'v', 'm')
            AND has_table_privilege(p.peran, c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER'))
          OR (c.relkind = 'S' AND has_sequence_privilege(p.peran, c.oid, 'USAGE, SELECT, UPDATE'))
        )
      ORDER BY 2, 1`;
    salah('hak anon/authenticated atas tabel, view, & sequence', hakTabel.map((h) => `${h.peran} → ${h.jenis} ${h.objek}`));

    // Fungsi: hanya hak yang DIBERIKAN LANGSUNG. Postgres memberi EXECUTE ke
    // PUBLIC untuk setiap fungsi baru; menghitungnya membuat pemeriksaan ini
    // gagal untuk fungsi yang memang tidak bisa dipakai tanpa akses tabel.
    const hakFungsi = await prisma.$queryRaw<{ peran: string; fungsi: string }[]>`
      SELECT r.rolname AS peran, p.proname AS fungsi
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      CROSS JOIN LATERAL aclexplode(p.proacl) a
      JOIN pg_roles r ON r.oid = a.grantee
      WHERE n.nspname = 'public' AND r.rolname IN ('anon', 'authenticated')
      ORDER BY 2, 1`;
    salah('hak langsung anon/authenticated atas fungsi', hakFungsi.map((h) => `${h.peran} → ${h.fungsi}()`));

    const bawaan = await prisma.$queryRaw<{ pemilik: string; jenis: string; peran: string }[]>`
      SELECT pr.rolname AS pemilik,
             CASE d.defaclobjtype WHEN 'r' THEN 'tabel' WHEN 'S' THEN 'sequence' WHEN 'f' THEN 'fungsi' ELSE d.defaclobjtype::text END AS jenis,
             g.rolname AS peran
      FROM pg_default_acl d
      JOIN pg_namespace n ON n.oid = d.defaclnamespace
      JOIN pg_roles pr ON pr.oid = d.defaclrole
      CROSS JOIN LATERAL aclexplode(d.defaclacl) a
      JOIN pg_roles g ON g.oid = a.grantee
      WHERE n.nspname = 'public' AND pr.rolname = current_user AND g.rolname IN ('anon', 'authenticated')
      ORDER BY 1, 2, 3`;
    salah(
      `default privileges ${koneksi.peran} → anon/authenticated (tabel baru otomatis terbuka)`,
      bawaan.map((b) => `${b.jenis} baru → ${b.peran}`),
    );
  }

  console.log('\nStorage');
  const [{ ada: adaStorage }] = await prisma.$queryRaw<{ ada: boolean }[]>`
    SELECT to_regclass('storage.buckets') IS NOT NULL AS ada`;
  if (!adaStorage) {
    console.log('  · skema storage tidak ada di database ini — dilewati');
  } else {
    const bucket = await prisma.$queryRaw<{ id: string; publik: boolean }[]>`
      SELECT id, public AS publik FROM storage.buckets ORDER BY 1`;
    for (const b of bucket) console.log(`  · bucket ${b.id}: ${b.publik ? 'PUBLIK' : 'privat'}`);
    salah('bucket publik', bucket.filter((b) => b.publik).map((b) => b.id));

    const policy = await prisma.$queryRaw<{ tabel: string; nama: string; peran: string[]; perintah: string }[]>`
      SELECT tablename AS tabel, policyname AS nama, roles AS peran, cmd AS perintah
      FROM pg_policies
      WHERE schemaname = 'storage' AND roles && ARRAY['anon', 'authenticated', 'public']::name[]
      ORDER BY 1, 2`;
    salah(
      'policy storage untuk anon/authenticated/public',
      policy.map((p) => `${p.tabel}: "${p.nama}" (${p.perintah}) → ${p.peran.join(', ')}`),
    );
  }

  console.log('');
  if (gagal > 0) {
    console.log(
      `GAGAL — ${gagal} pemeriksaan. Tabel tanpa RLS/hak yang tersisa: jalankan docs/darurat-rls.sql di SQL Editor,\n` +
        'lalu betulkan migrasi pembuat tabelnya supaya menyalakan RLS sendiri. Bucket/policy storage: periksa di dashboard.',
    );
    process.exitCode = 1;
  } else {
    console.log(`BERES — Data API tertutup untuk ${PERAN.join(' & ')}.`);
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
