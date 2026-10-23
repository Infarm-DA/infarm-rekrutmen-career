-- Riwayat tahap rekrutmen (2 November 2026 — nama folder berurut sesudah
-- 20261101090000; dikerjakan 23 Oktober 2026, M2a).
--
-- Catatan WAKTU setiap kejadian yang mengubah tab atau keadaan baris satu
-- lamaran. Tab TIDAK dibaca dari sini — tab tetap dihitung `tahapLamaran()`;
-- tabel ini hanya menjawab "kapan" untuk evaluasi lama tiap tahap.
--
-- HANYA MENAMBAH: satu tabel baru. Kode yang sedang berjalan tidak membacanya,
-- jadi aman dipasang SEBELUM kodenya ter-deploy. Sebaliknya TIDAK: kode M2a
-- menulis tabel ini di transaksi yang sama dengan aksinya, dan aksi itu gagal
-- selama tabelnya belum ada. Idempoten. Sesudahnya: `npm run cek:rls`.

CREATE TABLE IF NOT EXISTS "riwayat_tahap" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "tahap_asal" TEXT,
    "tahap_tujuan" TEXT,
    "keadaan" TEXT NOT NULL,
    "terjadi_pada" TIMESTAMPTZ(3) NOT NULL,
    "jadwal_pada" TIMESTAMPTZ(3),
    "dicatat_pada" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "oleh_id" TEXT,
    "sumber" TEXT NOT NULL,
    "test_session_id" TEXT,
    "kunci" TEXT,

    CONSTRAINT "riwayat_tahap_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "riwayat_tahap_sumber_check" CHECK ("sumber" IN ('aksi', 'perkiraan'))
);
ALTER TABLE "riwayat_tahap" ENABLE ROW LEVEL SECURITY;

-- Isi awal (`npm run riwayat:isi-awal`) diulang tanpa menggandakan.
CREATE UNIQUE INDEX IF NOT EXISTS "riwayat_tahap_kunci_key" ON "riwayat_tahap"("kunci");
-- Perjalanan satu lamaran, urut waktu; juga dasar `tahap_asal` baris berikutnya.
CREATE INDEX IF NOT EXISTS "riwayat_tahap_application_id_terjadi_pada_idx" ON "riwayat_tahap"("application_id", "terjadi_pada");
-- Kueri per periode (evaluasi), dan per tahap dalam periode.
CREATE INDEX IF NOT EXISTS "riwayat_tahap_terjadi_pada_idx" ON "riwayat_tahap"("terjadi_pada");
CREATE INDEX IF NOT EXISTS "riwayat_tahap_tahap_asal_terjadi_pada_idx" ON "riwayat_tahap"("tahap_asal", "terjadi_pada");

-- Ikut terhapus bersama lamarannya (skrip reset staging) — riwayat tanpa
-- lamaran tidak berarti apa-apa. Aplikasi sendiri tidak pernah menghapus
-- atau mengubah baris riwayat.
DO $$ BEGIN
  ALTER TABLE "riwayat_tahap" ADD CONSTRAINT "riwayat_tahap_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "riwayat_tahap" ADD CONSTRAINT "riwayat_tahap_oleh_id_fkey" FOREIGN KEY ("oleh_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
