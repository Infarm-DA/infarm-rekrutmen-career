-- Mencatat siapa yang memasukkan lamaran ke aplikasi.
--
-- Sebelumnya yang tersimpan hanya handled_by_id, yaitu siapa yang memutuskan
-- lolos/tidaknya. Siapa yang menarik datanya tidak tercatat sama sekali.
--
-- Keduanya boleh kosong: penarikan lewat cron tidak punya pelaku manusia, dan
-- seluruh lamaran yang sudah masuk sebelum migrasi ini juga tidak punya
-- nilainya. Tidak ada backfill yang bisa dikerjakan — datanya memang tidak
-- pernah ada, dan mengisinya dengan tebakan akan mengarang jejak audit.
--
-- ON DELETE SET NULL mengikuti pola handled_by_id: menghapus akun HRD tidak
-- boleh ikut menghapus lamarannya.
ALTER TABLE "applications" ADD COLUMN     "imported_at" TIMESTAMP(3),
ADD COLUMN     "imported_by_id" TEXT;

ALTER TABLE "applications" ADD CONSTRAINT "applications_imported_by_id_fkey" FOREIGN KEY ("imported_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
