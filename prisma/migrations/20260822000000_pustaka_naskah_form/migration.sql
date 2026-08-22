-- Pustaka naskah & form screening (22 Agustus 2026)
--
-- Sebelum ini naskah perjanjian dan daftar pertanyaan duduk di SATU baris
-- `screening_forms`, dan hanya satu yang aktif di seluruh aplikasi. Migrasi ini
-- memecahnya jadi dua pustaka yang berdiri sendiri, supaya tiap lowongan bisa
-- memakai naskah dan form yang berbeda.
--
-- INI SATU-SATUNYA MIGRASI DI BAGIAN A YANG MEMINDAHKAN DATA YANG SUDAH ADA.
-- Dijalankan sekarang selagi datanya masih sedikit; makin lama ditunda makin
-- mahal, dan yang dipindahkan adalah rujukan persetujuan orang.

-- ------------------------------------------------------------
-- 1. Nilai enum baru
-- ------------------------------------------------------------

-- Ditaruh di akhir daftar: urutan nilai enum Postgres menentukan hasil ORDER BY.
ALTER TYPE "BentukJawaban" ADD VALUE IF NOT EXISTS 'TAUTAN';

CREATE TYPE "JenisForm" AS ENUM ('LANJUTAN', 'KOMPETENSI');

-- ------------------------------------------------------------
-- 2. Pustaka naskah
-- ------------------------------------------------------------

CREATE TABLE "agreement_docs" (
  "id"            TEXT NOT NULL,
  "akar_id"       TEXT,
  "version"       INTEGER,
  "judul"         TEXT NOT NULL,
  "naskah"        TEXT NOT NULL,
  "label_setuju"  TEXT NOT NULL,
  "label_tolak"   TEXT NOT NULL,
  "pesan_selesai" TEXT,
  "published_at"  TIMESTAMP(3),
  "is_active"     BOOLEAN NOT NULL DEFAULT false,
  "created_by_id" TEXT,
  "created_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "agreement_docs_pkey" PRIMARY KEY ("id")
);

-- Naskah yang sudah ada dipindahkan dengan MEMPERTAHANKAN id-nya.
--
-- Sengaja id yang sama, bukan id baru: `screening_submissions.form_id` yang
-- sudah tersimpan langsung jadi `agreement_id` yang benar, tanpa tabel
-- pemetaan sementara yang bisa keliru. Keduanya tabel berbeda, jadi id yang
-- sama tidak bertabrakan.
--
-- Akar keluarga = versi paling awal. Semua baris lama adalah versi dari SATU
-- naskah, karena sebelum migrasi ini aplikasi hanya mengenal satu.
INSERT INTO "agreement_docs" (
  "id", "akar_id", "version", "judul", "naskah",
  "label_setuju", "label_tolak", "pesan_selesai",
  "published_at", "is_active", "created_by_id", "created_at", "updated_at"
)
SELECT
  f."id",
  CASE WHEN f."id" = akar."id" THEN NULL ELSE akar."id" END,
  f."version",
  f."judul",
  f."naskah",
  f."label_setuju",
  f."label_tolak",
  f."pesan_selesai",
  f."published_at",
  f."is_active",
  f."created_by_id",
  f."created_at",
  f."updated_at"
FROM "screening_forms" f
CROSS JOIN (
  SELECT "id" FROM "screening_forms"
  ORDER BY "version" ASC NULLS LAST, "created_at" ASC
  LIMIT 1
) akar;

ALTER TABLE "agreement_docs"
  ADD CONSTRAINT "agreement_docs_akar_id_fkey"
  FOREIGN KEY ("akar_id") REFERENCES "agreement_docs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "agreement_docs"
  ADD CONSTRAINT "agreement_docs_created_by_id_fkey"
  FOREIGN KEY ("created_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "agreement_docs_akar_id_version_key" ON "agreement_docs"("akar_id", "version");
CREATE INDEX "agreement_docs_is_active_idx" ON "agreement_docs"("is_active");

-- ------------------------------------------------------------
-- 3. Tautan menunjuk NASKAH, dan daftar formnya jadi tabel sendiri
-- ------------------------------------------------------------

ALTER TABLE "screening_submissions" ADD COLUMN "agreement_id" TEXT;
UPDATE "screening_submissions" SET "agreement_id" = "form_id";
ALTER TABLE "screening_submissions" ALTER COLUMN "agreement_id" SET NOT NULL;

ALTER TABLE "screening_submissions"
  ADD CONSTRAINT "screening_submissions_agreement_id_fkey"
  FOREIGN KEY ("agreement_id") REFERENCES "agreement_docs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "screening_submission_forms" (
  "id"            TEXT NOT NULL,
  "submission_id" TEXT NOT NULL,
  "form_id"       TEXT NOT NULL,
  "sequence"      INTEGER NOT NULL,

  CONSTRAINT "screening_submission_forms_pkey" PRIMARY KEY ("id")
);

-- Tautan lama yang formnya memang berisi pertanyaan tetap menunjuk form itu.
-- Yang formnya tidak punya pertanyaan tidak dapat baris di sini: isinya cuma
-- naskah, dan naskahnya sudah pindah ke agreement_docs.
INSERT INTO "screening_submission_forms" ("id", "submission_id", "form_id", "sequence")
SELECT
  md5(s."id" || ':' || s."form_id"),
  s."id",
  s."form_id",
  1
FROM "screening_submissions" s
WHERE EXISTS (SELECT 1 FROM "screening_questions" q WHERE q."form_id" = s."form_id");

ALTER TABLE "screening_submissions" DROP CONSTRAINT "screening_submissions_form_id_fkey";
DROP INDEX IF EXISTS "screening_submissions_form_id_idx";
ALTER TABLE "screening_submissions" DROP COLUMN "form_id";

CREATE INDEX "screening_submissions_agreement_id_idx" ON "screening_submissions"("agreement_id");

-- ------------------------------------------------------------
-- 4. screening_forms: naskah keluar, jenis & akar masuk
-- ------------------------------------------------------------

-- Versi yang isinya CUMA naskah dibuang dari pustaka form: seluruh isinya sudah
-- ada di agreement_docs, dan membiarkannya berarti pustaka form berisi baris
-- kosong yang tidak bisa dihapus HRD (versi terbit tidak pernah dihapus).
-- Dijalankan SETELAH submission_forms disusun, jadi tidak ada rujukan yang
-- ditinggalkan.
DELETE FROM "screening_forms" f
WHERE NOT EXISTS (SELECT 1 FROM "screening_questions" q WHERE q."form_id" = f."id");

ALTER TABLE "screening_forms" ADD COLUMN "akar_id" TEXT;
ALTER TABLE "screening_forms" ADD COLUMN "jenis" "JenisForm" NOT NULL DEFAULT 'LANJUTAN';

-- Sisa barisnya tetap satu keluarga, dengan akar yang paling awal.
UPDATE "screening_forms" f
SET "akar_id" = akar."id"
FROM (
  SELECT "id" FROM "screening_forms"
  ORDER BY "version" ASC NULLS LAST, "created_at" ASC
  LIMIT 1
) akar
WHERE f."id" <> akar."id";

-- Judulnya ditandai supaya tidak tertukar dengan naskah yang judulnya sama.
-- Versi terbit tidak bisa disunting, jadi HRD merapikannya dengan menerbitkan
-- versi baru — dan itu memang cara yang benar.
UPDATE "screening_forms" SET "judul" = "judul" || ' — pertanyaan';

ALTER TABLE "screening_forms" DROP COLUMN "naskah";
ALTER TABLE "screening_forms" DROP COLUMN "label_setuju";
ALTER TABLE "screening_forms" DROP COLUMN "label_tolak";
ALTER TABLE "screening_forms" DROP COLUMN "pesan_selesai";

DROP INDEX IF EXISTS "screening_forms_version_key";
CREATE UNIQUE INDEX "screening_forms_akar_id_version_key" ON "screening_forms"("akar_id", "version");

ALTER TABLE "screening_forms"
  ADD CONSTRAINT "screening_forms_akar_id_fkey"
  FOREIGN KEY ("akar_id") REFERENCES "screening_forms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "screening_submission_forms"
  ADD CONSTRAINT "screening_submission_forms_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "screening_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "screening_submission_forms"
  ADD CONSTRAINT "screening_submission_forms_form_id_fkey"
  FOREIGN KEY ("form_id") REFERENCES "screening_forms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "screening_submission_forms_submission_id_form_id_key"
  ON "screening_submission_forms"("submission_id", "form_id");
CREATE INDEX "screening_submission_forms_submission_id_sequence_idx"
  ON "screening_submission_forms"("submission_id", "sequence");

-- ------------------------------------------------------------
-- 5. Lowongan menunjuk naskah + paket form
-- ------------------------------------------------------------

ALTER TABLE "positions" ADD COLUMN "naskah_id" TEXT;

ALTER TABLE "positions"
  ADD CONSTRAINT "positions_naskah_id_fkey"
  FOREIGN KEY ("naskah_id") REFERENCES "agreement_docs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Lowongan yang sudah ada langsung memakai naskah yang tadinya aktif menyeluruh.
-- Tanpa ini, pengiriman form screening berhenti untuk SEMUA lowongan pada saat
-- migrasi dijalankan — padahal keadaan sebelumnya jalan.
UPDATE "positions"
SET "naskah_id" = (
  SELECT COALESCE(d."akar_id", d."id") FROM "agreement_docs" d
  WHERE d."is_active" = true AND d."published_at" IS NOT NULL
  ORDER BY d."published_at" DESC
  LIMIT 1
);

CREATE TABLE "position_screening_forms" (
  "id"          TEXT NOT NULL,
  "position_id" TEXT NOT NULL,
  "form_id"     TEXT NOT NULL,
  "sequence"    INTEGER NOT NULL,
  "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "position_screening_forms_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "position_screening_forms"
  ADD CONSTRAINT "position_screening_forms_position_id_fkey"
  FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "position_screening_forms"
  ADD CONSTRAINT "position_screening_forms_form_id_fkey"
  FOREIGN KEY ("form_id") REFERENCES "screening_forms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "position_screening_forms_position_id_form_id_key"
  ON "position_screening_forms"("position_id", "form_id");
CREATE INDEX "position_screening_forms_position_id_sequence_idx"
  ON "position_screening_forms"("position_id", "sequence");

-- Paket form lowongan lama SENGAJA dibiarkan kosong, tidak diisi dari form yang
-- tadinya aktif. Alasannya: form itu satu untuk semua lowongan, dan menyalinnya
-- ke setiap lowongan akan menjadikan kekeliruan yang mudah dilakukan — HRD
-- menghapusnya dari satu lowongan dan mengira sudah hilang dari semuanya.
-- Yang lama tetap terbaca lewat tautan yang sudah terbit.
