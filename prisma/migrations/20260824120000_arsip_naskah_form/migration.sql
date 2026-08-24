-- Arsip naskah & form screening (24 Agustus 2026)
--
-- "Hapus" punya dua arti yang tidak bisa disatukan:
--
--   * Naskah/form yang BELUM pernah dipakai kandidat -> barisnya benar-benar
--     dihapus. Tidak ada yang hilang selain salah ketik.
--   * Yang SUDAH pernah disetujui atau dijawab -> barisnya harus tinggal.
--     Persetujuan orang merujuknya, dan jawaban yang masuk merujuk
--     pertanyaannya; menghapusnya membuat hasil yang sudah dikirim kandidat
--     tidak bisa dibaca lagi. Yang bisa dilakukan cuma menyingkirkannya dari
--     layar, dan itulah kolom ini.
--
-- Kolomnya nullable tanpa nilai bawaan: seluruh baris yang sudah ada memang
-- belum diarsipkan, jadi NULL sudah jawaban yang benar untuk semuanya.

ALTER TABLE "agreement_docs" ADD COLUMN "arsip_pada" TIMESTAMP(3);
ALTER TABLE "screening_forms" ADD COLUMN "arsip_pada" TIMESTAMP(3);

CREATE INDEX "agreement_docs_arsip_pada_idx" ON "agreement_docs"("arsip_pada");
CREATE INDEX "screening_forms_arsip_pada_idx" ON "screening_forms"("arsip_pada");
