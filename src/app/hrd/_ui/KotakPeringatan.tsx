/**
 * Kotak peringatan amber (mockup Oktober 2026): latar amber-50, garis amber-200,
 * teks amber-900, sudut 12px.
 *
 * Satu-satunya bentuk kotak peringatan. `Peringatan` di Rincian.tsx (yang
 * alasannya bisa dibuka-tutup) memakai kelas yang sama dari sini.
 */
export const KELAS_PERINGATAN = 'rounded-xl border border-amber-200 bg-amber-50 text-amber-900';

export function KotakPeringatan({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`${KELAS_PERINGATAN} flex gap-2.5 px-3.5 py-3 text-isi ${className}`}>
      {children}
    </div>
  );
}
