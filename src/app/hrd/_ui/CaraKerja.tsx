'use client';

import { useState } from 'react';
import Modal from './Modal';
import { Tombol } from './Tombol';

/**
 * Tombol "Cara kerja" di sebelah judul halaman, membuka keterangannya sebagai
 * pop-up (21 Oktober 2026, permintaan HRD — menggantikan `Rincian` yang
 * dibuka-tutup di atas isi halaman).
 *
 * Bentuk lipatnya tetap memakan satu baris penuh walau tertutup, dan yang
 * tergeser setiap hari justru daftar yang dibuka orang di halaman itu.
 * Tombol di baris judul tidak menggeser apa pun.
 *
 * Isinya dirakit server component lalu diserahkan sebagai `children`; yang
 * pindah ke browser cuma penyimpan buka-tutupnya. Sama seperti `Rincian`,
 * JANGAN dipakai untuk peringatan yang menuntut tindakan.
 */
export default function CaraKerja({
  judul = 'Cara kerja halaman ini',
  children,
  sebarisTombol = false,
}: {
  judul?: string;
  children: React.ReactNode;
  /**
   * Berjajar dengan tombol `sedang` di kepala halaman (Progress rekrutmen,
   * sebelah "Tarik email") — tingginya disamakan dengan tombol itu.
   */
  sebarisTombol?: boolean;
}) {
  const [buka, setBuka] = useState(false);
  return (
    <>
      {/* Di baris judul, `py-[5px]` menjaga tombolnya (30px) tidak lebih tinggi
          dari baris judul (32px) — kalau lebih, judul halaman yang memakainya
          turun beberapa piksel dibanding halaman lain. */}
      <Tombol
        onClick={() => setBuka(true)}
        aria-haspopup="dialog"
        ukuran={sebarisTombol ? 'sedang' : 'kecil'}
        className={sebarisTombol ? '' : '!py-[5px]'}
      >
        <span
          aria-hidden
          className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-current text-label font-bold leading-none"
        >
          i
        </span>
        Cara kerja
      </Tombol>
      {buka && (
        <Modal judul={judul} tutup={() => setBuka(false)}>
          <div className="space-y-2 text-isi leading-relaxed text-zinc-600">{children}</div>
        </Modal>
      )}
    </>
  );
}
