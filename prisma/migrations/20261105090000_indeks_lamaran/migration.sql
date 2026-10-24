-- Optimasi Paket 1 (24 Oktober 2026) — HANYA menambah indeks, tanpa mengubah data.
--
-- applications(test_session_id): dibaca saat sesi dihapus/dibatalkan dan oleh
--   kueri SUDAH_MASUK_CORONG (cabang "pernah dibuatkan link tes"); Postgres tidak
--   membuat indeks untuk kolom foreign key dengan sendirinya.
-- applications(status, position_id, received_at): kueri KOTAK_MASUK Progress
--   rekrutmen menyaring satu status + posisi lalu mengurutkan menurut tanggal masuk.
--
-- Tidak ada tabel baru, jadi tidak ada RLS yang perlu dinyalakan.

CREATE INDEX "applications_test_session_id_idx" ON "applications"("test_session_id");

CREATE INDEX "applications_status_position_id_received_at_idx" ON "applications"("status", "position_id", "received_at");
