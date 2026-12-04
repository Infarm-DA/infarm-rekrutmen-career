'use client';

import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { catatMuatan, muatanBasi } from '@/lib/muatan-halaman';

/**
 * Halaman kandidat yang dibuka KEMBALI selalu memakai keadaan terbaru dari server
 * (4 Desember 2026, uji Preview pemilik nomor 19).
 *
 * Kejadiannya: kandidat di bagian 3 CFIT menekan Back peramban, lalu masuk lagi ke
 * tesnya. Layar menampilkan instruksi bagian 2, dan "Mulai bagian 2" dijawab server
 * "Waktu bagian 2 sudah habis." — kandidat tidak bisa masuk soal sampai memuat ulang.
 *
 * Sebabnya: runner menyalin keadaan server ke `useState` SEKALI saat dipasang, dan
 * router Next memakai ulang muatan halaman yang tersimpan di peramban — selalu untuk
 * Back/Forward, dan sampai 30 detik untuk tautan biasa (`staleTimes.dynamic`). Muatan
 * itu dibuat saat halaman PERTAMA dibuka, jadi runner dipasang ulang dengan bagian &
 * jawaban yang sudah lewat. bfcache peramban (halaman utuh dipulihkan) sama akibatnya.
 *
 * Perbaikannya: setiap render server memberi id muatan baru. Id yang sudah pernah
 * dipasang lebih dari sedetik lalu = muatan dari cache → isinya TIDAK digambar (jadi
 * runner basi tidak sempat menjalankan efek apa pun: aba-aba, kirim otomatis, mulai
 * bagian), dan `router.refresh()` mengambil muatan baru. Id baru = `key` baru, jadi
 * runner dipasang ulang dengan keadaan server — sama dengan memuat ulang halaman,
 * tanpa kandidat menekan apa pun. Cara jawaban disimpan dan waktu dihitung tidak
 * disentuh.
 */
export default function SegarkanSaatKembali({ muatan, children }: { muatan: string; children: ReactNode }) {
  const router = useRouter();
  // Dibaca saat render, bukan di efek: kalau di efek, runner basi sempat dipasang
  // dan efeknya (jam, aba-aba Kraepelin) sempat berjalan sekali.
  const [basiUntuk, setBasiUntuk] = useState<string | null>(() =>
    muatanBasi(muatan, Date.now()) ? muatan : null,
  );
  // Muatan baru dari server (prop berubah) otomatis tidak sama dengan yang basi.
  const basi = basiUntuk === muatan;
  const [lama, setLama] = useState(false);

  useEffect(() => {
    if (basi) router.refresh();
  }, [basi, router]);

  // Muatan yang datang lewat router.refresh() (komponen yang sama, prop berubah) ikut dicatat.
  useEffect(() => {
    catatMuatan(muatan, Date.now());
  }, [muatan]);

  // bfcache: halaman utuh dipulihkan beserta keadaan runner yang lama.
  useEffect(() => {
    const tampil = (e: PageTransitionEvent) => {
      if (e.persisted) setBasiUntuk(muatan);
    };
    window.addEventListener('pageshow', tampil);
    return () => window.removeEventListener('pageshow', tampil);
  }, [muatan]);

  useEffect(() => {
    if (!basi) {
      setLama(false);
      return;
    }
    const id = setTimeout(() => setLama(true), 8000);
    return () => clearTimeout(id);
  }, [basi]);

  if (basi) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-dasar text-tinta-redup" role="status">
        Memuat keadaan terbaru…
        {lama && (
          <div className="mt-4">
            <p className="mb-3">Belum termuat. Periksa koneksi Anda.</p>
            <button type="button" className={kelasTombol('utama', 'sedang')} onClick={() => window.location.reload()}>
              Muat ulang halaman
            </button>
          </div>
        )}
      </div>
    );
  }
  return <Fragment key={muatan}>{children}</Fragment>;
}
