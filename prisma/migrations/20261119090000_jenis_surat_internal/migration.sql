-- Template pesan → Surat internal (3 Desember 2026, keputusan pemilik) — HANYA menambah
-- tiga nilai di EKOR "JenisKiriman" (urutan nilai enum Postgres menentukan ORDER BY;
-- menyisipkan di tengah menuntut enum dibuat ulang).
--
--   JADWAL_INTERNAL       surat jadwal interview untuk penilai & HRD
--   PEMBATALAN_INTERVIEW  surat pembatalan interview untuk penilai & HRD
--   HASIL_KE_USER         surat "Kirim hasil ke user"
--
-- Template-nya disimpan di template_kiriman (satu baris per surat, umum, saluran EMAIL;
-- isi = JSON bidang template). Tanpa baris = bunyi bawaan aplikasi (sama persis dengan
-- surat sebelum fitur ini). Kode lama tidak pernah menulis nilai ini, jadi aman dipasang
-- lebih dulu. Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

ALTER TYPE "JenisKiriman" ADD VALUE IF NOT EXISTS 'JADWAL_INTERNAL';
ALTER TYPE "JenisKiriman" ADD VALUE IF NOT EXISTS 'PEMBATALAN_INTERVIEW';
ALTER TYPE "JenisKiriman" ADD VALUE IF NOT EXISTS 'HASIL_KE_USER';
