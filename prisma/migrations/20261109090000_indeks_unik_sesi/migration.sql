-- Pengaman terakhir untuk BUG-001 dan BUG-004 (audit 28 Oktober 2026).
--
-- Penjaga utamanya di kode: pemeriksaan ulang di dalam transaksi yang mengunci
-- baris. Kedua indeks ini menangkap jalur yang lolos dari penjaga itu, supaya
-- kekeliruan muncul sebagai galat P2002 alih-alih data ganda yang tidak pernah
-- terlihat.
--
-- Hanya MENAMBAH indeks, tanpa tabel atau kolom baru, jadi RLS tidak berubah.
-- Keduanya parsial: Prisma tidak bisa menyatakannya, sehingga hanya ada di
-- sini (polanya sama dengan `gambar_soal_cfit_satu_berlaku`). `migrate dev`
-- tidak akan mengusulkan menghapusnya.
--
-- SEBELUM `db:deploy` ke produksi, jalankan
-- docs/sql/cek-duplikat-sebelum-indeks-unik.sql — kedua kuerinya harus nol
-- baris. Kalau ada duplikat, migrasi ini gagal dipasang.

-- BUG-001: satu sesi tes milik paling banyak SATU lamaran. Kedua penulis
-- `applications.test_session_id` (terbitkanLinkTes, siapkanPindahInterview)
-- selalu menautkan sesi yang baru dibuat di transaksi yang sama, dan tidak ada
-- alur sah yang memakai satu sesi untuk dua lamaran.
CREATE UNIQUE INDEX "applications_test_session_id_satu_lamaran"
    ON "applications"("test_session_id") WHERE "test_session_id" IS NOT NULL;

-- BUG-004: paling banyak SATU attempt yang sedang berjalan per sesi —
-- aturan yang sudah dijaga `bolehBukaAttempt()` di layar dan route, tetapi
-- lewat pemeriksaan yang dua permintaan bersamaan bisa sama-sama lolos.
CREATE UNIQUE INDEX "test_attempts_satu_berjalan_per_sesi"
    ON "test_attempts"("test_session_id") WHERE "status" = 'IN_PROGRESS';
