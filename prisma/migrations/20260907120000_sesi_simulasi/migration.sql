-- Sesi LATIHAN milik HRD, bukan kandidat sungguhan.
--
-- Ditambahkan untuk halaman "Simulasi psikotes": HRD menjalankan tesnya sendiri
-- lewat sesi yang benar-benar dibuat, supaya yang dirasakannya persis sama
-- dengan yang dialami kandidat. Halaman tiruan pasti menyimpang dari yang asli
-- suatu hari, dan yang menemukan selisihnya HRD yang terlanjur menerangkan
-- tesnya keliru.
--
-- Additive: satu kolom dengan nilai bawaan, tidak ada baris lama yang berubah
-- artinya.
ALTER TABLE "test_sessions"
  ADD COLUMN "simulasi" BOOLEAN NOT NULL DEFAULT false;

-- Dipakai menyaring simulasi dari daftar kandidat dan dari angka jumlah
-- pelamar. Tanpa indeks pun benar, tapi saringan ini ikut di hampir setiap
-- kueri sesi.
CREATE INDEX "test_sessions_simulasi_idx" ON "test_sessions"("simulasi");
