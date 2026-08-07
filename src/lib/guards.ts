import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { UserRole } from '@prisma/client';
import { authOptions } from './auth';

/** Untuk server component halaman /hrd/**. */
export async function requireHrd() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/hrd/login');
  return session.user;
}

export async function requireAdmin() {
  const user = await requireHrd();
  if (user.role !== UserRole.ADMIN) redirect('/hrd');
  return user;
}

/** Untuk route handler /api/hrd/**. Mengembalikan null kalau tidak berhak. */
export async function getApiHrdUser() {
  const session = await getServerSession(authOptions);
  return session?.user ?? null;
}
