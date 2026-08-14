-- CreateEnum
CREATE TYPE "JenisSurat" AS ENUM ('UNDANGAN_TEST', 'PENOLAKAN_SCREENING', 'PENOLAKAN_TEST', 'JADWAL_INTERVIEW', 'JADWAL_INTERVIEW_INTERNAL');

-- CreateEnum
CREATE TYPE "StatusKirim" AS ENUM ('TERKIRIM', 'GAGAL');

-- CreateTable
CREATE TABLE "mail_deliveries" (
    "id" TEXT NOT NULL,
    "kunci" TEXT NOT NULL,
    "jenis" "JenisSurat" NOT NULL,
    "tujuan" TEXT NOT NULL,
    "status" "StatusKirim" NOT NULL,
    "percobaan" INTEGER NOT NULL DEFAULT 1,
    "alasan" TEXT,
    "sebab" TEXT,
    "test_session_id" TEXT,
    "application_id" TEXT,
    "terakhir_dicoba" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "terkirim_pada" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mail_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mail_deliveries_kunci_key" ON "mail_deliveries"("kunci");

-- CreateIndex
CREATE INDEX "mail_deliveries_status_terakhir_dicoba_idx" ON "mail_deliveries"("status", "terakhir_dicoba");

-- AddForeignKey
ALTER TABLE "mail_deliveries" ADD CONSTRAINT "mail_deliveries_test_session_id_fkey" FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mail_deliveries" ADD CONSTRAINT "mail_deliveries_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

