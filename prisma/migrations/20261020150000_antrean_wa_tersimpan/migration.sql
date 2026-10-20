-- Antrean WhatsApp yang bisa dilanjutkan setelah halaman dimuat ulang
-- (20 Oktober 2026). Hanya menambah satu nilai enum, di ekor.
--
-- Baris `kiriman_kandidat` berstatus DISIAPKAN_WA dicatat saat tautannya
-- terbit untuk antrean WhatsApp. Tautannya sendiri TIDAK disimpan — isinya
-- tetap berpenanda {{link}}, dan tautannya disusun ulang dari token saat HRD
-- menekan tombolnya.
ALTER TYPE "StatusKiriman" ADD VALUE 'DISIAPKAN_WA';
