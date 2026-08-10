'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconAkun, IconKandidat, IconLamaran, IconPengguna, IconTes } from './_ui/Icons';

/**
 * Menu sidebar dashboard HRD.
 *
 * Daftar menunya disusun di layout (server component) supaya penyaringan
 * berdasarkan peran tetap di server — komponen ini hanya menggambar dan
 * menentukan menu mana yang sedang aktif.
 */

export type NavKey = 'kandidat' | 'lamaran' | 'tes' | 'pengguna' | 'akun';

export type NavItem = {
  key: NavKey;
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

const ikon: Record<NavKey, (p: { className?: string }) => React.ReactElement> = {
  kandidat: IconKandidat,
  lamaran: IconLamaran,
  tes: IconTes,
  pengguna: IconPengguna,
  akun: IconAkun,
};

export default function Nav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  // Menu yang paling spesifik menang, supaya "/hrd" tidak ikut menyala saat
  // yang dibuka sebenarnya "/hrd/pengguna".
  const aktifHref = items
    .filter((item) => item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label="Menu utama" className="space-y-0.5">
      {items.map((item) => {
        const Ikon = ikon[item.key];
        const aktif = item.href === aktifHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={aktif ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              aktif
                ? 'bg-brand-500/15 font-medium text-white'
                : 'text-brand-100/70 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Ikon className={`h-5 w-5 shrink-0 ${aktif ? 'text-brand-300' : 'text-brand-200/60'}`} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
