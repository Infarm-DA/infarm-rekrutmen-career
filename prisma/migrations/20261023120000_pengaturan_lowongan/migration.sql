-- Pengaturan lowongan, Tahap H2 (23 Oktober 2026). Hanya MENAMBAH — tidak ada
-- kolom atau baris yang dihapus. Bawaan setiap kolom baru dipilih supaya
-- perilaku untuk data lama tidak berubah; alasannya di schema.prisma.

-- Daftar departemen, berangkat kosong.
CREATE TABLE "departments" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "urut" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "departments_slug_key" ON "departments"("slug");

-- Lowongan: departemen + anggaran gaji (hanya HRD).
ALTER TABLE "positions" ADD COLUMN "departemen_id" TEXT;
ALTER TABLE "positions" ADD COLUMN "anggaran_min" INTEGER;
ALTER TABLE "positions" ADD COLUMN "anggaran_max" INTEGER;
ALTER TABLE "positions" ADD CONSTRAINT "positions_departemen_id_fkey"
    FOREIGN KEY ("departemen_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- User peminta: ikut interview + hasil yang diterima.
ALTER TABLE "position_users" ADD COLUMN "ikut_interview" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "position_users" ADD COLUMN "terima_prescreening" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "position_users" ADD COLUMN "terima_psikotes" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "position_users" ADD COLUMN "terima_ujian" BOOLEAN NOT NULL DEFAULT true;

-- Tautan hasil: bagian yang boleh dibaca. Kosong = tautan lama (psikotes + ujian).
ALTER TABLE "result_links" ADD COLUMN "bagian" TEXT[] DEFAULT ARRAY[]::TEXT[];
