'use client';

import { createContext, useContext } from 'react';
import { BAWAAN_ALASAN, type DaftarAlasan } from '@/lib/alasan-aturan';

/**
 * Daftar alasan (Tidak lolos · Mengundurkan diri · Menolak tawaran) di PERAMBAN
 * (3 Desember 2026). Layout HRD (server) memuat `muatAlasan()` sekali per halaman;
 * dropdown, chip, dan label membaca `useAlasan()` — bukan konstanta kode.
 */
const Konteks = createContext<DaftarAlasan>(BAWAAN_ALASAN);

export function PemasokAlasan({ nilai, children }: { nilai: DaftarAlasan; children: React.ReactNode }) {
  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

export function useAlasan(): DaftarAlasan {
  return useContext(Konteks);
}
