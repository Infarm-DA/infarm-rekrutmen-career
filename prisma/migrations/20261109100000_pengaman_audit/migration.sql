-- Tiga pengaman dari audit bug 28–29 Oktober 2026, digabung supaya produksi
-- cukup SATU kali `npm run db:deploy` (bersama 20261109090000_indeks_unik_sesi).
-- Keputusan pemilik 29 Oktober 2026.
--
-- HANYA MENAMBAH: satu kolom berbawaan, satu kolom nullable, satu tabel baru,
-- indeks. Kode yang sedang berjalan tidak membaca satu pun, jadi aman dipasang
-- SEBELUM kodenya ter-deploy. Idempoten. Sesudahnya: `npm run cek:rls`.
--
-- SEBELUM `db:deploy` ke produksi: docs/sql/cek-duplikat-sebelum-indeks-unik.sql
-- (Q1 & Q2 harus nol baris — Q1 juga menjamin isi awal di bawah tidak bentrok).

-- ── BUG-023: urutan soal Kraepelin kotak dijaga server — HANYA attempt baru ──
-- `startAttempt()` mengisi `true` untuk Kraepelin kotak. Attempt yang sudah
-- ada (termasuk yang sedang berjalan saat deploy) bernilai bawaan `false`
-- selamanya dan tetap memakai perilaku lama.
ALTER TABLE "test_attempts" ADD COLUMN IF NOT EXISTS "urutan_dijaga" BOOLEAN NOT NULL DEFAULT false;

-- ── BUG-007: percobaan login GAGAL, per email DAN per IP ──
-- Hanya yang gagal yang dicatat; login berhasil menghapus catatan email itu.
-- Baris lebih dari 24 jam dibuang oleh kode saat login.
CREATE TABLE IF NOT EXISTS "percobaan_login" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "waktu" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "percobaan_login_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "percobaan_login" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS "percobaan_login_email_waktu_idx" ON "percobaan_login"("email", "waktu");
CREATE INDEX IF NOT EXISTS "percobaan_login_ip_waktu_idx" ON "percobaan_login"("ip", "waktu");
CREATE INDEX IF NOT EXISTS "percobaan_login_waktu_idx" ON "percobaan_login"("waktu");

-- ── BUG-001: satu lamaran paling banyak SATU sesi tes ──
-- Arah sebaliknya dari `applications.test_session_id`, supaya sesi yatim pun
-- terikat: dua sesi untuk satu lamaran ditolak indeks unik (Postgres tidak
-- menganggap NULL bentrok, jadi sesi tanpa lamaran tetap boleh banyak).
-- Diisi `terbitkanLinkTes()` & `siapkanPindahInterview()` di transaksi
-- pembuatan sesinya.
ALTER TABLE "test_sessions" ADD COLUMN IF NOT EXISTS "application_id" TEXT;

-- Isi awal dari tabel lamaran. Hanya baris yang belum terisi — idempoten.
UPDATE "test_sessions" s
   SET "application_id" = a."id"
  FROM "applications" a
 WHERE a."test_session_id" = s."id"
   AND s."application_id" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "test_sessions_application_id_key" ON "test_sessions"("application_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_sessions_application_id_fkey') THEN
    ALTER TABLE "test_sessions" ADD CONSTRAINT "test_sessions_application_id_fkey"
      FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
