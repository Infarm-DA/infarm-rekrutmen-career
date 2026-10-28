-- Template pesan "Tes teknis" — tautan ujian tulis (27 Oktober 2026). HANYA
-- menambah satu nilai enum di EKOR (urutan nilai enum Postgres menentukan
-- ORDER BY; menyisipkan di tengah menuntut enum dibuat ulang).
--
-- Kode lama tidak pernah menulis nilai ini, jadi aman dipasang lebih dulu.
-- Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

ALTER TYPE "JenisKiriman" ADD VALUE IF NOT EXISTS 'UJIAN';
