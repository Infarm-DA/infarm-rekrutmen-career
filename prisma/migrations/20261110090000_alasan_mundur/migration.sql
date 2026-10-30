-- Alasan Mengundurkan diri sebagai kode (30 Oktober 2026, keputusan HRD 9h) — HANYA menambah.
--
-- Satu kolom TEKS nullable di `applications`, bukan enum: daftarnya masih
-- sementara dan disunting lewat berkas `prisma/data/alasan-mundur.json`, jadi
-- mengganti daftar tidak boleh menuntut migrasi. Baris lama tetap NULL; teks
-- bebas lama tetap di `keluar_alasan` dan ditampilkan apa adanya. Kode lama
-- yang belum ter-deploy tidak membaca kolom ini, jadi migrasi aman dipasang
-- lebih dulu.
--
-- Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

ALTER TABLE "applications" ADD COLUMN "alasan_mundur" TEXT;
