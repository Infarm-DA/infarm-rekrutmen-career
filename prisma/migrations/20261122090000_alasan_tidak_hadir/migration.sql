-- Alasan Tidak lolos "Tidak hadir interview" (10 Desember 2026, disetujui HRD).
-- Hanya menambah satu nilai enum di ekor; aman dipasang sebelum kodenya ter-deploy.
ALTER TYPE "AlasanTidakLolos" ADD VALUE IF NOT EXISTS 'TIDAK_HADIR_INTERVIEW';
