-- Lamaran ganda + hasil psikotes lama (27 November 2026, keputusan pemilik) — HANYA menambah.
--
-- 1. Status `GANDA` di EKOR `ApplicationStatus`: lamaran kedua dari orang yang sama di
--    posisi yang sama, ditandai MANUAL oleh HRD. Hilang dari tab kerja & statistik, tetap
--    tersimpan. Kolom pendampingnya (pola `status_sebelum_mundur`):
--      ganda_dari_id        lamaran utama (SET NULL kalau utama hilang)
--      ganda_pada / ganda_oleh_id
--      status_sebelum_ganda status yang dikembalikan saat tanda dibatalkan
-- 2. `test_attempts.hasil_dari_attempt_id`: attempt RUJUKAN — lamaran baru memakai hasil
--    psikotes dari lamaran lain tanpa menyalin jawaban maupun skornya. RESTRICT: attempt
--    lama yang hasilnya dipakai tidak bisa terhapus diam-diam.
-- 3. `test_sessions.hasil_dipakai_pada / hasil_dipakai_oleh_id`: kapan & siapa memilih
--    memakai hasil lama (riwayat & kotak keterangan Tinjau hasil).
--
-- Kode lama tidak membaca kolom baru dan tidak pernah menulis GANDA, jadi aman dipasang
-- sebelum kodenya. Tidak ada tabel baru → tidak ada RLS baru. Aman diulang (IF NOT EXISTS).

ALTER TYPE "ApplicationStatus" ADD VALUE IF NOT EXISTS 'GANDA';

ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "ganda_dari_id" TEXT;
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "ganda_pada" TIMESTAMP(3);
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "ganda_oleh_id" TEXT;
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "status_sebelum_ganda" "ApplicationStatus";

DO $$ BEGIN
  ALTER TABLE "applications"
    ADD CONSTRAINT "applications_ganda_dari_id_fkey"
    FOREIGN KEY ("ganda_dari_id") REFERENCES "applications"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "applications_ganda_dari_id_idx" ON "applications"("ganda_dari_id");

ALTER TABLE "test_attempts" ADD COLUMN IF NOT EXISTS "hasil_dari_attempt_id" TEXT;

DO $$ BEGIN
  ALTER TABLE "test_attempts"
    ADD CONSTRAINT "test_attempts_hasil_dari_attempt_id_fkey"
    FOREIGN KEY ("hasil_dari_attempt_id") REFERENCES "test_attempts"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "test_attempts_hasil_dari_attempt_id_idx" ON "test_attempts"("hasil_dari_attempt_id");

ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "hasil_dipakai_pada" TIMESTAMP(3);
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "hasil_dipakai_oleh_id" TEXT;
