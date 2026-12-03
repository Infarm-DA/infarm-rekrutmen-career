-- Pengaturan → Alasan (3 Desember 2026, keputusan pemilik) — HANYA menambah.
--
-- alasan_pilihan: satu baris per (jenis, kode). jenis TIDAK_LOLOS | MUNDUR | TOLAK_TAWARAN.
-- TANPA isi awal: daftar bawaan tetap di kode (alasan-tidak-lolos.ts, alasan-mundur.json,
-- label OfferDeclineReason); baris = label diubah / alasan baru / dinonaktifkan. Kode
-- TIDAK pernah dihapus atau diganti — lamaran lama merujuknya.
--
-- applications.alasan_tidak_lolos_kode: kode Tidak lolos yang BUKAN nilai enum lama
-- (alasan baru dari admin). Kolom enum `alasan_tidak_lolos` tetap diisi untuk kode
-- bawaan, jadi kode lama tetap terbaca. Dibaca: alasan_tidak_lolos_kode ?? alasan_tidak_lolos.
--
-- Kode lama tidak membaca keduanya, jadi aman dipasang sebelum kodenya. Idempoten.
-- RLS menyala tanpa policy. Sesudahnya: `npm run cek:rls`.

CREATE TABLE IF NOT EXISTS "alasan_pilihan" (
    "id" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "label_pendek" TEXT,
    "catatan_wajib" BOOLEAN NOT NULL DEFAULT false,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "urut" INTEGER NOT NULL DEFAULT 0,
    "diubah_oleh_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alasan_pilihan_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "alasan_pilihan" ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS "alasan_pilihan_jenis_kode_key" ON "alasan_pilihan"("jenis", "kode");

ALTER TABLE "applications" ADD COLUMN IF NOT EXISTS "alasan_tidak_lolos_kode" TEXT;
