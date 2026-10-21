-- H7b (21 Oktober 2026), temuan P1: tautan hasil milik user peminta yang SUDAH
-- dinonaktifkan dicabut. Sebelum ini menonaktifkan hanya membalik is_active,
-- dan halaman /u/ tetap membuka hasil psikometri untuk orang yang haknya sudah
-- dicabut HRD. Kode baru mencabutnya sendiri saat menonaktifkan; migrasi ini
-- membereskan yang terlanjur.
--
-- Hanya MENGISI revoked_at yang masih kosong — tidak menyentuh kolom lain, tidak
-- menghapus baris. Aman dipasang sebelum kodenya ter-deploy: kode lama memang
-- sudah menolak tautan yang revoked_at-nya terisi. Idempoten.
UPDATE "result_links"
SET "revoked_at" = now()
WHERE "revoked_at" IS NULL
  AND "position_user_id" IN (
    SELECT "id" FROM "position_users" WHERE "is_active" = false
  );
