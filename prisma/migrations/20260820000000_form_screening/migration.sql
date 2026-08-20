-- Form screening: naskah perjanjian awal + pertanyaan, BERVERSI.
--
-- Kandidat yang menekan "saya setuju" terikat pada naskah yang DIA baca. Kalau
-- naskahnya disunting di tempat, persetujuan lama merujuk teks yang tidak pernah
-- dilihat orangnya — dan tidak ada cara membuktikan apa yang disetujui. Karena
-- itu versi lama tidak pernah dihapus, hanya dinonaktifkan.

CREATE TYPE "BentukJawaban" AS ENUM (
    'TEKS_SINGKAT',
    'TEKS_PANJANG',
    'ANGKA',
    'PILIHAN_SATU',
    'PILIHAN_BANYAK',
    'YA_TIDAK',
    'TANGGAL'
);

CREATE TABLE "screening_forms" (
    "id" TEXT NOT NULL,
    "version" INTEGER,
    "judul" TEXT NOT NULL,
    "naskah" TEXT NOT NULL,
    "label_setuju" TEXT NOT NULL,
    "label_tolak" TEXT NOT NULL,
    "pesan_selesai" TEXT,
    "published_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "screening_forms_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "screening_forms_version_key" ON "screening_forms"("version");
CREATE INDEX "screening_forms_is_active_idx" ON "screening_forms"("is_active");

CREATE TABLE "screening_questions" (
    "id" TEXT NOT NULL,
    "form_id" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "bentuk" "BentukJawaban" NOT NULL,
    "hint" TEXT,
    "pilihan" TEXT[],
    "wajib" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "screening_questions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "screening_questions_form_id_sequence_key"
    ON "screening_questions"("form_id", "sequence");
CREATE INDEX "screening_questions_form_id_sequence_idx"
    ON "screening_questions"("form_id", "sequence");

-- Penyusunnya dihapus -> formnya tetap. Naskah perjanjian harus tetap terbaca
-- walau orang yang mengetiknya sudah tidak bekerja di sini.
ALTER TABLE "screening_forms"
    ADD CONSTRAINT "screening_forms_created_by_id_fkey"
    FOREIGN KEY ("created_by_id") REFERENCES "hrd_users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- Form dihapus -> pertanyaannya ikut. Pertanyaan tanpa formnya tidak berarti apa
-- pun; yang dijaga dari penghapusan adalah form yang SUDAH TERBIT, dan itu
-- dijaga di kode, bukan di sini.
ALTER TABLE "screening_questions"
    ADD CONSTRAINT "screening_questions_form_id_fkey"
    FOREIGN KEY ("form_id") REFERENCES "screening_forms"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
