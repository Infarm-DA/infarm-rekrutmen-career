import { prisma } from './prisma';
import { awalHariWib } from './kalender';

/**
 * Riwayat CV yang DIBUKA tiap akun HRD (15 September 2026, permintaan HRD).
 *
 * Menjawab "tadi saya buka CV siapa" tanpa mengubah urutan daftar: kotak
 * "Baru saja Anda buka" di atas tabel, dan penanda "dibuka 10.32" di baris
 * kandidat. Sengaja BUKAN pilihan urutan "terakhir dibuka" — baris yang melompat
 * ke atas setiap kali CV-nya dibuka membuat daftar bergeser selagi ditelusuri,
 * dan kandidat yang belum pernah dibuka tenggelam ke bawah.
 *
 * **Setiap fungsi di sini menelan kegagalannya.** Fitur ini tambahan: kalau
 * tabelnya belum dibuat (migrasi belum jalan) atau database tersendat, CV harus
 * tetap terbuka dan halaman Progress rekrutmen tetap tampil — hanya tanpa kotak
 * dan penandanya.
 */

/** Mencatat bahwa akun ini baru saja membuka CV lamaran ini. Tidak pernah melempar. */
export async function catatCvDibuka(applicationId: string, userId: string): Promise<void> {
  try {
    const kini = new Date();
    await prisma.lamaranDibuka.upsert({
      where: { applicationId_userId: { applicationId, userId } },
      create: { applicationId, userId, dibukaPada: kini },
      update: { dibukaPada: kini },
    });
  } catch (e) {
    console.warn(`[lamaran-dibuka] gagal mencatat: ${e instanceof Error ? e.message : e}`);
  }
}

/** CV yang terakhir dibuka akun ini, terbaru dulu. Kosong kalau gagal dibaca. */
export async function bacaBaruDibuka(userId: string, jumlah = 10) {
  try {
    return await prisma.lamaranDibuka.findMany({
      where: { userId },
      orderBy: { dibukaPada: 'desc' },
      take: jumlah,
      select: {
        dibukaPada: true,
        application: {
          select: {
            id: true,
            status: true,
            applicantName: true,
            applicantEmail: true,
            positionApplied: true,
            position: { select: { name: true } },
            // Satu berkas dari email cukup untuk tombol "Buka CV lagi".
            attachments: {
              where: { imapPartId: { not: null } },
              select: { id: true, filename: true, mimeType: true },
              take: 1,
            },
          },
        },
      },
    });
  } catch (e) {
    console.warn(`[lamaran-dibuka] gagal membaca riwayat: ${e instanceof Error ? e.message : e}`);
    return [];
  }
}

/**
 * Jam dibuka HARI INI (WIB) untuk lamaran-lamaran di halaman yang sedang tampil,
 * per id lamaran. Yang dibuka kemarin tidak ditandai — penandanya menjawab
 * "sudah saya buka dalam putaran kerja ini", bukan "pernah dibuka".
 */
export async function bacaDibukaHariIni(
  userId: string,
  applicationIds: string[],
  sekarang: Date,
): Promise<Record<string, string>> {
  if (applicationIds.length === 0) return {};
  try {
    const baris = await prisma.lamaranDibuka.findMany({
      where: {
        userId,
        applicationId: { in: applicationIds },
        dibukaPada: { gte: awalHariIniWib(sekarang) },
      },
      select: { applicationId: true, dibukaPada: true },
    });
    return Object.fromEntries(baris.map((b) => [b.applicationId, b.dibukaPada.toISOString()]));
  } catch {
    return {};
  }
}

/** Pukul 00.00 WIB hari ini. Server berjam UTC, jadi "hari ini" wajib dibaca menurut WIB. */
export function awalHariIniWib(sekarang: Date): Date {
  const tanggal = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(sekarang);
  return awalHariWib(tanggal) ?? new Date(sekarang.getTime() - 24 * 60 * 60 * 1000);
}
