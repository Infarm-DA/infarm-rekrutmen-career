'use client';

import { useEffect, useRef, useState } from 'react';
import { adaVersiBaru, bacaJawabanVersi, bolehPeriksa, rapikanVersi } from '@/lib/pembaruan';
import { KELAS_PERINGATAN } from '@/app/hrd/_ui/KotakPeringatan';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';

/**
 * Pemberitahuan "versi baru tersedia" (26 Oktober 2026). Aturannya
 * `src/lib/pembaruan.ts`; pemasangnya `PemberitahuanVersi` (server).
 *
 * Versi halaman diutamakan dari `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`, yang
 * DITANAM ke bundel saat build — itulah versi kode yang benar-benar berjalan
 * di browser ini. Prop `versi` (dibaca server saat halaman digambar) hanya
 * cadangan kalau Vercel tidak mengekspos variabel itu; cadangan ini bisa
 * terlambat satu deployment pada navigasi lunak, dan arah salahnya diam.
 *
 * TIDAK PERNAH memuat ulang sendiri: yang sedang mengetik kehilangan isiannya.
 */

export type JenisHalaman = 'umum' | 'formulir';

const KALIMAT: Record<JenisHalaman, string> = {
  umum: 'Versi baru aplikasi sudah tersedia. Simpan pekerjaan Anda, lalu muat ulang halaman.',
  // Formulir /s: isian yang belum dikirim tidak ikut termuat ulang.
  formulir:
    'Versi baru aplikasi sudah tersedia. Simpan dulu isian Anda — salin jawaban yang panjang, karena isian yang belum dikirim bisa hilang — lalu muat ulang halaman.',
};

/** Detak pengecekan jadwal; jedanya sendiri dijaga `bolehPeriksa()` (5 menit). */
const DETAK_MS = 60_000;

export default function BannerVersi({
  versi,
  jenis = 'umum',
  className = '',
}: {
  versi: string | null;
  jenis?: JenisHalaman;
  className?: string;
}) {
  const versiHalaman = rapikanVersi(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA) ?? rapikanVersi(versi);
  const [baru, setBaru] = useState(false);
  const [ditutup, setDitutup] = useState(false);
  const terakhir = useRef<number | null>(null);
  const berjalan = useRef(false);

  useEffect(() => {
    // Tanpa versi (laptop, staging tanpa variabel Vercel): mati diam-diam.
    if (!versiHalaman) return;
    let selesai = false;

    async function periksa() {
      const sekarang = Date.now();
      if (berjalan.current) return;
      if (!bolehPeriksa(sekarang, terakhir.current, document.visibilityState === 'visible')) return;
      berjalan.current = true;
      // Dicatat SEBELUM meminta: yang gagal dicoba lagi di jadwal berikutnya,
      // bukan diulang terus selama jaringannya putus.
      terakhir.current = sekarang;
      try {
        const r = await fetch(`/api/versi?_=${sekarang}`, { cache: 'no-store' });
        const hasil = r.ok ? bacaJawabanVersi(await r.json()) : ({ ok: false } as const);
        if (selesai || !hasil.ok) return;
        const ada = adaVersiBaru(versiHalaman, hasil);
        setBaru(ada);
        // Ditutup hanya sampai pemeriksaan berikutnya.
        if (ada) setDitutup(false);
      } catch {
        // Gagal jaringan = diam.
      } finally {
        berjalan.current = false;
      }
    }

    const detak = window.setInterval(periksa, DETAK_MS);
    document.addEventListener('visibilitychange', periksa);
    window.addEventListener('focus', periksa);
    return () => {
      selesai = true;
      window.clearInterval(detak);
      document.removeEventListener('visibilitychange', periksa);
      window.removeEventListener('focus', periksa);
    };
  }, [versiHalaman]);

  if (!baru || ditutup) return null;
  return (
    <div
      role="status"
      data-uji="banner-versi"
      className={`${KELAS_PERINGATAN} flex flex-wrap items-center gap-3 px-3.5 py-2.5 text-isi print:hidden ${className}`}
    >
      <p className="min-w-[12rem] flex-1">{KALIMAT[jenis]}</p>
      <div className="flex shrink-0 gap-2">
        <button type="button" className={kelasTombol('utama')} onClick={() => window.location.reload()}>
          Muat ulang
        </button>
        <button type="button" className={kelasTombol('sekunder')} onClick={() => setDitutup(true)}>
          Tutup
        </button>
      </div>
    </div>
  );
}
