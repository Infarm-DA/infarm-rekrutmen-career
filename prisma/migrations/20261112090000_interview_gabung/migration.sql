-- Tab Interview digabung (9j, keputusan pemilik 4 November 2026) — HANYA menambah.
--
-- `test_sessions`: jenis interview (ONLINE/OFFLINE), saluran & waktu undangan
-- terakhir ke kandidat (B4 — WhatsApp & "di luar aplikasi" dulu tidak tercatat),
-- dan tanda tidak hadir dari HRD beserta kapan tanda terakhir dihapus. Tanda dari
-- PENILAI tidak disimpan: dihitung dari penilaian yang berlaku (jawaban benturan 5).
-- Semua TEKS/nullable, bukan enum — nilai baru tanpa migrasi. `tidak_hadir_oleh_id`
-- tanpa foreign key, pola `template_kiriman.diubah_oleh_id`.
--
-- `jadwal_interview_riwayat`: jadwal yang DIGANTIKAN lewat "Jadwalkan ulang".
-- RLS menyala di migrasi yang sama, tanpa policy (aturan 21 Oktober 2026).
--
-- `JenisSurat.PEMBATALAN_INTERVIEW` di EKOR: pembatalan kalender ke penilai yang
-- gagal tampil di "Surat belum terkirim" (jawaban benturan 12).
--
-- Tidak ada baris lama yang diubah. Kode lama tidak membaca satu pun dari ini,
-- jadi migrasi aman dipasang sebelum kodenya — dan tidak perlu dibatalkan kalau
-- rilisnya mundur. Aman diulang (IF NOT EXISTS / duplicate_object).

ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "interview_jenis" TEXT;
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "undangan_saluran" TEXT;
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "undangan_pada" TIMESTAMP(3);
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "tidak_hadir_pada" TIMESTAMP(3);
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "tidak_hadir_oleh_id" TEXT;
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "tidak_hadir_dihapus_pada" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "jadwal_interview_riwayat" (
    "id" TEXT NOT NULL,
    "test_session_id" TEXT NOT NULL,
    "mulai" TIMESTAMP(3) NOT NULL,
    "menit" INTEGER NOT NULL,
    "jenis" TEXT,
    "lokasi" TEXT,
    "tamu" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tidak_hadir" BOOLEAN NOT NULL DEFAULT false,
    "alasan" TEXT,
    "oleh_id" TEXT,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jadwal_interview_riwayat_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "jadwal_interview_riwayat" ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS "jadwal_interview_riwayat_sesi_idx" ON "jadwal_interview_riwayat"("test_session_id", "dibuat_pada");

DO $$ BEGIN
  ALTER TABLE "jadwal_interview_riwayat" ADD CONSTRAINT "jadwal_interview_riwayat_test_session_id_fkey"
    FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TYPE "JenisSurat" ADD VALUE IF NOT EXISTS 'PEMBATALAN_INTERVIEW';
