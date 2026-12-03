-- Perlu dicek & daftar hitam (putaran 4, 3 Desember 2026 — keputusan pemilik 10.09/10.21) — HANYA menambah.
--
-- daftar_hitam: satu baris per orang yang ditandai admin. Dicocokkan lewat email,
-- nomor HP (9 digit terakhir, pola lamaran-ganda.ts), atau NIK (16 digit) — nama saja
-- tidak pernah. Tidak pernah dihapus: "Cabut" mengisi dicabut_pada (jejak tetap).
-- berlaku_sampai KOSONG = tanpa batas (hanya alasan MANTAN_KARYAWAN; dijaga aplikasi).
--
-- applications.dicek_pada / dicek_oleh_id: tombol "Sudah dicek" (siapa & kapan).
-- screening_submissions.nik: NIK dari formulir data diri, disalin saat dikirim kandidat
-- (pertanyaan berlabel NIK / Nomor KTP), supaya bisa dicocokkan tanpa membaca ulang jawaban.
--
-- Kode lama tidak membaca satu pun, jadi aman dipasang sebelum kodenya. Idempoten.
-- RLS menyala tanpa policy. Sesudahnya: `npm run cek:rls`.

CREATE TABLE IF NOT EXISTS "daftar_hitam" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT,
    "nomor" TEXT,
    "nomor_kunci" TEXT,
    "nik" TEXT,
    "alasan" TEXT NOT NULL,
    "catatan" TEXT,
    "berlaku_sampai" TIMESTAMP(3),
    "lamaran_id" TEXT,
    "dibuat_oleh_id" TEXT,
    "diubah_oleh_id" TEXT,
    "dicabut_pada" TIMESTAMP(3),
    "dicabut_oleh_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daftar_hitam_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "daftar_hitam" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS "daftar_hitam_email_idx" ON "daftar_hitam"("email");
CREATE INDEX IF NOT EXISTS "daftar_hitam_nomor_kunci_idx" ON "daftar_hitam"("nomor_kunci");
CREATE INDEX IF NOT EXISTS "daftar_hitam_nik_idx" ON "daftar_hitam"("nik");

ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "dicek_pada" TIMESTAMP(3);
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "dicek_oleh_id" TEXT;
ALTER TABLE "screening_submissions" ADD COLUMN IF NOT EXISTS "nik" TEXT;
