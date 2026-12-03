-- Pengaturan → Jam kerja, Batas waktu, Batas "diam" (3 Desember 2026, keputusan pemilik) — HANYA menambah.
--
-- Satu baris = satu KUNCI (UNIQUE), nilainya JSONB:
--   JAM_KERJA    { hari, mulai, selesai, istirahat }
--   BATAS_WAKTU  { linkTes, linkAplikasi, formulir, tautanUser, lembarSesudahKeluar }
--   BATAS_DIAM   { inbox, prescreeningWa, psikotesBelumMulai, hasilMenungguKeputusan, progress }
-- Pemeriksa & nilai bawaan: src/lib/pengaturan-aturan.ts. TANPA isi awal — tidak ada
-- baris = nilai bawaan kode (sama dengan angka yang dipakai sebelum migrasi ini).
-- Riwayat (siapa, kapan, sebelum → sesudah): catatan_pengaturan jenis PENGATURAN.
--
-- Kode lama tidak membacanya, jadi aman dipasang sebelum kodenya. Idempoten.
-- RLS menyala tanpa policy (lihat "Data API Supabase ditutup"). Sesudahnya: `npm run cek:rls`.

CREATE TABLE IF NOT EXISTS "pengaturan" (
    "id" TEXT NOT NULL,
    "kunci" TEXT NOT NULL,
    "nilai" JSONB NOT NULL,
    "diubah_oleh_id" TEXT,
    "diubah_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengaturan_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "pengaturan" ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS "pengaturan_kunci_key" ON "pengaturan"("kunci");
