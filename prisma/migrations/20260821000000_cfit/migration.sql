-- CFIT: satu nilai baru pada TestType dan satu pada ScoringMethod.
--
-- Tidak ada tabel maupun kolom baru. Menambah jenis tes di aplikasi ini memang
-- tidak mengubah skema: soalnya masuk ke test_items (gambar di payload),
-- pilihannya ke test_item_options, dan tabel IQ-nya ke norm_tables/norm_bands.
--
-- Keduanya ditambahkan di AKHIR daftar, bukan disisipkan. Urutan nilai enum
-- Postgres menentukan hasil ORDER BY, dan menyisipkan di tengah menuntut
-- enum-nya dibuat ulang beserta seluruh kolom yang memakainya.
ALTER TYPE "TestType" ADD VALUE 'CFIT';
ALTER TYPE "ScoringMethod" ADD VALUE 'CFIT_IQ';
