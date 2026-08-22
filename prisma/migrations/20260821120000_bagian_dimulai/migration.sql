-- attempt_sections: satu baris per bagian test yang sudah DIMULAI kandidat.
--
-- Dibutuhkan CFIT. Bagian CFIT tidak berjalan berurutan tanpa jeda: tiap bagian
-- punya video instruksinya sendiri, ditonton tanpa dihitung waktu, dan waktunya
-- baru berjalan setelah kandidat menekan "Mulai bagian ini". Batas tiap bagian
-- karena itu tidak bisa diturunkan dari test_attempts.started_at — ia harus
-- dicatat saat kejadiannya.
--
-- UNIQUE (test_attempt_id, bagian) bukan sekadar kerapian: ia yang membuat
-- "mulai bagian" idempoten. Kandidat yang menekan tombolnya dua kali, atau
-- memuat ulang halaman, tidak boleh mendapat waktu baru — dan yang menjaganya
-- harus database, bukan pemeriksaan di aplikasi yang dua permintaan bersamaan
-- bisa sama-sama lolos.
CREATE TABLE "attempt_sections" (
    "id" TEXT NOT NULL,
    "test_attempt_id" TEXT NOT NULL,
    "bagian" INTEGER NOT NULL,
    "duration_seconds" INTEGER NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadline_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempt_sections_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "attempt_sections_test_attempt_id_bagian_key"
    ON "attempt_sections"("test_attempt_id", "bagian");

CREATE INDEX "attempt_sections_test_attempt_id_idx"
    ON "attempt_sections"("test_attempt_id");

-- CASCADE: baris ini tidak punya arti tanpa attempt-nya, dan attempt yang
-- dihapus memang menghapus seluruh jejak pengerjaannya.
ALTER TABLE "attempt_sections"
    ADD CONSTRAINT "attempt_sections_test_attempt_id_fkey"
    FOREIGN KEY ("test_attempt_id") REFERENCES "test_attempts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
