-- Ujian tulis (27 Agustus 2026)
--
-- Ujian tulis memakai tabel yang sama dengan form screening, bukan tabel
-- sendiri. Bentuk datanya memang sama persis: daftar pertanyaan berversi yang
-- dibekukan saat tautan diterbitkan, jawabannya masuk ke JSONB yang sama, dan
-- dikirim lewat tautan yang sama. Tabel kedua berarti mesin versi kedua, jalur
-- pembekuan kedua, dan pemeriksa jawaban kedua — dan yang kedua pasti menyimpang
-- dari yang pertama suatu hari, tanpa memunculkan error.
--
-- Yang membedakan cuma satu kolom, dan kolom itu dibaca layar: bentuk jawaban
-- yang ditawarkan, tempatnya di pemetaan lowongan, dan tempatnya saat dibaca
-- HRD.

ALTER TABLE "screening_forms" ADD COLUMN "ujian" BOOLEAN NOT NULL DEFAULT false;

-- Jenis form jadi boleh kosong, KHUSUS untuk ujian tulis.
--
-- "Jenis" menjawab untuk apa sebuah form disusun. Ujian sudah menjawabnya lewat
-- namanya sendiri, dan daftar jenis di aplikasi ini sengaja berangkat kosong —
-- kalau jenis tetap diwajibkan, ujian pertama tidak bisa dibuat sama sekali
-- sampai ada yang mengarang satu nama jenis lebih dulu.
--
-- Yang tetap mewajibkannya untuk form biasa adalah `periksaFormTerbit()`, bukan
-- database: aturannya berbeda menurut isi kolom lain, dan itu bukan hal yang
-- bisa dinyatakan sebagai NOT NULL.
ALTER TABLE "screening_forms" ALTER COLUMN "jenis_id" DROP NOT NULL;

CREATE INDEX "screening_forms_ujian_idx" ON "screening_forms"("ujian");
