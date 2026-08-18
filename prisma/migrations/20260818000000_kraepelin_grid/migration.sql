-- Kraepelin bentuk kotak (tiru lembar/form yang dipakai HRD).
--
-- Hanya menambah satu nilai enum. Tidak ada tabel yang berubah: bentuk kotak
-- tetap memakai test_items + raw_responses seperti test lain, dengan kotak
-- angkanya disimpan di test_items.payload.
ALTER TYPE "ScoringMethod" ADD VALUE IF NOT EXISTS 'KRAEPELIN_GRID_ACCURACY';
