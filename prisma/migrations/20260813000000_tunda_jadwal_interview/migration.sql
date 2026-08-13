-- Status "Tunda" untuk lamaran, jadwal interview, dan masa berlaku link yang
-- dihitung sejak undangannya terkirim.
--
-- SELURUHNYA PENAMBAHAN. Tidak ada kolom yang dibuang, tidak ada nilai enum yang
-- dihapus, tidak ada data lama yang berubah artinya.
--
-- `link_sent_at` sengaja TIDAK diisi mundur untuk sesi yang sudah ada. Kolom
-- `invited_at` yang sekarang terisi menandakan undangannya DICOBA dikirim, bukan
-- bahwa surat itu sampai — memakainya sebagai bukti pengiriman justru
-- memperpanjang masa berlaku link yang mungkin tidak pernah diterima siapa pun.
-- Sesi lama tetap memakai perhitungan lama; hanya sesi baru yang memakai aturan
-- baru.

-- AlterEnum
ALTER TYPE "ApplicationStatus" ADD VALUE 'ON_HOLD';

-- AlterTable
ALTER TABLE "test_sessions" ADD COLUMN     "interview_at" TIMESTAMP(3),
ADD COLUMN     "interview_guests" TEXT[],
ADD COLUMN     "interview_host" TEXT,
ADD COLUMN     "interview_location" TEXT,
ADD COLUMN     "interview_minutes" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "interview_note" TEXT,
ADD COLUMN     "interview_revision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "interview_sent_at" TIMESTAMP(3),
ADD COLUMN     "interview_uid" TEXT,
ADD COLUMN     "link_sent_at" TIMESTAMP(3),
ADD COLUMN     "valid_for_days" INTEGER NOT NULL DEFAULT 7;

