import { Prisma, UserRole } from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { prisma } from './prisma';

/**
 * Pengelolaan akun HRD.
 *
 * Semua pemeriksaan "boleh atau tidak" ada di sini, bukan di komponen layar —
 * tombol yang disembunyikan di browser bukan pengamanan.
 *
 * Dua hal yang dijaga ketat, karena keduanya membuat aplikasi tidak bisa
 * dipulihkan tanpa akses terminal:
 *   1. Admin tidak bisa menurunkan peran atau menonaktifkan dirinya sendiri.
 *   2. Admin aktif terakhir tidak boleh hilang.
 */

/** Sama dengan seed.ts dan npm run set-password. */
const HASH_ROUNDS = 12;

export class UserActionError extends Error {}

/** Kolom yang boleh keluar dari modul ini — passwordHash tidak pernah ikut. */
const publicFields = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.HrdUserSelect;

export function listHrdUsers() {
  return prisma.hrdUser.findMany({
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    select: publicFields,
  });
}

export type HrdUserRow = Awaited<ReturnType<typeof listHrdUsers>>[number];

/** Berapa admin aktif yang tersisa kalau `exceptId` tidak dihitung. */
async function countOtherActiveAdmins(exceptId: string) {
  return prisma.hrdUser.count({
    where: { role: UserRole.ADMIN, isActive: true, id: { not: exceptId } },
  });
}

async function loadTarget(id: string) {
  const user = await prisma.hrdUser.findUnique({
    where: { id },
    select: { id: true, name: true, role: true, isActive: true },
  });
  if (!user) throw new UserActionError('Akun tidak ditemukan.');
  return user;
}

export async function createHrdUser(input: {
  name: string;
  email: string;
  role: UserRole;
  password: string;
}) {
  const email = input.email.toLowerCase().trim();
  try {
    return await prisma.hrdUser.create({
      data: {
        email,
        name: input.name.trim(),
        role: input.role,
        passwordHash: await hash(input.password, HASH_ROUNDS),
      },
      select: publicFields,
    });
  } catch (error) {
    // P2002 = pelanggaran unique. Satu-satunya kolom unik di sini adalah email.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new UserActionError(`Email ${email} sudah dipakai akun lain.`);
    }
    throw error;
  }
}

export async function setUserRole(actorId: string, targetId: string, role: UserRole) {
  const target = await loadTarget(targetId);

  if (target.id === actorId) {
    throw new UserActionError(
      'Peran sendiri tidak bisa diubah dari sini — mintalah admin lain melakukannya. ' +
        'Ini mencegah admin terakhir tidak sengaja mengunci dirinya sendiri.',
    );
  }
  if (target.role === UserRole.ADMIN && role !== UserRole.ADMIN && target.isActive) {
    const sisa = await countOtherActiveAdmins(target.id);
    if (sisa === 0) {
      throw new UserActionError(
        'Ini satu-satunya administrator yang aktif. Angkat admin lain dulu sebelum menurunkan peran akun ini.',
      );
    }
  }

  return prisma.hrdUser.update({ where: { id: targetId }, data: { role }, select: publicFields });
}

export async function setUserActive(actorId: string, targetId: string, isActive: boolean) {
  const target = await loadTarget(targetId);

  if (target.id === actorId && !isActive) {
    throw new UserActionError('Akun sendiri tidak bisa dinonaktifkan.');
  }
  if (!isActive && target.role === UserRole.ADMIN) {
    const sisa = await countOtherActiveAdmins(target.id);
    if (sisa === 0) {
      throw new UserActionError(
        'Ini satu-satunya administrator yang aktif. Angkat admin lain dulu sebelum menonaktifkan akun ini.',
      );
    }
  }

  return prisma.hrdUser.update({
    where: { id: targetId },
    data: { isActive },
    select: publicFields,
  });
}

/**
 * Atur ulang password orang lain — dipakai saat ada yang lupa passwordnya.
 *
 * Perlu diketahui: mengganti password TIDAK memutus sesi login yang sedang
 * berjalan, karena token JWT tidak menyimpan jejak password. Kalau tujuannya
 * mengusir seseorang yang sedang masuk, nonaktifkan akunnya — itu berlaku
 * seketika lewat pemeriksaan di guards.ts.
 */
export async function resetUserPassword(targetId: string, password: string) {
  await loadTarget(targetId);
  await prisma.hrdUser.update({
    where: { id: targetId },
    data: { passwordHash: await hash(password, HASH_ROUNDS) },
  });
}

/** Ganti password sendiri. Password lama wajib benar. */
export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await prisma.hrdUser.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw new UserActionError('Akun tidak ditemukan.');

  const cocok = await compare(currentPassword, user.passwordHash);
  if (!cocok) throw new UserActionError('Password sekarang salah.');

  if (await compare(newPassword, user.passwordHash)) {
    throw new UserActionError('Password baru sama dengan yang lama.');
  }

  await prisma.hrdUser.update({
    where: { id: userId },
    data: { passwordHash: await hash(newPassword, HASH_ROUNDS) },
  });
}
