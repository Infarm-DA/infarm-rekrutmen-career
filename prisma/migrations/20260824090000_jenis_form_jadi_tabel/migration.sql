-- Jenis form screening: dari enum Postgres jadi tabel yang bisa diisi HRD.
--
-- Sebabnya: nilai enum Postgres hanya bisa ditambah lewat migrasi, artinya
-- setiap jenis baru menuntut orang yang bisa membuka terminal. Aplikasi ini
-- dioperasikan HRD sepenuhnya lewat UI.
--
-- Ditulis tangan, bukan hasil `prisma migrate dev`, supaya urutan pemindahan
-- datanya terkendali: baris lama HARUS sudah punya jenis_id sebelum kolomnya
-- dijadikan NOT NULL, dan kolom enum lama baru dibuang setelah itu.

CREATE TABLE "screening_form_types" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "keterangan" TEXT,
    "urut" INTEGER NOT NULL DEFAULT 0,
    "bawaan" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "screening_form_types_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "screening_form_types_slug_key" ON "screening_form_types"("slug");

-- Tiga jenis bawaan. Dua yang pertama menggantikan nilai enum lama satu lawan
-- satu; "Screening awal" baru, dan namanya ditetapkan HRD.
--
-- Ini BUKAN pelanggaran aturan "pustaka berangkat kosong, tidak diisi contoh".
-- Yang dilarang di sana adalah PERTANYAAN — alat penilaian yang menggugurkan
-- orang. Ini cuma label pengelompokan; tanpa satu pun baris di sini, form
-- pertama tidak bisa dibuat sama sekali.
INSERT INTO "screening_form_types" ("id", "nama", "slug", "keterangan", "urut", "bawaan") VALUES
  ('jft_screening_awal', 'Screening awal', 'screening awal',
   'Pertanyaan pembuka yang ditanyakan ke hampir semua pelamar.', 1, true),
  ('jft_lanjutan', 'Pertanyaan lanjutan', 'pertanyaan lanjutan',
   'Kesediaan & ekspektasi: tanggal bisa bergabung, gaji yang diharapkan, kesediaan ditempatkan di luar kota.', 2, true),
  ('jft_kompetensi', 'Pertanyaan kompetensi', 'pertanyaan kompetensi',
   'Pertanyaan yang menunjukkan kemampuan, biasanya berbeda tiap posisi. Boleh meminta tautan portofolio.', 3, true);

ALTER TABLE "screening_forms" ADD COLUMN "jenis_id" TEXT;

-- Pemindahan datanya. KOMPETENSI -> kompetensi; sisanya (LANJUTAN, termasuk
-- baris yang entah bagaimana kosong) -> lanjutan, yang memang nilai bawaan
-- kolom enum lama.
UPDATE "screening_forms"
   SET "jenis_id" = CASE WHEN "jenis" = 'KOMPETENSI' THEN 'jft_kompetensi' ELSE 'jft_lanjutan' END;

ALTER TABLE "screening_forms" ALTER COLUMN "jenis_id" SET NOT NULL;

ALTER TABLE "screening_forms"
  ADD CONSTRAINT "screening_forms_jenis_id_fkey"
  FOREIGN KEY ("jenis_id") REFERENCES "screening_form_types"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "screening_forms_jenis_id_idx" ON "screening_forms"("jenis_id");

-- Kolom enum lama dibuang, bukan ditinggal. Kolom turunan yang tidak dibaca
-- siapa pun cepat atau lambat menyimpang dari yang dibaca — dan penyimpangan
-- itu tidak memunculkan error, hanya keterangan yang salah di layar.
ALTER TABLE "screening_forms" DROP COLUMN "jenis";

DROP TYPE "JenisForm";
