-- Norma berversi dari layar, Tahap H5 (26 Oktober 2026). Hanya MENAMBAH.
--
-- Sejak norma bisa diubah lewat layar (ubah sel / unggah berkas) selain lewat
-- importer, setiap versi perlu menjawab "dari mana asalnya": berkas di repo,
-- unggahan, atau suntingan sel — beserta siapa, kenapa, dan dari versi mana.
-- `sidik` = SHA-256 atas isi baku (`teksBaku()` di src/lib/norma.ts); itulah
-- yang mencocokkan versi di database dengan berkas di prisma/data/.
--
-- Baris lama dibiarkan NULL = "import sebelum Tahap H5".
ALTER TABLE "norm_tables" ADD COLUMN "asal" TEXT;
ALTER TABLE "norm_tables" ADD COLUMN "alasan" TEXT;
ALTER TABLE "norm_tables" ADD COLUMN "dibuat_oleh_id" TEXT;
ALTER TABLE "norm_tables" ADD COLUMN "dari_versi_id" TEXT;
ALTER TABLE "norm_tables" ADD COLUMN "sidik" TEXT;
