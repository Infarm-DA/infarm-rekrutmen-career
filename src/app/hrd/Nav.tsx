'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * Menu navigasi dashboard HRD.
 *
 * Daftar menunya disusun di layout (server component) supaya penyaringan
 * berdasarkan peran tetap di server — komponen ini hanya menggambar dan
 * menentukan menu mana yang sedang aktif.
 */

export type NavItem = {
  href: string;
  label: string;
  /**
   * Awalan path yang masih dianggap bagian dari menu ini. Dibutuhkan karena
   * halaman rincian punya alamat sendiri: /hrd/sessions/... dan /hrd/results/...
   * tetap berada di bawah menu "Kandidat". Tanpa ini, menu akan terlihat tidak
   * aktif justru saat HRD sedang menelusuri isinya.
   */
  match: string[];
};

export default function Nav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  // Menu yang paling spesifik menang, supaya "/hrd" tidak ikut menyala saat
  // yang dibuka sebenarnya "/hrd/pengguna".
  const activeHref = items
    .filter((item) => item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label="Menu utama" className="-mb-px flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm transition ${
              active
                ? 'border-brand-600 font-medium text-brand-700'
                : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
