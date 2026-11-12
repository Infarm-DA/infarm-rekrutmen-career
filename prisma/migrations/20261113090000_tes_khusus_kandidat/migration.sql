-- Tes psikotes disusun khusus per kandidat (12 November 2026, keputusan HRD) — HANYA menambah.
--
-- `test_sessions.tes_khusus_pada` / `tes_khusus_oleh_id`: penanda bahwa tes sesi ini
-- sengaja berbeda dari paket lowongannya ("Ubah tes"). NULL = mengikuti paket
-- lowongan, seperti seluruh sesi lama. `tes_khusus_oleh_id` tanpa foreign key, pola
-- `tidak_hadir_oleh_id`.
--
-- Tidak ada baris lama yang diubah. Kode lama tidak membaca kolom ini, jadi migrasi
-- aman dipasang sebelum kodenya. Aman diulang (IF NOT EXISTS). Tidak ada tabel baru,
-- jadi tidak ada RLS yang perlu dinyalakan.

ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "tes_khusus_pada" TIMESTAMP(3);
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "tes_khusus_oleh_id" TEXT;
