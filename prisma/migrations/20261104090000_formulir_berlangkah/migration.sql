-- Formulir data diri berlangkah, kelompok berulang, nomor WhatsApp (M1b,
-- 24 Oktober 2026). Hanya menambah kolom yang boleh kosong / berbawaan, tanpa
-- tabel baru (RLS tidak berubah). Bisa dipasang sebelum kodenya ter-deploy —
-- kode lama tidak membaca kolom ini.

-- Kelompok berulang (K-J): bermakna hanya pada baris JUDUL_BAGIAN formulir
-- data diri. Bawaan false = semua form lama tetap kelompok biasa.
ALTER TABLE "screening_questions" ADD COLUMN "berulang" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "screening_questions" ADD COLUMN "maks_baris" INTEGER;

-- Simpan sementara formulir berlangkah (K-I). BUKAN jawaban: status, isian
-- baku, dan `jawaban` hanya berubah saat Kirim.
ALTER TABLE "screening_submissions" ADD COLUMN "isian_sementara" JSONB;
ALTER TABLE "screening_submissions" ADD COLUMN "langkah_terakhir" INTEGER;
ALTER TABLE "screening_submissions" ADD COLUMN "disimpan_sementara_pada" TIMESTAMP(3);

-- Nomor WhatsApp yang dikonfirmasi kandidat di formulir data diri (K-K).
-- Data lamaran (`applications.phone`) TIDAK ikut berubah.
ALTER TABLE "screening_submissions" ADD COLUMN "telepon_diisi" TEXT;
