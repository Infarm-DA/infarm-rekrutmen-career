-- Undangan interview lewat EMAIL bertemplate (26 Oktober 2026) — HANYA menambah.
--
-- Satu nilai enum di EKOR "JenisKiriman". Template emailnya disimpan di
-- template_kiriman (jenis UNDANGAN_INTERVIEW, saluran EMAIL, umum), dan surat
-- yang benar-benar terkirim dicatat di kiriman_kandidat supaya ikut jatah
-- email per jam. Kode lama tidak membaca nilai ini, jadi aman dipasang lebih dulu.
--
-- Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

ALTER TYPE "JenisKiriman" ADD VALUE IF NOT EXISTS 'UNDANGAN_INTERVIEW';
