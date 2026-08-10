import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { UserRole } from '@prisma/client';
import { authOptions } from './auth';
import { prisma } from './prisma';

/**
 * NextAuth memakai strategi JWT: setelah login, isi token tidak pernah
 * dicocokkan lagi ke database. Tanpa pemeriksaan di bawah ini, akun yang
 * dinonaktifkan tetap bisa memakai token lamanya sampai kedaluwarsa (8 jam),
 * dan perubahan peran baru berlaku setelah orangnya login ulang.
 *
 * Karena itu peran & status diambil dari DATABASE, bukan dari token. Biayanya
 * satu query per request — tidak masalah untuk dashboard internal yang
 * halamannya memang sudah `force-dynamic`.
 */
async function loadActiveUser(userId: string) {
  const user = await prisma.hrdUser.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });
  return user && user.isActive ? user : null;
}

export type HrdUserContext = NonNullable<Awaited<ReturnType<typeof loadActiveUser>>>;

/** Untuk server component halaman /hrd/**. */
export async function requireHrd(): Promise<HrdUserContext> {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/hrd/login');

  const user = await loadActiveUser(session.user.id);
  // Halaman login tidak memantulkan balik pengguna yang masih punya cookie,
  // jadi ini tidak menimbulkan lingkaran pengalihan. Login ulang akan ditolak
  // authorize() selama akunnya nonaktif.
  if (!user) redirect('/hrd/login');

  return user;
}

export async function requireAdmin(): Promise<HrdUserContext> {
  const user = await requireHrd();
  if (user.role !== UserRole.ADMIN) redirect('/hrd');
  return user;
}

/** Untuk route handler /api/hrd/**. Mengembalikan null kalau tidak berhak. */
export async function getApiHrdUser(): Promise<HrdUserContext | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  return loadActiveUser(session.user.id);
}

/** Untuk route handler yang hanya boleh dipakai admin. */
export async function getApiAdminUser(): Promise<HrdUserContext | null> {
  const user = await getApiHrdUser();
  return user?.role === UserRole.ADMIN ? user : null;
}
