-- Formulir data diri lengkap (26 November 2026, keputusan pemilik) — HANYA menambah.
--
-- `screening_questions.syarat` (JSON, boleh kosong): "Tampil hanya jika…". Bentuknya
-- { "pemicu": <nomor urut pertanyaan pemicu di form yang sama>, "cara": "SAMA" | "TIDAK_SAMA",
--   "nilai": ["…"] }. NULL = selalu tampil, persis seperti seluruh pertanyaan lama.
-- `screening_questions.sub_bagian`: judul bagian yang TIDAK memulai langkah baru (mis.
-- "Saudara kandung" di dalam langkah Keluarga). FALSE = judul memulai langkah, seperti dulu.
-- Nilai enum `PERSETUJUAN` di EKOR `BentukJawaban`: centang pernyataan yang wajib dicentang.
--
-- Tidak ada baris lama yang diubah; kode lama tidak membaca kolom baru. Aman dipasang
-- sebelum kodenya, SELAMA belum ada pertanyaan berbentuk PERSETUJUAN (kode lama tidak
-- mengenal nilai itu) — skrip isi formulir dijalankan SESUDAH kode baru terbit.
-- Aman diulang (IF NOT EXISTS). Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

ALTER TYPE "BentukJawaban" ADD VALUE IF NOT EXISTS 'PERSETUJUAN';

ALTER TABLE "screening_questions" ADD COLUMN IF NOT EXISTS "syarat" JSONB;
ALTER TABLE "screening_questions" ADD COLUMN IF NOT EXISTS "sub_bagian" BOOLEAN NOT NULL DEFAULT false;
