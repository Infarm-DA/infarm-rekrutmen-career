-- Ringkasan psikotes AI (putaran 5, 3 Desember 2026 — keputusan pemilik 13.30) — HANYA menambah.
--
-- pengaturan_ai: satu baris per fitur (sekarang RINGKASAN_PSIKOTES). Saklar, penyedia,
--   model, kunci API TERENKRIPSI (AES-256-GCM, env AI_KUNCI_ENKRIPSI) + 4 huruf
--   terakhirnya untuk ditampilkan, berkas aturan, batas biaya per bulan (sen USD).
-- prompt_ai_versi: setiap simpan = versi baru; versi lama TIDAK dihapus.
-- ringkasan_ai: draf / disetujui per sesi tes. Baris yang DISETUJUI tidak disunting
--   lagi ("Ubah" membuat draf baru), jadi rujukan dari result_links tetap utuh.
-- pemakaian_ai: biaya per panggilan (sen USD), dijumlah per bulan WIB untuk batas.
-- result_links.ringkasan_ai_id: ringkasan yang DIBEKUKAN saat "Kirim hasil ke user".
--
-- Kode lama tidak membaca satu pun — aman dipasang sebelum kodenya. Idempoten.
-- RLS menyala tanpa policy. Sesudahnya: `npm run cek:rls`.

CREATE TABLE IF NOT EXISTS "pengaturan_ai" (
    "id" TEXT NOT NULL,
    "fitur" TEXT NOT NULL,
    "nyala" BOOLEAN NOT NULL DEFAULT false,
    "penyedia" TEXT,
    "model" TEXT,
    "kunci_terenkripsi" TEXT,
    "kunci_akhir" TEXT,
    "aturan_nama" TEXT,
    "aturan_isi" TEXT,
    "batas_biaya_sen" INTEGER,
    "diubah_oleh_id" TEXT,
    "diubah_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pengaturan_ai_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "pengaturan_ai" ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS "pengaturan_ai_fitur_key" ON "pengaturan_ai"("fitur");

CREATE TABLE IF NOT EXISTS "prompt_ai_versi" (
    "id" TEXT NOT NULL,
    "fitur" TEXT NOT NULL,
    "versi" INTEGER NOT NULL,
    "isi" TEXT NOT NULL,
    "keterangan" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT false,
    "aktif_sejak" TIMESTAMP(3),
    "dibuat_oleh_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prompt_ai_versi_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "prompt_ai_versi" ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS "prompt_ai_versi_fitur_versi_key" ON "prompt_ai_versi"("fitur", "versi");

CREATE TABLE IF NOT EXISTS "ringkasan_ai" (
    "id" TEXT NOT NULL,
    "test_session_id" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "prompt_versi_id" TEXT,
    "penyedia" TEXT,
    "model" TEXT,
    "disusun_pada" TIMESTAMP(3),
    "disusun_oleh_id" TEXT,
    "diubah_oleh_id" TEXT,
    "disetujui_pada" TIMESTAMP(3),
    "disetujui_oleh_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ringkasan_ai_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "ringkasan_ai" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS "ringkasan_ai_test_session_id_idx" ON "ringkasan_ai"("test_session_id");

CREATE TABLE IF NOT EXISTS "pemakaian_ai" (
    "id" TEXT NOT NULL,
    "fitur" TEXT NOT NULL,
    "bulan" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,
    "biaya_sen" INTEGER NOT NULL DEFAULT 0,
    "penyedia" TEXT,
    "model" TEXT,
    "ringkasan_ai_id" TEXT,
    "oleh_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pemakaian_ai_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "pemakaian_ai" ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS "pemakaian_ai_fitur_bulan_idx" ON "pemakaian_ai"("fitur", "bulan");

ALTER TABLE "result_links" ADD COLUMN IF NOT EXISTS "ringkasan_ai_id" TEXT;

DO $$ BEGIN
  ALTER TABLE "ringkasan_ai" ADD CONSTRAINT "ringkasan_ai_test_session_id_fkey"
    FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "ringkasan_ai" ADD CONSTRAINT "ringkasan_ai_prompt_versi_id_fkey"
    FOREIGN KEY ("prompt_versi_id") REFERENCES "prompt_ai_versi"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "result_links" ADD CONSTRAINT "result_links_ringkasan_ai_id_fkey"
    FOREIGN KEY ("ringkasan_ai_id") REFERENCES "ringkasan_ai"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
