'use client';

import { useEffect, useState } from 'react';
import type { BarisLibur } from '@/lib/hari-libur';
import { nilaiDariDb, type JamKerja } from '@/lib/pengaturan-aturan';

export type KalenderJendela = { daftar: BarisLibur[]; jamKerja: JamKerja };

/** Isi `GET /api/hrd/hari-libur` → daftar + jam kerja (jam kerja diperiksa ulang; rusak → bawaan). */
export function bacaKalenderJendela(j: { daftar?: unknown; jamKerja?: unknown }): KalenderJendela {
  return { daftar: Array.isArray(j.daftar) ? (j.daftar as BarisLibur[]) : [], jamKerja: nilaiDariDb('JAM_KERJA', j.jamKerja) };
}

/**
 * Daftar hari libur yang BERLAKU, dibaca dari server (`GET /api/hrd/hari-libur`,
 * database menang) saat jendela jadwal dibuka — fitur #8, 3 Desember 2026.
 * Bukan impor `kalender-kerja.json`: daftar yang diubah admin harus terbaca tanpa
 * deploy. Jam kerja (Pengaturan → Jam kerja) ikut dibaca dari route yang sama.
 * `null` = belum termuat; gagal dimuat = daftar kosong + jam kerja bawaan (hanya
 * akhir pekan dilewati) — jendela tetap bisa dipakai.
 */
export function useDaftarLibur(): KalenderJendela | null {
  const [daftar, setDaftar] = useState<KalenderJendela | null>(null);
  useEffect(() => {
    let batal = false;
    fetch('/api/hrd/hari-libur', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : {}))
      .then((j: { daftar?: unknown; jamKerja?: unknown }) => !batal && setDaftar(bacaKalenderJendela(j)))
      .catch(() => !batal && setDaftar(bacaKalenderJendela({})));
    return () => {
      batal = true;
    };
  }, []);
  return daftar;
}
