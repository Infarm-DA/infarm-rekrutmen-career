import type { Prisma, PrismaClient } from '@prisma/client';
import { readSmtpEnv } from './env';

/**
 * Kotak surat HRD sebagai PENILAI interview di setiap lowongan (keputusan
 * pemilik 27 November 2026).
 *
 * HRD sudah menerima surat internal setiap undangan interview (alamat pengirim
 * aplikasi), tapi isinya tautan dashboard yang menuntut login. Dengan satu baris
 * user lowongan "Tim HRD" beralamat kotak itu, surat yang SAMA berisi tautan
 * Lembar Kandidat tanpa login (`blokTautan()` di mailer.ts mendahulukan penilai),
 * dan penilaian HRD ikut terhitung dalam "N dari M penilai" — memang diminta.
 *
 * Barisnya BIASA, bukan pengecualian di kode: tampil di Rincian lowongan, boleh
 * dilepas dari interview atau dinonaktifkan per lowongan seperti user lain.
 *
 * Tiga hal yang dijaga:
 * - Alamatnya alamat PENGIRIM aplikasi (`SMTP_FROM_EMAIL`), bukan ditulis tetap —
 *   staging memakai kotaknya sendiri, dan surat internal memang ke alamat itu.
 * - Baris yang SUDAH ADA (termasuk yang dinonaktifkan HRD) tidak disentuh:
 *   menonaktifkan adalah keputusan orang, dan menghidupkannya lagi diam-diam
 *   membatalkannya.
 * - Semua centang "Terima hasil" MATI: HRD membaca hasil di dashboard, dan panel
 *   "Kirim hasil ke user" tidak boleh mencentangnya lebih dulu lalu mengirimi
 *   kotak HRD surat hasil untuk setiap kandidat.
 */
export const NAMA_PENILAI_HRD = 'Tim HRD';
export const PERAN_PENILAI_HRD = 'HRD';

export function alamatPenilaiHrd(): string | null {
  const a = readSmtpEnv()?.SMTP_FROM_EMAIL?.trim().toLowerCase();
  return a ? a : null;
}

type Db = PrismaClient | Prisma.TransactionClient;

/** Mengembalikan 'dibuat', 'ada' (baris dengan alamat itu sudah ada), atau 'tanpa-alamat'. */
export async function pastikanPenilaiHrd(
  db: Db,
  positionId: string,
  olehId: string | null,
): Promise<'dibuat' | 'ada' | 'tanpa-alamat'> {
  const email = alamatPenilaiHrd();
  if (!email) return 'tanpa-alamat';
  const ada = await db.positionUser.findUnique({
    where: { positionId_email: { positionId, email } },
    select: { id: true },
  });
  if (ada) return 'ada';
  await db.positionUser.create({
    data: {
      positionId,
      nama: NAMA_PENILAI_HRD,
      email,
      peran: PERAN_PENILAI_HRD,
      ikutInterview: true,
      terimaPrescreening: false,
      terimaPsikotes: false,
      terimaUjian: false,
      createdById: olehId,
    },
  });
  return 'dibuat';
}
