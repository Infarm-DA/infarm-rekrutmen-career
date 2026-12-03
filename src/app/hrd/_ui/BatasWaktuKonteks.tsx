'use client';

import { createContext, useContext } from 'react';
import { BAWAAN, type BatasWaktu } from '@/lib/pengaturan-aturan';

/**
 * Pengaturan → Batas waktu di PERAMBAN (3 Desember 2026). Layout HRD (server)
 * membaca `muatPengaturan()` sekali per halaman lalu memasangnya di sini; setiap
 * jendela kirim memakai `useBatasWaktu()` sebagai angka yang muncul pertama kali —
 * bukan lagi `useState(7)` / `useState(14)` / `useState(30)` yang tersebar.
 * Di luar pemasok (tidak terjadi di /hrd) = nilai bawaan.
 */
const Konteks = createContext<BatasWaktu>(BAWAAN.BATAS_WAKTU);

export function PemasokBatasWaktu({ nilai, children }: { nilai: BatasWaktu; children: React.ReactNode }) {
  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

export function useBatasWaktu(): BatasWaktu {
  return useContext(Konteks);
}
