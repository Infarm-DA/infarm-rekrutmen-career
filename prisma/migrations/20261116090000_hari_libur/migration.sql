-- Hari libur dari database (fitur #8, 3 Desember 2026, keputusan pemilik) — HANYA menambah.
--
-- Satu baris = satu tanggal (UNIQUE). Menggantikan daftar `libur` di
-- prisma/data/kalender-kerja.json sebagai sumber utama; berkas itu tetap CADANGAN
-- (database kosong / gagal dibaca → berkas). Disunting admin di Pengaturan → Hari libur.
--
--   jenis         NASIONAL | CUTI_BERSAMA | LIBUR_KANTOR (teks, bukan enum: tanpa migrasi kalau bertambah)
--   kantor_masuk  cuti bersama yang TIDAK diikuti kantor — hari itu tetap hari kerja
--   asal          ISI_AWAL (skrip `libur:isi-awal`) | ADMIN (layar)
--   tanggal       DATE — dibandingkan sebagai teks YYYY-MM-DD, tidak digeser WIB
--
-- Kode lama tidak membacanya, jadi aman dipasang sebelum kodenya. Idempoten.
-- RLS menyala tanpa policy (lihat "Data API Supabase ditutup"). Sesudahnya: `npm run cek:rls`.

CREATE TABLE IF NOT EXISTS "hari_libur" (
    "id" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "jenis" TEXT NOT NULL,
    "nama" TEXT,
    "kantor_masuk" BOOLEAN NOT NULL DEFAULT false,
    "sumber" TEXT,
    "asal" TEXT NOT NULL DEFAULT 'ADMIN',
    "dibuat_oleh_id" TEXT,
    "diubah_oleh_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hari_libur_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "hari_libur" ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS "hari_libur_tanggal_key" ON "hari_libur"("tanggal");
