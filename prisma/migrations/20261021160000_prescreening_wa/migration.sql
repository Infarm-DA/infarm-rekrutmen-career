-- Prescreening lewat WhatsApp (keputusan HRD 20 Oktober 2026, siang).
-- Hanya menambah: nilai enum di ekor, dua enum baru, tiga kolom, dan
-- melonggarkan NOT NULL pada token tautan screening. Tidak ada yang dihapus —
-- prescreening lewat aplikasi tetap bisa dipilih.

-- Template teks bebas per lowongan (tanpa {{link}}, {{pertanyaan}} opsional).
ALTER TYPE "JenisKiriman" ADD VALUE 'PRESCREENING_WA';

-- Baris tanpa tautan: keputusan prescreening yang jawabannya ada di WhatsApp.
ALTER TYPE "JenisTautan" ADD VALUE 'PRESCREENING_WA';

CREATE TYPE "ModePrescreening" AS ENUM ('WHATSAPP', 'APLIKASI');
CREATE TYPE "SikapSow" AS ENUM ('SETUJU', 'TIDAK_SETUJU');

-- Bawaan WHATSAPP untuk lowongan baru DAN lama — keputusan HRD.
ALTER TABLE "positions" ADD COLUMN "mode_prescreening" "ModePrescreening" NOT NULL DEFAULT 'WHATSAPP';

-- Baris PRESCREENING_WA tidak punya tautan. NULL, bukan token karangan: tanda
-- tangan tautan adalah HMAC atas token_id, jadi token karangan pun sah.
-- Indeks unik token_id tetap; Postgres membolehkan banyak NULL di sana.
ALTER TABLE "screening_submissions" ALTER COLUMN "token_id" DROP NOT NULL;
ALTER TABLE "screening_submissions" ALTER COLUMN "token_hash" DROP NOT NULL;
ALTER TABLE "screening_submissions" ADD COLUMN "sow_dicatat" "SikapSow";

ALTER TABLE "kiriman_kandidat" ADD COLUMN "judul_template" TEXT;
