-- Alasan tidak lolos sebagai kode (26 Oktober 2026, keputusan HRD) — HANYA menambah.
--
-- Satu tipe enum baru dan satu kolom nullable di `applications`. Baris lama
-- tetap NULL; teks bebas lama tetap di `keluar_alasan`. Kode lama yang belum
-- ter-deploy tidak membaca kolom ini, jadi migrasi aman dipasang lebih dulu.
--
-- Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

CREATE TYPE "AlasanTidakLolos" AS ENUM ('TEKNIS_BELUM_SESUAI', 'PERNAH_MENDAFTAR', 'BERKAS_TIDAK_LENGKAP');

ALTER TABLE "applications" ADD COLUMN "alasan_tidak_lolos" "AlasanTidakLolos";
