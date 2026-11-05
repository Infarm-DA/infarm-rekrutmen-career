import Link from 'next/link';

/**
 * Chip saringan (mockup Oktober 2026): pil bergaris. Yang aktif berlatar arang
 * dengan tulisan putih sejak 5 November 2026 (mockup tab Interview, keputusan
 * pemilik) — dulu hijau muda.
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
      ? // Aktif = latar arang, tulisan putih (mockup tab Interview, keputusan pemilik 5 November 2026).
        'border-arang bg-arang font-semibold text-white hover:text-white'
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
