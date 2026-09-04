-- Tautan hasil tes untuk user departemen pengguna (4 September 2026).
--
-- Ditulis tangan, bukan hasil `prisma migrate diff`: diff-nya ikut membawa
-- drift lama antara database dan skema (foreign key & index pada
-- screening_submissions, default pada agreement_docs.updated_at). Drift itu
-- urusan tersendiri, dan menumpangkannya di sini membuat migrasi ini tidak bisa
-- dibaca sebagai satu perubahan yang utuh.
--
-- Hanya MENAMBAH: satu nilai enum di ekor, dua tabel. Tidak ada yang dihapus
-- dan tidak ada kolom lama yang berubah bentuk.

-- Nilai enum ditaruh di EKOR daftar. Urutan nilai enum Postgres menentukan
-- hasil ORDER BY, dan menyisipkannya di tengah menuntut enum-nya dibuat ulang
-- beserta seluruh kolom yang memakainya.
ALTER TYPE "JenisSurat" ADD VALUE IF NOT EXISTS 'HASIL_KE_USER';

-- Orang dari departemen pengguna pada satu lowongan.
CREATE TABLE IF NOT EXISTS "position_users" (
    "id" TEXT NOT NULL,
    "position_id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "peran" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "position_users_pkey" PRIMARY KEY ("id")
);

-- Tautan hasil tanpa login: SATU per orang per sesi tes.
CREATE TABLE IF NOT EXISTS "result_links" (
    "id" TEXT NOT NULL,
    "test_session_id" TEXT NOT NULL,
    "position_user_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "token_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token_version" INTEGER NOT NULL DEFAULT 1,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "last_sent_at" TIMESTAMP(3),
    "first_access_at" TIMESTAMP(3),
    "last_access_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "result_links_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "position_users_position_id_idx" ON "position_users"("position_id");

-- Satu orang satu baris per lowongan: alamat kembar berarti dua tautan untuk
-- orang yang sama, dan salah satunya pasti ada yang lupa dibuka.
CREATE UNIQUE INDEX IF NOT EXISTS "position_users_position_id_email_key"
    ON "position_users"("position_id", "email");

CREATE UNIQUE INDEX IF NOT EXISTS "result_links_token_id_key" ON "result_links"("token_id");
CREATE INDEX IF NOT EXISTS "result_links_test_session_id_idx" ON "result_links"("test_session_id");

-- Inilah yang membuat pengiriman kedua memakai tautan yang SAMA alih-alih
-- menerbitkan yang baru.
CREATE UNIQUE INDEX IF NOT EXISTS "result_links_test_session_id_position_user_id_key"
    ON "result_links"("test_session_id", "position_user_id");

ALTER TABLE "position_users" ADD CONSTRAINT "position_users_position_id_fkey"
    FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "position_users" ADD CONSTRAINT "position_users_created_by_id_fkey"
    FOREIGN KEY ("created_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "result_links" ADD CONSTRAINT "result_links_test_session_id_fkey"
    FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RESTRICT, bukan CASCADE: baris user yang dihapus tidak boleh membawa serta
-- tautan yang sudah terbit. Yang benar menonaktifkannya (is_active), supaya
-- pertanyaan "waktu itu dikirim ke siapa" tetap bisa dijawab.
ALTER TABLE "result_links" ADD CONSTRAINT "result_links_position_user_id_fkey"
    FOREIGN KEY ("position_user_id") REFERENCES "position_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "result_links" ADD CONSTRAINT "result_links_created_by_id_fkey"
    FOREIGN KEY ("created_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
