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
            /* Menu aktif dibalik warnanya jadi ubin putih dengan tulisan hijau
               tua. Di atas latar hijau utama, membedakannya lewat hijau yang
               sedikit lebih tua saja hampir tidak terlihat. */
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              aktif
                ? 'bg-white font-semibold text-brand-700'
                : 'text-white hover:bg-white/15'
            }`}
          >
            <Ikon className={`h-5 w-5 shrink-0 ${aktif ? 'text-brand-600' : 'text-white'}`} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
