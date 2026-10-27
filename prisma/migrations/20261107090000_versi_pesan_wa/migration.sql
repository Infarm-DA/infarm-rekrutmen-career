-- Versi pesan WhatsApp + rotasi otomatis (27 Oktober 2026) — HANYA menambah.
--
-- template_kiriman: satu jenis × saluran × lowongan boleh punya beberapa VERSI
-- WhatsApp. Baris lama = versi 1 (bawaan kolom), kunci `sasaran`-nya TIDAK
-- berubah — versi ke-2 dst. mendapat akhiran "|v2" dari `kunciSasaran()`.
-- `aktif` = ikut dirotasi. Kode lama tidak membaca kolom baru, dan tidak pernah
-- menulis versi > 1, jadi aman dipasang lebih dulu.
--
-- kiriman_kandidat.template_id: versi yang dipakai satu kiriman, supaya "Buka
-- lagi" dan antrean yang dilanjutkan memakai versi yang sama. Tanpa relasi —
-- versinya boleh dihapus; judulnya sudah disalin di `judul_template`.
--
-- wa_templates.aktif: variasi undangan interview yang ikut dirotasi.
--
-- Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

ALTER TABLE "template_kiriman" ADD COLUMN "varian" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "template_kiriman" ADD COLUMN "judul" TEXT;
ALTER TABLE "template_kiriman" ADD COLUMN "aktif" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "kiriman_kandidat" ADD COLUMN "template_id" TEXT;

ALTER TABLE "wa_templates" ADD COLUMN "aktif" BOOLEAN NOT NULL DEFAULT true;
