-- Status baru: lamaran yang sudah diputuskan lolos CV, tapi belum dikirimi
-- apa pun.
--
-- Sebelum ada tahap screening WhatsApp, keadaan ini tidak pernah ada: menekan
-- "lolos" langsung membuat link tes, jadi tidak ada jeda yang perlu disimpan.
-- Sekarang jedanya nyata dan bisa berlangsung berhari-hari — HRD memutuskan
-- lolos hari ini, mengirim tautan screening besok — dan tanpa nilai ini orang
-- yang sudah diputuskan lolos tidak bisa dibedakan dari yang belum dibaca
-- siapa pun.
--
-- Nilai LAMA tidak diubah dan tidak ada baris yang dipindahkan: lamaran yang
-- sudah LINKED memang sudah melewati keadaan ini.

ALTER TYPE "ApplicationStatus" ADD VALUE 'LOLOS_CV';
