-- Jawaban form screening dari sisi kandidat.
--
-- Satu baris = satu tautan yang diterbitkan HRD, beserta jawaban yang masuk
-- lewatnya. Tautan dan jawabannya sengaja tidak dipisah jadi dua tabel: satu
-- tautan hanya bisa dijawab sekali, jadi pemisahan itu hanya menambah join.
--
-- KEDALUWARSA tidak ada di enum status. Ia turunan dari expires_at dan jam
-- sekarang; menyimpannya menuntut ada yang rajin memperbaruinya, dan begitu
-- satu jalur lupa, layar menampilkan "menunggu" untuk tautan yang sudah mati.

CREATE TYPE "StatusScreening" AS ENUM ('MENUNGGU', 'SETUJU', 'TIDAK_BERSEDIA');

CREATE TABLE "screening_submissions" (
    "id" TEXT NOT NULL,
    "form_id" TEXT NOT NULL,
    "token_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token_version" INTEGER NOT NULL DEFAULT 1,
    "application_id" TEXT,
    "position_id" TEXT,
    "nama_tujuan" TEXT,
    "email_tujuan" TEXT,
    "telepon_tujuan" TEXT,
    "status" "StatusScreening" NOT NULL DEFAULT 'MENUNGGU',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "first_access_at" TIMESTAMP(3),
    "last_access_at" TIMESTAMP(3),
    "nama_diisi" TEXT,
    "email_diisi" TEXT,
    "jabatan_diisi" TEXT,
    "posisi_diisi" TEXT,
    "jawaban" JSONB,
    "agreed_at" TIMESTAMP(3),
    "declined_at" TIMESTAMP(3),
    "alasan_tolak" TEXT,
    "agreed_ip" TEXT,
    "agreed_user_agent" TEXT,
    "naskah_hash" TEXT,
    "issued_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "screening_submissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "screening_submissions_token_id_key" ON "screening_submissions"("token_id");
CREATE INDEX "screening_submissions_status_idx" ON "screening_submissions"("status");
CREATE INDEX "screening_submissions_application_id_idx" ON "screening_submissions"("application_id");
CREATE INDEX "screening_submissions_form_id_idx" ON "screening_submissions"("form_id");

-- Form yang sudah dijawab TIDAK boleh terhapus: tanpa naskahnya, persetujuan
-- yang tercatat tidak merujuk apa pun lagi. Karena itu RESTRICT, bukan CASCADE.
ALTER TABLE "screening_submissions" ADD CONSTRAINT "screening_submissions_form_id_fkey"
    FOREIGN KEY ("form_id") REFERENCES "screening_forms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "screening_submissions" ADD CONSTRAINT "screening_submissions_application_id_fkey"
    FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "screening_submissions" ADD CONSTRAINT "screening_submissions_position_id_fkey"
    FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "screening_submissions" ADD CONSTRAINT "screening_submissions_issued_by_id_fkey"
    FOREIGN KEY ("issued_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
