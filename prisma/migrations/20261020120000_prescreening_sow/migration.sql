-- Prescreening + SoW di tahap Lolos CV, kunci pilihan ganda, mengundurkan diri
-- di tahap mana pun, dan template kiriman per lowongan (20 Oktober 2026).
-- Keputusannya di docs/keputusan-alur-ui-2026-10.md.
--
-- Hanya MENAMBAH. Tidak ada kolom yang di-drop: `screening_forms.ujian` sengaja
-- dibiarkan supaya kode lama yang masih berjalan selama jeda deploy tidak gagal
-- membacanya. Kolom itu tidak dibaca kode baru dan akan di-drop di migrasi
-- berikutnya.

-- ---------------------------------------------------------------------------
-- 1. Peran form: FORM / UJIAN / PRESCREENING, menggantikan boolean `ujian`.
-- ---------------------------------------------------------------------------
CREATE TYPE "PeranForm" AS ENUM ('FORM', 'UJIAN', 'PRESCREENING');

ALTER TABLE "screening_forms"
  ADD COLUMN "peran" "PeranForm" NOT NULL DEFAULT 'FORM';

-- Seluruh ujian lama tetap ujian. Form lain tetap FORM (bawaan kolomnya).
UPDATE "screening_forms" SET "peran" = 'UJIAN' WHERE "ujian" = true;

CREATE INDEX "screening_forms_peran_idx" ON "screening_forms" ("peran");

-- ---------------------------------------------------------------------------
-- 2. Tautan jenis PRESCREENING — di ekor, aturan enum yang lama.
-- ---------------------------------------------------------------------------
ALTER TYPE "JenisTautan" ADD VALUE 'PRESCREENING';

-- ---------------------------------------------------------------------------
-- 3. Kunci pilihan ganda, opsional per soal. Kosong = tanpa kunci.
-- ---------------------------------------------------------------------------
ALTER TABLE "screening_questions"
  ADD COLUMN "kunci" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- ---------------------------------------------------------------------------
-- 4. Mengundurkan diri di tahap mana pun.
-- ---------------------------------------------------------------------------
ALTER TYPE "ApplicationStatus" ADD VALUE 'MENGUNDURKAN_DIRI';

ALTER TABLE "applications"
  ADD COLUMN "tahap_keluar" TEXT,
  ADD COLUMN "keluar_pada" TIMESTAMP(3),
  ADD COLUMN "keluar_alasan" TEXT,
  ADD COLUMN "status_sebelum_mundur" "ApplicationStatus";

-- ---------------------------------------------------------------------------
-- 5. Template kiriman per jenis × saluran × lowongan, dan teks yang terkirim.
-- ---------------------------------------------------------------------------
CREATE TYPE "JenisKiriman" AS ENUM ('PRESCREENING', 'PSIKOTES', 'PENOLAKAN');
CREATE TYPE "SaluranKiriman" AS ENUM ('EMAIL', 'WHATSAPP');
CREATE TYPE "StatusKiriman" AS ENUM ('TERKIRIM', 'GAGAL', 'DIMATIKAN', 'DIBUKA_WA');

CREATE TABLE "template_kiriman" (
  "id" TEXT NOT NULL,
  "jenis" "JenisKiriman" NOT NULL,
  "saluran" "SaluranKiriman" NOT NULL,
  "tahap" TEXT,
  "position_id" TEXT,
  "perihal" TEXT,
  "isi" TEXT NOT NULL,
  "sasaran" TEXT NOT NULL,
  "diubah_oleh_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "template_kiriman_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "template_kiriman_jenis_saluran_position_id_idx"
  ON "template_kiriman" ("jenis", "saluran", "position_id");

-- Unik per (jenis, saluran, tahap, lowongan) lewat kolom `sasaran` yang disusun
-- aplikasi. Bukan indeks ber-COALESCE: indeks seperti itu tidak bisa dinyatakan
-- di skema Prisma, dan `migrate dev` berikutnya akan membuangnya diam-diam.
CREATE UNIQUE INDEX "template_kiriman_sasaran_key" ON "template_kiriman" ("sasaran");

ALTER TABLE "template_kiriman"
  ADD CONSTRAINT "template_kiriman_position_id_fkey"
  FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "kiriman_kandidat" (
  "id" TEXT NOT NULL,
  "application_id" TEXT NOT NULL,
  "test_session_id" TEXT,
  "screening_id" TEXT,
  "jenis" "JenisKiriman" NOT NULL,
  "saluran" "SaluranKiriman" NOT NULL,
  "tahap" TEXT,
  "tujuan" TEXT,
  "perihal" TEXT,
  "isi" TEXT NOT NULL,
  "status" "StatusKiriman" NOT NULL,
  "oleh_id" TEXT,
  "pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "kiriman_kandidat_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "kiriman_kandidat_application_id_jenis_pada_idx"
  ON "kiriman_kandidat" ("application_id", "jenis", "pada");

ALTER TABLE "kiriman_kandidat"
  ADD CONSTRAINT "kiriman_kandidat_application_id_fkey"
  FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
