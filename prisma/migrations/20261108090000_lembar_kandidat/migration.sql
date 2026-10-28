-- Lembar Kandidat & penilaian interview (dikerjakan 28 Oktober 2026; nama
-- folder berurut sesudah 20261107100000). HANYA MENAMBAH:
--
--  - result_links.berlaku_ikut_proses: tautan penilai berlaku selama proses
--    kandidat berjalan (dihitung aplikasi), bawaan false = tautan lama, yang
--    tetap berlaku sampai expires_at seperti dulu;
--  - result_links.dicabut_oleh_id: siapa yang menekan "Cabut tautan";
--  - penilaian_interview: satu penilaian per tautan, tanpa putaran;
--  - penilaian_interview_riwayat: setiap perubahan + "sudah dilihat" HRD.
--
-- Kode lama tidak membaca satu pun, jadi aman dipasang SEBELUM kodenya.
-- Kedua tabel baru menyalakan RLS di sini (tanpa policy, tanpa FORCE) —
-- sesudahnya `npm run cek:rls`. Idempoten.

ALTER TABLE "result_links" ADD COLUMN IF NOT EXISTS "berlaku_ikut_proses" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "result_links" ADD COLUMN IF NOT EXISTS "dicabut_oleh_id" TEXT;

CREATE TABLE IF NOT EXISTS "penilaian_interview" (
    "id" TEXT NOT NULL,
    "result_link_id" TEXT NOT NULL,
    "test_session_id" TEXT NOT NULL,
    "position_user_id" TEXT NOT NULL,
    "rekomendasi" TEXT NOT NULL,
    "catatan" TEXT NOT NULL,
    "dikirim_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "penilaian_interview_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "penilaian_interview_rekomendasi_check" CHECK ("rekomendasi" IN ('PASSED', 'NEXT_ROUND', 'FAILED', 'NO_SHOW'))
);
ALTER TABLE "penilaian_interview" ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS "penilaian_interview_result_link_id_key" ON "penilaian_interview"("result_link_id");
CREATE INDEX IF NOT EXISTS "penilaian_interview_test_session_id_idx" ON "penilaian_interview"("test_session_id");

CREATE TABLE IF NOT EXISTS "penilaian_interview_riwayat" (
    "id" TEXT NOT NULL,
    "penilaian_id" TEXT NOT NULL,
    "rekomendasi_lama" TEXT NOT NULL,
    "rekomendasi_baru" TEXT NOT NULL,
    "catatan_lama" TEXT NOT NULL,
    "catatan_baru" TEXT NOT NULL,
    "pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dilihat_pada" TIMESTAMP(3),
    "dilihat_oleh_id" TEXT,

    CONSTRAINT "penilaian_interview_riwayat_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "penilaian_interview_riwayat" ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS "penilaian_interview_riwayat_penilaian_id_idx" ON "penilaian_interview_riwayat"("penilaian_id");

DO $$ BEGIN
  ALTER TABLE "penilaian_interview" ADD CONSTRAINT "penilaian_interview_result_link_id_fkey"
    FOREIGN KEY ("result_link_id") REFERENCES "result_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "penilaian_interview" ADD CONSTRAINT "penilaian_interview_test_session_id_fkey"
    FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "penilaian_interview_riwayat" ADD CONSTRAINT "penilaian_interview_riwayat_penilaian_id_fkey"
    FOREIGN KEY ("penilaian_id") REFERENCES "penilaian_interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
