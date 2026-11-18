import type { ReactNode } from 'react';

/**
 * Lipatan kartu hasil — `<details>` di layar HRD, bagian yang SELALU TERBUKA di
 * /u (T100, keputusan pemilik 16 November 2026: hasil di /u tanpa buka-tutup).
 * Isi dan urutannya sama persis di kedua bentuk; yang berubah cuma bisa-tidaknya
 * dilipat. Tanpa `'use client'`: dipakai server component halaman hasil & /u.
 *
 * `kelasRingkas` dipakai apa adanya untuk `<summary>`; di bentuk tetap, kelas
 * yang hanya berarti untuk tombol (kursor tangan, warna saat disentuh) dibuang.
 */
export function Lipat({
  tetap,
  terbuka,
  className,
  kelasRingkas,
  ringkas,
  children,
}: {
  /** /u: tanpa buka-tutup. */
  tetap: boolean;
  terbuka?: boolean;
  className?: string;
  kelasRingkas: string;
  ringkas: ReactNode;
  children: ReactNode;
}) {
  if (tetap) {
    const kelas = kelasRingkas
      .split(/\s+/)
      .filter((k) => k !== 'cursor-pointer' && !k.startsWith('hover:'))
      .join(' ');
    return (
      <div className={className}>
        <div className={kelas}>{ringkas}</div>
        {children}
      </div>
    );
  }
  return (
    <details className={className} open={terbuka || undefined}>
      <summary className={kelasRingkas}>{ringkas}</summary>
      {children}
    </details>
  );
}
