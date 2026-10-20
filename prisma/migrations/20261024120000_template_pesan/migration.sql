-- Template pesan, Tahap H3 (24 Oktober 2026). Hanya MENAMBAH.
--
-- `bawaan`: satu variasi WA undangan interview boleh ditandai default, lalu
-- terpilih lebih dulu di panel kirim (keputusan HRD 24 Oktober 2026 —
-- membatalkan "tidak ada template yang terpilih lebih dulu" dari 22 September).
-- Bawaan FALSE untuk seluruh baris lama, jadi perilaku panel tidak berubah
-- sampai HRD menandai salah satunya.
--
-- `diubah_oleh_id`: siapa yang terakhir mengubah (template_kiriman sudah punya
-- kolom yang sama). Tanpa relasi, sama seperti template_kiriman: akun yang
-- dihapus tidak boleh menghalangi apa pun.
ALTER TABLE "wa_templates" ADD COLUMN "bawaan" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "wa_templates" ADD COLUMN "diubah_oleh_id" TEXT;
