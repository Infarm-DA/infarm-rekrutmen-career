-- Sumber lamaran: DARI MANA kandidatnya datang, bukan bagaimana lamarannya
-- masuk ke aplikasi.
--
-- Kedua pertanyaan itu sebelumnya bercampur di satu kolom: `MANUAL` menjawab
-- "diketik HRD" — cara masuk — sementara `GLINTS` menjawab asalnya. Akibatnya
-- seluruh lamaran ketikan tercatat berasal dari tempat yang sama, padahal justru
-- merekalah yang paling beragam asalnya, dan pertanyaan "saluran mana yang layak
-- dibayar" tidak bisa dijawab sama sekali.
--
-- `MANUAL` sengaja TIDAK dihapus: baris lama masih memakainya, dan menghapus
-- nilai enum Postgres menuntut seluruh kolom yang memakainya dibuat ulang. Ia
-- cuma berhenti ditawarkan di layar.
--
-- Nilai baru ditaruh di EKOR daftar, bukan disisipkan menurut abjad: urutan
-- nilai enum Postgres menentukan hasil `ORDER BY`, dan menyisipkan di tengah
-- menuntut enum-nya dibuat ulang beserta seluruh kolom yang memakainya.
ALTER TYPE "ApplicationSource" ADD VALUE IF NOT EXISTS 'REFERENSI';
ALTER TYPE "ApplicationSource" ADD VALUE IF NOT EXISTS 'JOBSTREET';
ALTER TYPE "ApplicationSource" ADD VALUE IF NOT EXISTS 'PINTARNYA';
ALTER TYPE "ApplicationSource" ADD VALUE IF NOT EXISTS 'LINKEDIN';
ALTER TYPE "ApplicationSource" ADD VALUE IF NOT EXISTS 'LAINNYA';

-- Keterangan saluran untuk `LAINNYA`. Kosong untuk sumber yang lain.
--
-- Wajibnya dijaga aplikasi (`periksaSumber()`), bukan NOT NULL: aturannya
-- bergantung pada isi kolom `source`, dan itu bukan hal yang bisa dinyatakan
-- sebagai batasan kolom.
ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "source_lain" TEXT;
