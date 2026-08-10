import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { UserRole } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { roleLabel } from '@/lib/labels';
import Nav, { type NavItem } from './Nav';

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
    { href: '/hrd', label: 'Kandidat', match: ['/hrd', '/hrd/sessions', '/hrd/results'] },
    { href: '/hrd/lamaran', label: 'Lamaran masuk', match: ['/hrd/lamaran'] },
    { href: '/hrd/tes', label: 'Test & norma', match: ['/hrd/tes'] },
    ...(session?.user.role === UserRole.ADMIN
      ? [{ href: '/hrd/pengguna', label: 'Pengguna', match: ['/hrd/pengguna'] }]
      : []),
    { href: '/hrd/akun', label: 'Akun saya', match: ['/hrd/akun'] },
  ];

  // Halaman /hrd/login memakai layout ini juga, tapi tanpa user — header disembunyikan.
  return (
    <div className="min-h-screen">
      {session?.user && (
        <header className="border-b border-slate-200 bg-white print:hidden">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 pt-3">
            <Link href="/hrd" className="font-semibold">
              Test Rekrutmen · HRD
            </Link>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-slate-500">
                {session.user.name} · {roleLabel[session.user.role]}
              </span>
              <Link href="/api/auth/signout" className="text-slate-600 underline">
                Keluar
              </Link>
            </div>
            <div className="order-last w-full">
              <Nav items={items} />
            </div>
          </div>
        </header>
      )}
      {children}
    </div>
  );
}
