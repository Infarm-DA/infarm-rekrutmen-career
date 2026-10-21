import { prisma } from './prisma';
import {
  MAKS_JENDELA_SEKALI,
  SAPU_JENDELA_JAM,
  masihDibukaLain,
  type CatatanJendela,
  type JendelaDibuka,
} from './jendela-dibuka-aturan';

/**
 * Peringatan dua HRD (H7c) — sisi database. Aturannya di
 * `jendela-dibuka-aturan.ts`.
 *
 * **Setiap fungsi menelan kegagalannya**, pola `lamaran-dibuka.ts`: fitur ini
 * tambahan, jadi tabel yang bermasalah (atau migrasinya belum jalan) berarti
 * pop-up tetap terbuka — hanya tanpa peringatan.
 */

/**
 * Mencatat bahwa akun ini membuka pop-up atas kandidat-kandidat ini, lalu
 * mengembalikan catatan AKUN LAIN yang masih berlaku untuk kandidat yang sama.
 * Sekalian menyapu catatan yang lebih tua dari sehari.
 */
export async function catatDanBacaJendela(
  lamaranIds: readonly string[],
  user: { id: string },
  jendela: JendelaDibuka,
): Promise<CatatanJendela[]> {
  const ids = [...new Set(lamaranIds)].slice(0, MAKS_JENDELA_SEKALI);
  if (ids.length === 0) return [];
  const sekarang = new Date();
  try {
    // Dibaca DULU, baru ditulis: yang ditanyakan siapa yang membuka sebelum saya.
    const baris = await prisma.jendelaDibuka.findMany({
      where: { applicationId: { in: ids }, userId: { not: user.id } },
      select: {
        applicationId: true,
        userId: true,
        jendela: true,
        dibukaPada: true,
        user: { select: { name: true } },
      },
    });
    await prisma.$transaction([
      prisma.jendelaDibuka.deleteMany({
        where: { dibukaPada: { lt: new Date(sekarang.getTime() - SAPU_JENDELA_JAM * 3_600_000) } },
      }),
      ...ids.map((applicationId) =>
        prisma.jendelaDibuka.upsert({
          where: { applicationId_userId: { applicationId, userId: user.id } },
          create: { applicationId, userId: user.id, jendela, dibukaPada: sekarang },
          update: { jendela, dibukaPada: sekarang },
        }),
      ),
    ]);
    return masihDibukaLain(
      baris.map((b) => ({
        applicationId: b.applicationId,
        userId: b.userId,
        nama: b.user.name,
        jendela: b.jendela,
        dibukaPada: b.dibukaPada,
      })),
      user.id,
      sekarang,
    );
  } catch (e) {
    console.warn(`[jendela-dibuka] gagal mencatat: ${e instanceof Error ? e.message : e}`);
    return [];
  }
}

/** Pop-up ditutup: catatan akun ini atas kandidat-kandidat itu dihapus. */
export async function lepasJendela(lamaranIds: readonly string[], user: { id: string }): Promise<void> {
  const ids = [...new Set(lamaranIds)].slice(0, MAKS_JENDELA_SEKALI);
  if (ids.length === 0) return;
  try {
    await prisma.jendelaDibuka.deleteMany({ where: { applicationId: { in: ids }, userId: user.id } });
  } catch (e) {
    console.warn(`[jendela-dibuka] gagal melepas: ${e instanceof Error ? e.message : e}`);
  }
}
