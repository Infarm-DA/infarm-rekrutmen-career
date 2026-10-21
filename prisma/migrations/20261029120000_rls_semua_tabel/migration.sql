-- Data API Supabase ditutup untuk SELURUH tabel public (21 Oktober 2026).
--
-- Supabase Advisors melaporkan `rls_disabled_in_public` (KRITIS): tidak satu
-- pun tabel ber-RLS, dan `anon`/`authenticated` memegang hak penuh di semua
-- tabel — URL proyek + anon key cukup untuk membaca, mengubah, dan
-- mengosongkan data pelamar lewat /rest/v1. Produksi sudah ditutup lebih dulu
-- lewat `docs/darurat-rls.sql`; migrasi ini isinya SAMA dan idempoten, jadi
-- `db:deploy` tetap menjalankannya seperti biasa — tanpa `migrate resolve`.
--
-- Aman untuk aplikasi: tidak ada yang memakai Data API untuk tabel. Prisma
-- masuk sebagai `postgres`, pemilik seluruh tabel dengan BYPASSRLS, jadi RLS
-- tanpa policy tidak menyentuhnya. Sengaja TANPA FORCE — itu ikut mengunci
-- pemiliknya.
--
-- REVOKE tetap perlu di samping RLS: TRUNCATE tidak dijaga RLS sama sekali.
-- ALTER DEFAULT PRIVILEGES membuat tabel yang dibuat migrasi berikutnya tidak
-- otomatis terbuka — tapi migrasi yang membuat tabel tetap WAJIB menyalakan
-- RLS-nya sendiri (CLAUDE.md), dan `npm run cek:rls` memeriksanya.
--
-- Tabel dibaca dari katalog, bukan diketik: H2–H6 menambah tabel, dan daftar
-- ketik tangan pasti tertinggal satu.

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND NOT c.relrowsecurity
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
  END LOOP;
END
$$;

-- Dibungkus pemeriksaan peran: shadow database `prisma migrate dev` dan
-- Postgres lokal tidak punya peran Supabase, dan REVOKE ke peran yang tidak
-- ada membuat migrasinya gagal.
DO $$
DECLARE
  peran text;
BEGIN
  FOREACH peran IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = peran) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM %I', peran);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', peran);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', peran);

      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES    FROM %I', peran);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', peran);
      EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', peran);
    END IF;
  END LOOP;
END
$$;
