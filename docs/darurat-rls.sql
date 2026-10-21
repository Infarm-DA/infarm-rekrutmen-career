-- ============================================================================
-- DARURAT: tutup Data API Supabase untuk seluruh tabel di skema public
-- ============================================================================
--
-- Untuk dijalankan LANGSUNG di SQL Editor Supabase produksi, tanpa menunggu
-- migrasi Prisma. Ditulis 21 Oktober 2026, setelah Supabase Advisors melaporkan
-- `rls_disabled_in_public` (KRITIS) dan pemeriksaan menunjukkan:
--
--   - tidak satu pun tabel public memakai RLS;
--   - peran `anon` dan `authenticated` memegang SELECT/INSERT/UPDATE/DELETE/
--     TRUNCATE di SEMUA tabel — termasuk hrd_users, candidates, dan kunci CFIT.
--     Siapa pun yang memegang URL proyek + anon key bisa membaca, mengubah, dan
--     mengosongkan data lewat /rest/v1 dan /graphql/v1.
--
-- KENAPA AMAN UNTUK APLIKASI
--   Aplikasi tidak pernah memakai Data API untuk tabel (tidak ada supabase-js,
--   tidak ada anon key). Prisma masuk sebagai `postgres` — pemilik seluruh
--   tabel, rolbypassrls = true — jadi RLS tanpa policy tidak menyentuhnya.
--   Storage dipanggil server dengan service role, yang juga melewati RLS, dan
--   skema `storage` tidak disentuh berkas ini.
--
-- DUA LANGKAH, dan keduanya perlu
--   1. ENABLE ROW LEVEL SECURITY tanpa policy → anon/authenticated tidak
--      melihat dan tidak bisa mengubah satu baris pun.
--   2. REVOKE hak anon/authenticated → menutup yang TIDAK dijaga RLS:
--      TRUNCATE melewati RLS sepenuhnya. Ditambah ALTER DEFAULT PRIVILEGES
--      supaya tabel yang dibuat migrasi berikutnya tidak otomatis terbuka.
--   Sengaja TANPA FORCE ROW LEVEL SECURITY — itu akan ikut mengunci pemilik.
--
-- BOLEH DIJALANKAN BERKALI-KALI
--   Tabel yang sudah ber-RLS dilewati; REVOKE atas hak yang sudah tidak ada
--   tidak berakibat apa pun. Tidak ada yang dibuat, jadi tidak ada yang bisa
--   "sudah ada".
--
-- TIDAK BENTROK DENGAN PRISMA
--   Migrasi `..._rls_semua_tabel` yang menyusul mengerjakan hal yang sama
--   dengan cara yang sama (idempoten), jadi ia tetap dijalankan `db:deploy`
--   seperti biasa — TIDAK perlu `prisma migrate resolve`. Prisma tidak membaca
--   RLS maupun GRANT saat membandingkan skema, jadi tidak muncul sebagai drift.
--
-- Satu transaksi: gagal di tengah = tidak ada yang berubah.
-- ============================================================================

begin;

-- 1. RLS di seluruh tabel public (termasuk _prisma_migrations), dibaca dari
--    katalog — bukan daftar ketik tangan, supaya tidak ada yang terlewat.
do $$
declare
  t record;
begin
  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')          -- tabel biasa & tabel berpartisi
      and not c.relrowsecurity
  loop
    execute format('alter table public.%I enable row level security', t.relname);
    raise notice 'RLS dinyalakan: %', t.relname;
  end loop;
end
$$;

-- 2. Cabut hak anon & authenticated di public, sekarang dan untuk yang akan
--    dibuat `postgres` nanti. Dibungkus pemeriksaan peran: di database tanpa
--    peran Supabase (mis. lokal) berkas ini tetap bisa dijalankan.
do $$
declare
  peran text;
begin
  foreach peran in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = peran) then
      execute format('revoke all on all tables    in schema public from %I', peran);
      execute format('revoke all on all sequences in schema public from %I', peran);
      execute format('revoke all on all functions in schema public from %I', peran);

      execute format('alter default privileges for role postgres in schema public revoke all on tables    from %I', peran);
      execute format('alter default privileges for role postgres in schema public revoke all on sequences from %I', peran);
      execute format('alter default privileges for role postgres in schema public revoke all on functions from %I', peran);
      raise notice 'Hak dicabut: %', peran;
    end if;
  end loop;
end
$$;

commit;

-- ============================================================================
-- PERIKSA HASILNYA — satu kueri, karena SQL Editor hanya menampilkan hasil
-- kueri terakhir. Ketiga angka HARUS 0.
-- ============================================================================

select 'tabel public tanpa RLS' as periksa,
       count(*) as jumlah
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity

union all

select 'tabel/view public yang masih bisa disentuh anon atau authenticated',
       count(*)
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join (values ('anon'), ('authenticated')) as p(peran)
where n.nspname = 'public'
  and c.relkind in ('r', 'p', 'v', 'm')
  and exists (select 1 from pg_roles where rolname = p.peran)
  and has_table_privilege(p.peran, c.oid,
        'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')

union all

select 'sequence public yang masih bisa dipakai anon atau authenticated',
       count(*)
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join (values ('anon'), ('authenticated')) as p(peran)
where n.nspname = 'public'
  and c.relkind = 'S'
  and exists (select 1 from pg_roles where rolname = p.peran)
  and has_sequence_privilege(p.peran, c.oid, 'USAGE, SELECT, UPDATE');
