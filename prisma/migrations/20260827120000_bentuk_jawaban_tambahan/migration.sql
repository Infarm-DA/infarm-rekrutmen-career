-- Lima bentuk jawaban baru untuk form kandidat yang panjang.
--
-- Semuanya DITAMBAHKAN DI AKHIR. Urutan nilai enum Postgres menentukan hasil
-- ORDER BY, dan menyisipkan di tengah menuntut enum-nya dibuat ulang beserta
-- seluruh kolom yang memakainya.
--
-- `IF NOT EXISTS` supaya migrasi ini aman dijalankan ulang di lingkungan yang
-- sudah pernah menerimanya sebagian.

ALTER TYPE "BentukJawaban" ADD VALUE IF NOT EXISTS 'RUPIAH';
ALTER TYPE "BentukJawaban" ADD VALUE IF NOT EXISTS 'RENTANG_RUPIAH';
ALTER TYPE "BentukJawaban" ADD VALUE IF NOT EXISTS 'EMAIL';
ALTER TYPE "BentukJawaban" ADD VALUE IF NOT EXISTS 'TELEPON';
ALTER TYPE "BentukJawaban" ADD VALUE IF NOT EXISTS 'JUDUL_BAGIAN';
