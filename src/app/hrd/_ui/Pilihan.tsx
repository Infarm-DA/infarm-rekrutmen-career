import { forwardRef } from 'react';
import { IconPanahBawah } from './Icons';

/**
 * Kotak pilihan seragam (26 Oktober 2026, acuan `docs/referensi/dropdown-tahun.png`):
 * sudut membulat, ikon opsional di kiri, teks tebal, chevron garis tipis dengan
 * jarak lega dari tepi kanan.
 *
 * **Tetap `<select>` asli** — keyboard, pemilih bawaan ponsel, pembaca layar,
 * dan formulir tanpa JavaScript bekerja seperti biasa. Yang diganti hanya
 * gambarnya: `appearance-none` membuang panah bawaan peramban (yang menempel di
 * tepi kanan dan berbeda di tiap peramban), lalu chevron SVG digambar di atasnya.
 *
 * Pengganti langsung untuk `<select>`: `className` boleh berisi kelas kotak
 * (`KELAS_ISIAN`, warna bingkai) DAN kelas tata letak (`mt-1`, `w-full`,
 * `min-w-[14rem]`, `flex-1`, `sm:max-w-xs`). Yang kedua dipindah ke
 * pembungkusnya oleh `pisahKelas()` — tanpa itu, `flex-1` pada select di
 * dalam pembungkus tidak berarti apa pun, dan `mt-1` menggeser chevron.
 *
 * Tanpa `'use client'` dan tanpa hook: dipakai juga di halaman kandidat.
 */

/** Kelas yang mengatur LETAK kotak di halaman, bukan rupanya. */
const POLA_WADAH = /^(?:[a-z]+:)?(?:-?m[trblxy]?-|w-|min-w-|max-w-|flex-|basis-|grow|shrink|self-|col-span-|order-)/;

/**
 * Lebar ditanggung PEMBUNGKUS (w-full, min-w, flex-1, …), dan select selalu
 * mengisi pembungkusnya. Pembungkus tanpa kelas lebar selebar isinya.
 */
export function pisahKelas(kelas: string | undefined): { wadah: string; kotak: string } {
  const wadah: string[] = [];
  const kotak: string[] = [];
  for (const k of (kelas ?? '').split(/\s+/).filter(Boolean)) (POLA_WADAH.test(k) ? wadah : kotak).push(k);
  return { wadah: wadah.join(' '), kotak: kotak.join(' ') };
}

type Props = React.SelectHTMLAttributes<HTMLSelectElement> & {
  /** Ikon kecil di kiri (opsional), mis. `<IconJam className="h-4 w-4" />`. */
  ikon?: React.ReactNode;
};

export const Pilihan = forwardRef<HTMLSelectElement, Props>(function Pilihan(
  { className, ikon, children, ...sisa },
  ref,
) {
  const { wadah, kotak } = pisahKelas(className);
  return (
    <span className={`relative inline-block align-middle ${wadah}`}>
      {ikon && (
        <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 text-tinta-redup" aria-hidden>
          {ikon}
        </span>
      )}
      <select
        ref={ref}
        {...sisa}
        className={`peer w-full cursor-pointer appearance-none font-semibold ${kotak} pr-10 ${ikon ? 'pl-9' : ''} disabled:cursor-not-allowed disabled:text-zinc-400`}
      >
        {children}
      </select>
      <IconPanahBawah className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 peer-disabled:text-zinc-300" />
    </span>
  );
});
