-- Antrean WhatsApp per akun — BACA SAJA, hanya JUMLAH, tanpa data kandidat.
-- Jalankan di Supabase produksi → SQL Editor. Tidak mengubah apa pun.
-- Tiap butir masuk SATU kolom, dengan urutan: sudah dibuka → kedaluwarsa → kandidat keluar →
-- masih perlu dibuka. Aturannya sama dengan layar: berumur lebih dari 7 hari = kedaluwarsa.
WITH butir AS (
  SELECT
    k.oleh_id,
    k.jenis,
    k.pada,
    a.status AS status_lamaran,
    EXISTS (
      SELECT 1 FROM kiriman_kandidat d
      WHERE d.application_id = k.application_id
        AND d.jenis = k.jenis
        AND d.saluran = 'WHATSAPP'
        AND d.status = 'DIBUKA_WA'
        AND d.pada >= k.pada
    ) AS sudah_dibuka
  FROM kiriman_kandidat k
  JOIN applications a ON a.id = k.application_id
  WHERE k.saluran = 'WHATSAPP'
    AND k.status = 'DISIAPKAN_WA'
)
SELECT
  COALESCE(u.name, '(tanpa akun)') AS akun,
  COUNT(*) AS total,
  COUNT(*) FILTER (WHERE b.sudah_dibuka) AS sudah_dibuka,
  COUNT(*) FILTER (WHERE NOT b.sudah_dibuka AND b.pada < NOW() - INTERVAL '7 days') AS kedaluwarsa,
  COUNT(*) FILTER (
    WHERE NOT b.sudah_dibuka
      AND b.pada >= NOW() - INTERVAL '7 days'
      AND b.status_lamaran IN ('IGNORED', 'MENGUNDURKAN_DIRI')
      AND b.jenis <> 'PENOLAKAN'
  ) AS kandidat_keluar,
  COUNT(*) FILTER (
    WHERE NOT b.sudah_dibuka
      AND b.pada >= NOW() - INTERVAL '7 days'
      AND (b.status_lamaran NOT IN ('IGNORED', 'MENGUNDURKAN_DIRI') OR b.jenis = 'PENOLAKAN')
  ) AS masih_perlu_dibuka
FROM butir b
LEFT JOIN hrd_users u ON u.id = b.oleh_id
GROUP BY u.name
ORDER BY total DESC;
