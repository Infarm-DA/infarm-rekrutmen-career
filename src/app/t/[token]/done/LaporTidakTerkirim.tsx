'use client';

import { useEffect } from 'react';
import { laporSampaiDiterima } from '../lapor-ulang';

/**
 * J2 (audit 18 November 2026): laporan "N jawaban tidak terkirim" untuk HRD
 * dikirim dari halaman selesai dan DIULANG (2/5/10/30 dtk, lalu tiap 30 dtk)
 * selama halaman ini terbuka, berhenti begitu server menerimanya. Dulu sekali
 * kirim dari runner — kalau koneksi masih putus, HRD tidak pernah tahu.
 * Tidak menggambar apa pun; kalimat untuk kandidat ditulis halaman selesai.
 */
export function LaporTidakTerkirim({ token, attemptId, jumlah }: { token: string; attemptId: string; jumlah: number }) {
  useEffect(() => {
    const l = laporSampaiDiterima(`/api/candidate/${token}/attempt/${attemptId}/tidak-terkirim`, { jumlah });
    return l.berhenti;
  }, [attemptId, jumlah, token]);
  return null;
}
