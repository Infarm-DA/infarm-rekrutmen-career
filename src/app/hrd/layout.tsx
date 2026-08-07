import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export default async function HrdLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  // Halaman /hrd/login memakai layout ini juga, tapi tanpa user — header disembunyikan.
  return (
    <div className="min-h-screen">
      {session?.user && (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
            <Link href="/hrd" className="font-semibold">
              Test Rekrutmen · HRD
            </Link>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-slate-500">
                {session.user.name} ({session.user.role})
              </span>
              <Link href="/api/auth/signout" className="text-slate-600 underline">
                Keluar
              </Link>
            </div>
          </div>
        </header>
      )}
      {children}
    </div>
  );
}
