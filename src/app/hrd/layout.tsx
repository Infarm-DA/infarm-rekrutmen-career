import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { UserRole } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { roleLabel } from '@/lib/labels';
import Nav, { type NavItem } from './Nav';
import { IconKeluar, LogoInfarm } from './_ui/Icons';

export default async function HrdLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  /**
   * Menu disusun di sini, bukan di dalam komponen Nav, supaya menu khusus admin
   * tidak ikut terkirim ke browser HRD biasa. Menyembunyikan menu bukan
   * pengamanan; penolakan yang sebenarnya ada di requireAdmin() pada halaman
   * tujuannya.
   *
   * Peran dibaca dari token di sini — cukup untuk menentukan menu mana yang
   * digambar. Halaman tujuannya tetap memeriksa ulang ke database.
   */
  const items: NavItem[] = [
    // Halaman rincian sesi & hasil tidak punya menu sendiri; keduanya bagian
    // dari alur menelusuri kandidat.
    {
      key: 'kandidat',
      href: '/hrd',
      label: 'Kandidat',
      match: ['/hrd', '/hrd/sessions', '/hrd/results'],
    },
    { key: 'lamaran', href: '/hrd/lamaran', label: 'Lamaran masuk', match: ['/hrd/lamaran'] },
    { key: 'tes', href: '/hrd/tes', label: 'Test & norma', match: ['/hrd/tes'] },
    ...(session?.user.role === UserRole.ADMIN
      ? [
          {
            key: 'pengguna' as const,
            href: '/hrd/pengguna',
            label: 'Pengguna',
            match: ['/hrd/pengguna'],
          },
        ]
      : []),
    { key: 'akun', href: '/hrd/akun', label: 'Akun saya', match: ['/hrd/akun'] },
  ];

  // Halaman /hrd/login memakai layout ini juga, tapi tanpa user — sidebar
  // disembunyikan supaya layar masuk tetap bersih.
  //
  // PENTING: layout hanya digambar sekali per pemuatan halaman. Kalau halaman
  // masuk berpindah ke /hrd lewat router, layout tetap tertinggal di keadaan
  // "belum login" ini dan sidebar tidak muncul sampai halaman dimuat ulang.
  // Karena itu halaman masuk memakai pemuatan penuh, bukan router.push().
  if (!session?.user) return <>{children}</>;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="bg-brand-950 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 print:hidden">
        <div className="flex h-full flex-col gap-6 p-4">
          <Link href="/hrd" className="flex items-center gap-3 rounded-lg px-2 py-1.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/20 text-brand-300">
              <LogoInfarm className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">
                Test Rekrutmen
              </span>
              <span className="block truncate text-xs text-brand-200/60">Infarm</span>
            </span>
          </Link>

          <div className="flex-1 lg:overflow-y-auto">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-brand-200/40">
              Menu utama
            </p>
            <Nav items={items} />
          </div>

          <div className="rounded-lg bg-white/5 p-3">
            <p className="truncate text-sm font-medium text-white">{session.user.name}</p>
            <p className="truncate text-xs text-brand-200/60">
              {roleLabel[session.user.role]}
              {session.user.email ? ` · ${session.user.email}` : ''}
            </p>
            <Link
              href="/api/auth/signout"
              className="mt-2.5 inline-flex items-center gap-2 text-xs text-brand-200/70 hover:text-white"
            >
              <IconKeluar className="h-4 w-4" />
              Keluar
            </Link>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
