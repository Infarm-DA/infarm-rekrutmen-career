-- Cadangan di tahap mana pun (21 Oktober 2026). Hanya menambah kolom.
--
-- ON_HOLD sekarang menang atas jejak sesi/tautan; tahap tempat kandidat
-- dicadangkan dan status sebelumnya dicatat supaya "Batalkan cadangan"
-- mengembalikannya persis. Baris ON_HOLD lama (semuanya dari tahap CV, tanpa
-- sesi) tidak berubah tabnya — kolom barunya kosong.
ALTER TABLE "applications" ADD COLUMN "status_sebelum_cadangan" "ApplicationStatus";
ALTER TABLE "applications" ADD COLUMN "tahap_cadangan" TEXT;
ALTER TABLE "applications" ADD COLUMN "cadangan_pada" TIMESTAMP(3);
ALTER TABLE "applications" ADD COLUMN "cadangan_alasan" TEXT;
