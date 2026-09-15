-- CV lamaran yang terakhir DIBUKA seorang HRD (15 September 2026, permintaan HRD).
--
-- Menjawab "tadi saya buka CV siapa": halaman Progress rekrutmen menampilkan
-- kotak "Baru saja Anda buka" dan penanda "dibuka 10.32" di baris kandidat.
--
-- Satu baris per PASANGAN lamaran + akun HRD (bukan satu baris per pembukaan):
-- yang ditanyakan cuma kapan terakhir kali, dan tabel yang bertambah tiap klik
-- tumbuh tanpa ada yang membacanya. Per akun, bukan bersama — dua HRD yang
-- membuka CV berbeda tidak saling mengacaukan riwayatnya.
--
-- Additive: satu tabel baru, tidak ada tabel lama yang berubah.
CREATE TABLE "lamaran_dibuka" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "dibuka_pada" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lamaran_dibuka_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "lamaran_dibuka_application_id_user_id_key" ON "lamaran_dibuka"("application_id", "user_id");

-- Dipakai membaca "10 terakhir milik akun ini".
CREATE INDEX "lamaran_dibuka_user_id_dibuka_pada_idx" ON "lamaran_dibuka"("user_id", "dibuka_pada");

-- Ikut terhapus bersama lamarannya atau akunnya: riwayat pembukaan tidak punya
-- arti tanpa keduanya, dan menahannya berarti `reset:kandidat` gagal.
ALTER TABLE "lamaran_dibuka" ADD CONSTRAINT "lamaran_dibuka_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "lamaran_dibuka" ADD CONSTRAINT "lamaran_dibuka_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "hrd_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
