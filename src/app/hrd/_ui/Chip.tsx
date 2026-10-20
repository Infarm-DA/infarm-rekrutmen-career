import Link from 'next/link';

/**
 * Chip saringan (mockup Oktober 2026): pil bergaris; yang aktif bergaris hijau
 * dengan latar hijau muda.
 *
 * `href` diisi → tautan, karena saringan di Progress rekrutmen tinggal di
 * alamat (lihat catatan `ButirTab.href`). Dikosongkan → tombol biasa.
 */
export function ChipSaring({
  aktif,
  href,
  onClick,
  children,
  title,
}: {
  aktif: boolean;
  href?: string;
  onClick?: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  const kelas = `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-[5px] text-meta font-medium transition ${
    aktif
      ? 'border-brand-600 bg-brand-100 text-brand-800 hover:text-brand-800'
      : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-tinta'
  }`;

  return href ? (
    <Link href={href} onClick={onClick} aria-pressed={aktif} title={title} className={kelas}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} aria-pressed={aktif} title={title} className={kelas}>
      {children}
    </button>
  );
}
