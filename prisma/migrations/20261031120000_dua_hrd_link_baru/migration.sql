-- H7c (21 Oktober 2026): peringatan dua HRD, link baru belum dikirim, dan
-- tahap Interview yang tidak mundur ke Tes teknis (temuan P10).
--
-- HANYA MENAMBAH: satu tabel baru dan dua kolom nullable. Kode yang sedang
-- berjalan tidak membaca satu pun, jadi migrasi ini aman dipasang SEBELUM
-- kodenya ter-deploy. Idempoten. Sesudahnya: `npm run cek:rls`.

-- 1. Pop-up tindakan yang sedang dibuka HRD (peringatan amber, tidak mengunci).
CREATE TABLE IF NOT EXISTS "jendela_dibuka" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "jendela" TEXT NOT NULL,
    "dibuka_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jendela_dibuka_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "jendela_dibuka" ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS "jendela_dibuka_application_id_user_id_key" ON "jendela_dibuka"("application_id", "user_id");
CREATE INDEX IF NOT EXISTS "jendela_dibuka_application_id_dibuka_pada_idx" ON "jendela_dibuka"("application_id", "dibuka_pada");

-- Ikut terhapus bersama lamaran atau akunnya — catatan "sedang dibuka" tidak
-- berarti apa-apa tanpa keduanya, dan menahannya membuat reset:kandidat gagal.
DO $$ BEGIN
  ALTER TABLE "jendela_dibuka" ADD CONSTRAINT "jendela_dibuka_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "jendela_dibuka" ADD CONSTRAINT "jendela_dibuka_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "hrd_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Link tes diganti dan link barunya belum sampai ke kandidat.
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "link_baru_sejak" TIMESTAMP(3);

-- 3. Lowongan memakai tes teknis atau tidak saat "lanjut interview" diputuskan.
--    Baris lama tetap NULL = dibaca seperti sebelumnya.
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "ujian_saat_lolos" BOOLEAN;
