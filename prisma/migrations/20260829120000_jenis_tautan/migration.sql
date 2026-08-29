-- Jenis tautan screening: FORM (naskah + formulir) atau UJIAN (ujian tulis).
--
-- Sebelum ini tiap kandidat cuma menerima SATU tautan yang memuat semuanya
-- sekaligus. Sejak alurnya dipecah, satu orang bisa memegang dua tautan yang
-- hidup pada waktu berbeda — dan tanpa kolom ini aplikasi harus menebak jenis
-- tautan dari isinya, yang salah untuk tautan yang kebetulan kosong.
--
-- Bawaannya FORM: seluruh baris lama memang jenis itu.
CREATE TYPE "JenisTautan" AS ENUM ('FORM', 'UJIAN');

ALTER TABLE "screening_submissions"
  ADD COLUMN "jenis" "JenisTautan" NOT NULL DEFAULT 'FORM';

-- Dicari bersama applicationId saat halaman Progress rekrutmen memilah tautan
-- form dari tautan ujian untuk tiap lamaran.
CREATE INDEX "screening_submissions_application_id_jenis_idx"
  ON "screening_submissions" ("application_id", "jenis");
