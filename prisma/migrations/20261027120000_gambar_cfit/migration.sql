-- Gambar soal CFIT di Supabase Storage, Tahap H6 (27 Oktober 2026). Hanya MENAMBAH.
--
-- Satu baris = satu VERSI gambar satu soal. Berkasnya di bucket privat
-- `soal-cfit`; yang di sini cuma letak, ukuran, sidik, dan siapa/kenapa.
-- Tabel kosong = belum dipindah: route jatuh ke berkas di prisma/data/cfit*/.
CREATE TABLE "gambar_soal_cfit" (
    "id" TEXT NOT NULL,
    "test_definition_id" TEXT NOT NULL,
    "item_number" INTEGER NOT NULL,
    "letak" TEXT NOT NULL,
    "lebar" INTEGER NOT NULL,
    "tinggi" INTEGER NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "sidik" TEXT NOT NULL,
    "berlaku" BOOLEAN NOT NULL DEFAULT false,
    "asal" TEXT NOT NULL,
    "alasan" TEXT,
    "dibuat_oleh_id" TEXT,
    "dari_gambar_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gambar_soal_cfit_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "gambar_soal_cfit_letak_key" ON "gambar_soal_cfit"("letak");
CREATE INDEX "gambar_soal_cfit_test_definition_id_item_number_created_at_idx"
    ON "gambar_soal_cfit"("test_definition_id", "item_number", "created_at");

-- Tepat satu gambar BERLAKU per soal. Prisma tidak bisa menyatakan indeks
-- parsial, jadi ia hanya ada di sini — `migrate dev` tidak akan mengusulkan
-- menghapusnya karena Prisma tidak melihatnya.
CREATE UNIQUE INDEX "gambar_soal_cfit_satu_berlaku"
    ON "gambar_soal_cfit"("test_definition_id", "item_number") WHERE "berlaku";

ALTER TABLE "gambar_soal_cfit" ADD CONSTRAINT "gambar_soal_cfit_test_definition_id_fkey"
    FOREIGN KEY ("test_definition_id") REFERENCES "test_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
