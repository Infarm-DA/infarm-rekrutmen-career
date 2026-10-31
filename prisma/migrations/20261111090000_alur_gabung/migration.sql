-- Alur gabung psikotes + tes teknis (9i, keputusan HRD 31 Oktober 2026) — HANYA menambah.
--
-- `test_sessions.alur`: TEKS nullable, 'GABUNG' untuk sesi alur baru (satu link:
-- data diri -> psikotes -> tes teknis). NULL = sesi lama, hanya dibaca. Teks, bukan
-- enum: menambah nilai tidak boleh menuntut migrasi. Perlu walau masa peralihan
-- tidak dibangun, karena sesi TANPA TES selama ini berarti "langsung interview",
-- sedangkan lowongan tes teknis saja juga berupa sesi tanpa tes.
--
-- `screening_submissions.test_session_id`: tautan tes teknis milik sesi gabung —
-- tanpa token sendiri, masa berlakunya mengikuti sesi. SET NULL kalau sesinya
-- terhapus: jawaban tes teknis tetap tersimpan.
--
-- Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan. Kode lama tidak
-- membaca kedua kolom ini, jadi migrasi aman dipasang sebelum kodenya.

ALTER TABLE "test_sessions" ADD COLUMN "alur" TEXT;

ALTER TABLE "screening_submissions" ADD COLUMN "test_session_id" TEXT;

ALTER TABLE "screening_submissions"
  ADD CONSTRAINT "screening_submissions_test_session_id_fkey"
  FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "screening_submissions_test_session_id_idx" ON "screening_submissions"("test_session_id");
