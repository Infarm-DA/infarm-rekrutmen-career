'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { tahunPengingat } from '@/lib/hari-libur';
import { IconKalender } from './Icons';

const KUNCI = 'pengingat-libur-ditutup';

/** Hari ini menurut WIB (jam perangkat + 7 jam), `YYYY-MM-DD`. */
function hariIniWib(): string {
  return new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Pengingat Desember (fitur #8, 3 Desember 2026, mockup `Pengingat`): 1 Des–31 Jan,
 * selama tahun depan (Des) / tahun berjalan (Jan) belum punya satu pun hari libur.
 * Admin: tombol "Isi hari libur {tahun}"; HRD biasa: kalimat saja. "Tutup hari ini"
 * menyembunyikannya sampai besok (per peramban).
 *
 * Diputuskan di PERAMBAN sesudah terpasang (bukan di server): tanggalnya jam
 * hari ini WIB, dan hasil server ≠ hasil peramban membuat React mengeluh.
 */
export function PengingatLibur({ tahunAda, admin }: { tahunAda: string[]; admin: boolean }) {
  const [tahun, setTahun] = useState<string | null>(null);
  useEffect(() => {
    const hari = hariIniWib();
    let ditutup: string | null = null;
    try {
      ditutup = window.localStorage.getItem(KUNCI);
    } catch {
      /* penyimpanan ditolak — tampil saja */
    }
    if (ditutup === hari) return;
    setTahun(tahunPengingat(hari, new Set(tahunAda)));
  }, [tahunAda]);

  if (!tahun) return null;
  const tutup = () => {
    try {
      window.localStorage.setItem(KUNCI, hariIniWib());
    } catch {
      /* tetap disembunyikan untuk halaman ini */
    }
    setTahun(null);
  };
  return (
    <div role="status" className="mt-4 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-dasar text-amber-800">
      <IconKalender className="h-[18px] w-[18px] flex-none" />
      <span className="flex-1">
        {admin
          ? `Daftar hari libur ${tahun} belum diisi. Hari kerja di tahun itu dihitung tanpa libur.`
          : `Daftar hari libur ${tahun} belum diisi. Minta admin mengisinya di Pengaturan → Hari libur.`}
      </span>
      {admin && (
        <Link
          href={`/hrd/pengaturan?tahun=${tahun}&tambah=1`}
          className="rounded-lg bg-jendela-hijau px-3.5 py-2 text-isi font-semibold text-white no-underline transition hover:bg-jendela-hijau-sentuh hover:text-white"
        >
          Isi hari libur {tahun}
        </Link>
      )}
      <button
        type="button"
        onClick={tutup}
        className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-isi text-jendela-teks transition hover:bg-zinc-50"
      >
        Tutup hari ini
      </button>
    </div>
  );
}
