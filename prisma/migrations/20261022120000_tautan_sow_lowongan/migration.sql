-- Tautan SoW (Google Docs) disimpan di lowongan (keputusan HRD 20 Oktober
-- 2026, menggantikan "tautan SoW diketik di template WA"). Hanya menambah satu
-- kolom yang boleh kosong — tidak ada yang dihapus, dan template yang sudah
-- memuat tautan ketikan TIDAK diubah (pemindahannya oleh HRD, lihat
-- `npm run laporan:sow-template`).
ALTER TABLE "positions" ADD COLUMN "sow_url" TEXT;
