-- H7b (21 Oktober 2026), temuan S1: butir antrean WhatsApp mencatat sidik link
-- yang berlaku saat disiapkan, supaya butir yang linknya DIGANTI sesudahnya
-- (Sesuaikan tes, Terbitkan link baru) dilewati — bukan dikirimi link baru
-- dengan naskah lama.
--
-- Hanya menambah satu kolom nullable. Kode lama tidak membacanya; baris lama
-- tetap kosong dan diperlakukan seperti sebelumnya. Idempoten.
ALTER TABLE "kiriman_kandidat" ADD COLUMN IF NOT EXISTS "sidik_link" TEXT;
