-- Rincian lowongan: jenjang jabatan, posisi, masa buka, kuota, dan paket tes.
--
-- Semua kolom baru NULLABLE dengan sengaja. Daftar lowongan yang ada sekarang
-- terbentuk sendiri dari ketikan bebas di subjek email; memecahnya jadi jenjang
-- + posisi hanya bisa dilakukan orang. Kalau kolomnya diwajibkan, seluruh baris
-- lama jadi tidak sah dalam semalam.

ALTER TABLE "positions" ADD COLUMN IF NOT EXISTS "jabatan" TEXT;
ALTER TABLE "positions" ADD COLUMN IF NOT EXISTS "posisi" TEXT;
ALTER TABLE "positions" ADD COLUMN IF NOT EXISTS "open_at" DATE;
ALTER TABLE "positions" ADD COLUMN IF NOT EXISTS "close_at" DATE;
ALTER TABLE "positions" ADD COLUMN IF NOT EXISTS "kuota" INTEGER;

CREATE TABLE IF NOT EXISTS "position_tests" (
    "id" TEXT NOT NULL,
    "position_id" TEXT NOT NULL,
    "test_code" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "position_tests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "position_tests_position_id_test_code_key"
    ON "position_tests"("position_id", "test_code");

CREATE INDEX IF NOT EXISTS "position_tests_position_id_sequence_idx"
    ON "position_tests"("position_id", "sequence");

-- Lowongan dihapus -> paketnya ikut hilang. Tidak ada yang perlu diselamatkan:
-- paket hanyalah usulan isian, bukan catatan atas kejadian.
ALTER TABLE "position_tests"
    ADD CONSTRAINT "position_tests_position_id_fkey"
    FOREIGN KEY ("position_id") REFERENCES "positions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

-- Menunjuk KODE test, bukan id-nya. Kode tidak pernah berganti sepanjang umur
-- satu test, jadi rujukan ini tetap benar setelah bank soalnya diperbarui.
ALTER TABLE "position_tests"
    ADD CONSTRAINT "position_tests_test_code_fkey"
    FOREIGN KEY ("test_code") REFERENCES "test_definitions"("code")
    ON DELETE CASCADE ON UPDATE CASCADE;
