-- Tanda "cek nama" (26 Oktober 2026) — HANYA menambah.
--
-- Satu kolom nullable: kapan HRD terakhir menyimpan "Ubah data" lamaran ini.
-- Kosong pada baris lama (tandanya dihitung saat tampil, data lama tidak
-- diubah). Kode lama tidak membacanya, jadi aman dipasang lebih dulu.
--
-- Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

ALTER TABLE "applications" ADD COLUMN "nama_dicek_pada" TIMESTAMP(3);
