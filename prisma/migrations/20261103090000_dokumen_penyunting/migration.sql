-- Penyunting dokumen halaman penuh (M1, 23 Oktober 2026). Hanya menambah:
-- satu nilai enum di ekor dan tiga kolom yang boleh kosong. Bisa dipasang
-- sebelum kodenya ter-deploy — kode lama tidak membaca kolom baru, dan tidak
-- ada baris yang memakai BULAN_TAHUN sebelum kode baru menulisnya.
--
-- Nilai enum TIDAK dipakai di migrasi ini: ADD VALUE boleh di dalam transaksi
-- (Postgres 12+), asal nilainya tidak dipakai di transaksi yang sama.

-- Bulan & tahun tanpa tanggal ("2024-03"), untuk formulir data diri.
ALTER TYPE "BentukJawaban" ADD VALUE 'BULAN_TAHUN';

-- Siapa yang terakhir menyimpan baris form (draf disimpan / versi terbit).
-- Tanpa relasi — nama dicari dari hrd_users, pola template_kiriman.
ALTER TABLE "screening_forms" ADD COLUMN "diubah_oleh_id" TEXT;

-- Petunjuk pengerjaan tes teknis, tampil sebelum soal. Dibekukan per versi.
ALTER TABLE "screening_forms" ADD COLUMN "petunjuk" TEXT;

-- Tautan bahan per soal tes teknis (URL saja, tanpa unggah berkas).
ALTER TABLE "screening_questions" ADD COLUMN "tautan_bahan" TEXT;
