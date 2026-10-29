-- Pemeriksaan SEBELUM dan SESUDAH memasang migrasi audit bug ke PRODUKSI:
--   20261109090000_indeks_unik_sesi   (BUG-001 & BUG-004)
--   20261109100000_pengaman_audit     (BUG-001 kolom application_id, BUG-007, BUG-023)
-- BACA SAJA. Jalankan di Supabase SQL Editor proyek produksi.
--
-- ── SEBELUM `npm run db:deploy` ──
-- Q1 dan Q2 harus mengembalikan NOL baris. Kalau ada baris, JANGAN jalankan
-- `db:deploy` — migrasinya akan gagal dipasang, dan baris itu perlu diperiksa
-- orang lebih dulu (kirim hasilnya ke pengembang). Q1 juga menjamin isi awal
-- `test_sessions.application_id` tidak bentrok dengan indeks uniknya.
--
-- Hasil di staging, 28 Oktober 2026: keduanya 0 baris.

BEGIN TRANSACTION READ ONLY;

-- Q1 (BUG-001): satu sesi tes ditautkan ke lebih dari satu lamaran.
SELECT a.test_session_id, COUNT(*) AS jumlah_lamaran,
       array_agg(a.id ORDER BY a.received_at) AS id_lamaran
FROM applications a
WHERE a.test_session_id IS NOT NULL
GROUP BY a.test_session_id
HAVING COUNT(*) > 1;

-- Q2 (BUG-004): lebih dari satu attempt IN_PROGRESS dalam satu sesi.
SELECT t.test_session_id, COUNT(*) AS jumlah_attempt,
       array_agg(t.id ORDER BY t.started_at) AS id_attempt
FROM test_attempts t
WHERE t.status = 'IN_PROGRESS'
GROUP BY t.test_session_id
HAVING COUNT(*) > 1;

COMMIT;

-- ── SESUDAH `npm run db:deploy` ──
-- Q3–Q5 untuk memastikan migrasinya terpasang utuh. Lalu `npm run cek:rls`
-- (tabel baru `percobaan_login` wajib ber-RLS).

BEGIN TRANSACTION READ ONLY;

-- Q3 harus 0: lamaran yang menunjuk sesi, tapi sesinya belum mencatat lamaran itu.
SELECT COUNT(*) AS isi_awal_terlewat
FROM applications a
JOIN test_sessions s ON s.id = a.test_session_id
WHERE s.application_id IS DISTINCT FROM a.id;

-- Q4 harus 0: belum ada attempt lama yang ditandai dijaga urutannya.
-- (Sesudah kode baru berjalan, angka ini naik — hanya untuk attempt Kraepelin
-- kotak yang DIMULAI sesudah deploy.)
SELECT COUNT(*) AS attempt_dijaga FROM test_attempts WHERE urutan_dijaga;

-- Q5: tabel percobaan login ada, ber-RLS, dan kosong.
SELECT c.relrowsecurity AS rls_menyala, (SELECT COUNT(*) FROM percobaan_login) AS baris
FROM pg_class c WHERE c.relname = 'percobaan_login';

COMMIT;
