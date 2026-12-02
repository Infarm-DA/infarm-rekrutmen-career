'use client';

import { useEffect, useState } from 'react';
import type { BarisLibur } from '@/lib/hari-libur';

/**
 * Daftar hari libur yang BERLAKU, dibaca dari server (`GET /api/hrd/hari-libur`,
 * database menang) saat jendela jadwal dibuka — fitur #8, 3 Desember 2026.
 * Bukan impor `kalender-kerja.json`: daftar yang diubah admin harus terbaca tanpa
 * deploy. `null` = belum termuat; gagal dimuat = daftar kosong (hanya akhir
 * pekan dilewati) — jendela tetap bisa dipakai.
 */
export function useDaftarLibur(): BarisLibur[] | null {
  const [daftar, setDaftar] = useState<BarisLibur[] | null>(null);
  useEffect(() => {
    let batal = false;
    fetch('/api/hrd/hari-libur', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { daftar: [] }))
      .then((j: { daftar?: BarisLibur[] }) => !batal && setDaftar(Array.isArray(j.daftar) ? j.daftar : []))
      .catch(() => !batal && setDaftar([]));
    return () => {
      batal = true;
    };
  }, []);
  return daftar;
}
