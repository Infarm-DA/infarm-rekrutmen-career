-- Norma & tafsir berversi (1 November 2026 — nama folder berurut sesudah
-- 20261031120000; dikerjakan 22 Oktober 2026).
--
-- HANYA MENAMBAH: satu tabel baru, dua kolom rujukan nullable, dua kolom
-- "ditinjau psikolog" nullable di norm_tables. Kode yang sedang berjalan tidak
-- membaca satu pun, jadi aman dipasang SEBELUM kodenya ter-deploy. Idempoten.
-- Sesudahnya: `npm run cek:rls`, lalu `npm run tafsir:awal -- --tulis`.

CREATE TABLE IF NOT EXISTS "tafsir_versi" (
    "id" TEXT NOT NULL,
    "test_definition_id" TEXT NOT NULL,
    "versi" INTEGER NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT false,
    "isi" JSONB NOT NULL,
    "asal" TEXT NOT NULL,
    "alasan" TEXT NOT NULL,
    "dibuat_oleh_id" TEXT,
    "dari_versi_id" TEXT,
    "sidik" TEXT NOT NULL,
    "ditinjau_psikolog_nama" TEXT,
    "ditinjau_psikolog_pada" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tafsir_versi_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "tafsir_versi" ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS "tafsir_versi_test_definition_id_versi_key"
    ON "tafsir_versi"("test_definition_id", "versi");

-- Tepat satu versi AKTIF per tes. Prisma tidak bisa menyatakan indeks parsial,
-- jadi ia hanya ada di sini (pola gambar_soal_cfit).
CREATE UNIQUE INDEX IF NOT EXISTS "tafsir_versi_satu_aktif"
    ON "tafsir_versi"("test_definition_id") WHERE "aktif";

DO $$ BEGIN
  ALTER TABLE "tafsir_versi" ADD CONSTRAINT "tafsir_versi_test_definition_id_fkey"
    FOREIGN KEY ("test_definition_id") REFERENCES "test_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Hasil & salinan beku mencatat versi tafsir yang dipakainya. NULL = versi 1.
ALTER TABLE "test_results" ADD COLUMN IF NOT EXISTS "tafsir_versi_id" TEXT;
ALTER TABLE "hasil_terkirim" ADD COLUMN IF NOT EXISTS "tafsir_versi_id" TEXT;

DO $$ BEGIN
  ALTER TABLE "test_results" ADD CONSTRAINT "test_results_tafsir_versi_id_fkey"
    FOREIGN KEY ("tafsir_versi_id") REFERENCES "tafsir_versi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "hasil_terkirim" ADD CONSTRAINT "hasil_terkirim_tafsir_versi_id_fkey"
    FOREIGN KEY ("tafsir_versi_id") REFERENCES "tafsir_versi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- "Ditinjau psikolog" pada versi norma — keterangan, tidak mengunci apa pun.
ALTER TABLE "norm_tables" ADD COLUMN IF NOT EXISTS "ditinjau_psikolog_nama" TEXT;
ALTER TABLE "norm_tables" ADD COLUMN IF NOT EXISTS "ditinjau_psikolog_pada" DATE;
