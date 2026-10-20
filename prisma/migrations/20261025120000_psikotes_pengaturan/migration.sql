-- Psikotes, Tahap H4 (25 Oktober 2026). Hanya MENAMBAH.
--
-- `video_youtube`: tautan YouTube video instruksi pindah dari
-- prisma/data/video-youtube.json ke database, supaya bisa diganti tanpa deploy.
-- Keenam baris dipasang di sini dengan isi berkas itu saat dipindahkan — pada
-- saat itu KEENAMNYA KOSONG, jadi semuanya NULL. Berkasnya dibuang sesudahnya:
-- dua sumber untuk satu tautan pasti berselisih.
--
-- `catatan_pengaturan`: siapa mengubah apa dan kapan — saklar aktif tes dan
-- tautan video; norma dan gambar CFIT menyusul tanpa migrasi (`jenis` teks).
CREATE TABLE "video_youtube" (
    "kunci" TEXT NOT NULL,
    "tautan" TEXT,
    "diubah_oleh_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "video_youtube_pkey" PRIMARY KEY ("kunci")
);

INSERT INTO "video_youtube" ("kunci", "tautan", "updated_at") VALUES
    ('cfit-pembuka', NULL, CURRENT_TIMESTAMP),
    ('cfit-bagian-1', NULL, CURRENT_TIMESTAMP),
    ('cfit-bagian-2', NULL, CURRENT_TIMESTAMP),
    ('cfit-bagian-3', NULL, CURRENT_TIMESTAMP),
    ('cfit-bagian-4', NULL, CURRENT_TIMESTAMP),
    ('kraepelin', NULL, CURRENT_TIMESTAMP)
ON CONFLICT ("kunci") DO NOTHING;

CREATE TABLE "catatan_pengaturan" (
    "id" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,
    "sasaran" TEXT NOT NULL,
    "sebelum" JSONB,
    "sesudah" JSONB,
    "oleh_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catatan_pengaturan_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "catatan_pengaturan_jenis_sasaran_created_at_idx" ON "catatan_pengaturan"("jenis", "sasaran", "created_at");
CREATE INDEX "catatan_pengaturan_created_at_idx" ON "catatan_pengaturan"("created_at");
