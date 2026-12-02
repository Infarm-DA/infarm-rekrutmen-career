'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { IconAkun, IconKeluar, IconPanahBawah, IconPengaturan, IconPengguna } from './Icons';
import { KELAS_PANEL_MENU, PemisahMenu, kelasButirMenu } from './MenuBaris';

/**
 * Tombol nama pengguna di ujung kanan bilah atas, beserta menu tariknya.
 *
 * "Pengguna", "Akun saya", dan "Keluar" pindah ke sini dari deretan pil menu
 * (20 Oktober 2026): ketiganya urusan akun, bukan pekerjaan rekrutmen, dan
 * bilah atas yang dikunci satu baris tidak sanggup memuat sembilan pil plus
 * tombol keluar tanpa menyembunyikan menu yang dipakai setiap hari.
 *
 * Daftar butirnya disusun di layout (server) lewat `adalahAdmin` — butir
 * Pengguna untuk HRD biasa tidak pernah terkirim ke browser. Menyembunyikannya
 * bukan pengamanan; `requireAdmin()` di halaman tujuannya yang menolak.
 *
 * Tertutup oleh Esc, klik di luar, dan perpindahan halaman. Yang terakhir
 * penting: menu yang tertinggal terbuka di halaman tujuan menutupi kepala
 * halamannya.
 */
export function MenuPengguna({
  nama,
  peran,
  email,
  adalahAdmin,
}: {
  nama: string;
  peran: string;
  email?: string;
  adalahAdmin: boolean;
}) {
  const pathname = usePathname();
  const [buka, setBuka] = useState(false);
  const wadahRef = useRef<HTMLDivElement>(null);

  // Tombolnya ikut menyala di halaman yang menunya ada di dalamnya; tanpa itu
  // tidak ada satu pun yang terlihat aktif di /hrd/pengguna dan /hrd/akun.
  const aktif = ['/hrd/pengguna', '/hrd/akun'].some(
    (m) => pathname === m || pathname.startsWith(`${m}/`),
  );

  useEffect(() => setBuka(false), [pathname]);

  useEffect(() => {
    if (!buka) return;
    const diLuar = (e: MouseEvent) => {
      if (!wadahRef.current?.contains(e.target as Node)) setBuka(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBuka(false);
    };
    document.addEventListener('mousedown', diLuar);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', diLuar);
      document.removeEventListener('keydown', esc);
    };
  }, [buka]);

  return (
    <div ref={wadahRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={buka}
        title={email}
        onClick={() => setBuka((b) => !b)}
        aria-label={`${nama} · ${peran}`}
        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-isi font-medium transition sm:max-w-none sm:gap-1.5 sm:px-2.5 ${
          aktif || buka ? 'bg-white text-brand-800' : 'text-white hover:bg-brand-700'
        }`}
      >
        {/* Di HP hanya INISIAL (A3, 20 November 2026): nama yang terpotong dulu
            masih memakan ±176 px, dan bersama logo + lencana membuat menu di
            sebelahnya tidak kebagian lebar sama sekali. Nama utuh ada di
            aria-label dan di menu yang terbuka. */}
        <span className="sm:hidden" aria-hidden>
          {inisial(nama)}
        </span>
        <span className="hidden truncate sm:inline">
          {nama} · {peran}
        </span>
        <IconPanahBawah className={`h-4 w-4 shrink-0 transition ${buka ? 'rotate-180' : ''}`} />
      </button>

      {buka && (
        <div role="menu" className={`absolute right-0 top-full z-30 mt-1.5 w-56 ${KELAS_PANEL_MENU}`}>
          {email && (
            <p className="m-0 truncate px-2.5 pb-1.5 pt-1 text-meta text-tinta-redup">{email}</p>
          )}
          {adalahAdmin && (
            <Link href="/hrd/pengguna" role="menuitem" className={`${kelasButirMenu()} flex items-center gap-2`}>
              <IconPengguna className="h-4 w-4 text-tinta-redup" />
              Pengguna
            </Link>
          )}
          {/* Pengaturan (3 Desember 2026): semua HRD melihat, hanya admin mengubah. */}
          <Link href="/hrd/pengaturan" role="menuitem" className={`${kelasButirMenu()} flex items-center gap-2`}>
            <IconPengaturan className="h-4 w-4 text-tinta-redup" />
            Pengaturan
          </Link>
          <Link href="/hrd/akun" role="menuitem" className={`${kelasButirMenu()} flex items-center gap-2`}>
            <IconAkun className="h-4 w-4 text-tinta-redup" />
            Akun saya
          </Link>
          <PemisahMenu />
          <Link
            href="/keluar"
            role="menuitem"
            className={`${kelasButirMenu()} flex items-center gap-2`}
          >
            <IconKeluar className="h-4 w-4 text-tinta-redup" />
            Keluar
          </Link>
        </div>
      )}
    </div>
  );
}

/** Dua huruf pertama dari dua kata pertama ("Contoh Admin Uji" → "CA"); alamat email → huruf pertamanya. */
function inisial(nama: string): string {
  const kata = nama.split('@')[0].split(/[\s._-]+/).filter(Boolean);
  return (kata.slice(0, 2).map((k) => k[0]).join('') || '?').toUpperCase();
}
