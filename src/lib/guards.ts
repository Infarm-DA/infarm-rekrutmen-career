import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { UserRole } from '@prisma/client';
import { authOptions } from './auth';
import { prisma } from './prisma';
import { sekaliPerPermintaan } from './sekali-per-permintaan';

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
// Sekali per permintaan halaman (optimasi #1, 30 Nov 2026): layout dan halaman sama-sama
// memeriksa akun — satu kueri cukup. Di route handler tetap dibaca tiap panggilan.
const loadActiveUser = sekaliPerPermintaan(async (userId: string) => {
  const user = await prisma.hrdUser.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });
  return user && user.isActive ? user : null;
});

export type HrdUserContext = NonNullable<Awaited<ReturnType<typeof loadActiveUser>>>;

/** Untuk server component halaman /hrd/**. */
export async function requireHrd(): Promise<HrdUserContext> {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/hrd/login');

  const user = await loadActiveUser(session.user.id);
  // Halaman login hanya memantulkan ke /hrd kalau akunnya MASIH aktif di
  // database (`penggunaSesiAktif()`), bukan sekadar karena cookie-nya ada —
  // tanpa itu, cookie milik akun yang dinonaktifkan atau dihapus memantul
  // /hrd ⇄ /hrd/login tanpa henti ("too many redirects", 21 Oktober 2026).
  // Login ulang tetap ditolak authorize() selama akunnya nonaktif.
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

/**
 * Pengguna aktif dari sesi, atau null — TANPA mengalihkan. Dipakai halaman
 * login untuk memutuskan apakah pengunjung boleh langsung dibawa ke /hrd.
 */
export const penggunaSesiAktif = getApiHrdUser;

/** Untuk route handler yang hanya boleh dipakai admin. */
export async function getApiAdminUser(): Promise<HrdUserContext | null> {
  const user = await getApiHrdUser();
  return user?.role === UserRole.ADMIN ? user : null;
}

/**
 * Seperti `getApiAdminUser()`, tapi membedakan DUA sebab penolakan (audit
 * copywriting, November 2026): sesi login habis (401) dan akun bukan admin
 * (403). Dulu keduanya null, jadi admin yang sesinya habis membaca "Hanya
 * admin …" dan mengira hak aksesnya dicabut.
 */
export async function cekApiAdmin(): Promise<
  { ok: true; user: HrdUserContext } | { ok: false; status: 401 | 403 }
> {
  const user = await getApiHrdUser();
  if (!user) return { ok: false, status: 401 };
  if (user.role !== UserRole.ADMIN) return { ok: false, status: 403 };
  return { ok: true, user };
}
