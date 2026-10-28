-- Pemeriksaan SEBELUM memasang migrasi indeks unik BUG-001 & BUG-004 ke PRODUKSI.
-- BACA SAJA. Jalankan di Supabase SQL Editor proyek produksi.
--
-- Kedua kueri harus mengembalikan NOL baris. Kalau ada baris, JANGAN jalankan
-- `npm run db:deploy` — migrasinya akan gagal dipasang, dan baris itu perlu
-- diperiksa orang lebih dulu (kirim hasilnya ke pengembang).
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
