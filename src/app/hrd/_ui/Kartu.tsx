/**
 * Kartu putih (mockup Oktober 2026): sudut 12px, garis zinc-100, bayangan tipis.
 *
 * `Panel` di Panel.tsx memakai bentuk yang sama; keduanya dipertahankan karena
 * `Panel` sudah dipakai belasan halaman dengan `PanelHead` di dalamnya.
 */
export const KELAS_KARTU = 'rounded-xl border border-zinc-100 bg-white shadow-kartu';

export function Kartu({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`${KELAS_KARTU} ${className}`}>{children}</div>;
}
