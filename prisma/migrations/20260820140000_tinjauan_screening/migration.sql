-- Tinjauan HRD atas jawaban screening.
--
-- Ditaruh pada barisnya sendiri, bukan menumpang kolom `applications.note` yang
-- sudah dipakai screening CV. Kalau menumpang, "gugur di screening CV" dan
-- "gugur setelah form WhatsApp" tersimpan di tempat yang sama dan tidak bisa
-- dipisahkan lagi — padahal justru pemisahan itu yang membuat laporan per tahap
-- ada gunanya.
--
-- CADANGAN sengaja ikut, bukan hanya lanjut/tidak: menaruh orang yang ditahan
-- ke dalam "tidak lolos" menghapus keterangan di titik mana dia ditahan, dan
-- keterangan itu tidak bisa dipulihkan.

CREATE TYPE "HasilTinjauanScreening" AS ENUM ('LANJUT', 'CADANGAN', 'TIDAK_LOLOS');

ALTER TABLE "screening_submissions"
    ADD COLUMN "hasil_tinjauan" "HasilTinjauanScreening",
    ADD COLUMN "catatan_tinjauan" TEXT,
    ADD COLUMN "reviewed_at" TIMESTAMP(3),
    ADD COLUMN "reviewed_by_id" TEXT;

CREATE INDEX "screening_submissions_hasil_tinjauan_idx" ON "screening_submissions"("hasil_tinjauan");

ALTER TABLE "screening_submissions" ADD CONSTRAINT "screening_submissions_reviewed_by_id_fkey"
    FOREIGN KEY ("reviewed_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
