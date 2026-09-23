-- Template pesan WhatsApp yang disusun HRD (22 September 2026).
--
-- Beberapa template untuk satu jenis pesan (sekarang: undangan interview),
-- dipilih HRD setiap kali mengirim supaya pesan ke banyak nomor tidak seragam.
--
-- Additive: satu tabel baru, tidak ada tabel lama yang berubah. Kode lama yang
-- masih berjalan tidak membaca tabel ini, jadi migrasinya aman dijalankan
-- sebelum kode barunya terbit.
CREATE TABLE "wa_templates" (
    "id" TEXT NOT NULL,
    "jenis" TEXT NOT NULL DEFAULT 'UNDANGAN_INTERVIEW',
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "urut" INTEGER NOT NULL DEFAULT 0,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wa_templates_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "wa_templates_jenis_urut_idx" ON "wa_templates"("jenis", "urut");
