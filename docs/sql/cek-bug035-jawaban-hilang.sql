-- BUG-035 — attempt CFIT/DISC/PAPI/Belbin yang mungkin kehilangan jawaban karena
-- koneksi putus (sebelum perbaikan `aa774bf` terpasang). BACA SAJA.
--
-- Jalankan di SQL Editor Supabase produksi. Rentang waktunya: sesi psikotes
-- 29 Oktober 2026 pukul 15.00 WIB (08.00 UTC) sampai perbaikan terpasang —
-- ubah `sampai` ke jam deploy `aa774bf` yang tertulis di Vercel.
--
-- Cara membaca:
--   - `terjawab` < `jumlah_soal` BELUM tentu BUG-035: kandidat bisa memang
--     melewatkan soal, atau waktunya habis (`dikirim_otomatis` = true).
--   - Yang paling patut dicurigai: DISC/PAPI/Belbin yang DIKIRIM SENDIRI
--     (`dikirim_otomatis` = false) tapi tidak lengkap — tombol kirim dulu hanya
--     muncul kalau layar menganggap semua soal sudah terjawab, jadi selisihnya
--     adalah jawaban yang tampil di layar tetapi tidak sampai ke server.
--   - CFIT: kandidat boleh tidak menjawab; bandingkan dengan pola soal yang
--     hilang berurutan (mis. 7, 8, 9) di kueri kedua.
WITH rentang AS (
  SELECT timestamp '2026-10-29 08:00:00' AS mulai,      -- 15.00 WIB
         timestamp '2026-10-30 12:00:00' AS sampai      -- ganti: jam deploy aa774bf (UTC)
)
SELECT c.full_name                    AS kandidat,
       d.code                         AS tes,
       a.status,
       a.auto_submitted               AS dikirim_otomatis,
       (SELECT count(*) FROM raw_responses r WHERE r.test_attempt_id = a.id)                  AS terjawab,
       (SELECT count(*) FROM test_items i WHERE i.test_definition_id = d.id AND i.is_active) AS jumlah_soal,
       a.started_at, a.submitted_at, a.id AS attempt_id
FROM test_attempts a
JOIN test_definitions d ON d.id = a.test_definition_id
JOIN test_sessions s    ON s.id = a.test_session_id
LEFT JOIN candidates c  ON c.id = s.candidate_id
CROSS JOIN rentang
WHERE d.code IN ('CFIT', 'DISC', 'PAPI', 'BELBIN')
  AND s.simulasi = false
  AND a.started_at >= rentang.mulai AND a.started_at < rentang.sampai
ORDER BY (SELECT count(*) FROM raw_responses r WHERE r.test_attempt_id = a.id)::float
         / NULLIF((SELECT count(*) FROM test_items i WHERE i.test_definition_id = d.id AND i.is_active), 0),
         c.full_name;

-- Kueri kedua (opsional): nomor soal yang TIDAK terjawab pada satu attempt.
-- Ganti '<attempt_id>' dengan id dari hasil di atas.
-- SELECT i.item_number
-- FROM test_items i
-- JOIN test_attempts a ON a.test_definition_id = i.test_definition_id AND a.id = '<attempt_id>'
-- WHERE i.is_active
--   AND NOT EXISTS (SELECT 1 FROM raw_responses r WHERE r.test_attempt_id = a.id AND r.test_item_id = i.id)
-- ORDER BY i.item_number;
