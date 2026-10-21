import { SessionStatus, type Prisma } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Kandidat lowongan ini yang LINK PSIKOTESNYA SUDAH TERBIT dan tesnya belum
 * selesai — mereka yang TIDAK ikut berubah kalau paket tes lowongan diubah
 * (keputusan HRD 21 Oktober 2026).
 *
 * Paket tes dibekukan sebagai `test_attempts` saat link dibuat, jadi mengubah
 * paket lowongan hanya berlaku untuk link yang terbit sesudahnya — itu sudah
 * benar dengan sendirinya. Yang ditambahkan cuma MENYEBUTNYA sebelum tombol
 * Simpan ditekan: yang mengubah paket tidak boleh mengira kandidat yang sedang
 * mengerjakan ikut menerima tes barunya.
 *
 * Sesi yang dihitung: bukan simulasi, punya minimal satu tes (sesi tanpa tes
 * dari jalur interview langsung tidak punya paket apa pun), dan statusnya belum
 * selesai/dibatalkan. `EXPIRED` ikut — sesi itu masih bisa dibuka kembali, dan
 * yang dibuka kembali tetap memakai paket lamanya.
 */
const SESI_BERJALAN = (positionId: string) =>
  ({
    positionId,
    simulasi: false,
    attempts: { some: {} },
    status: {
      in: [
        SessionStatus.PENDING,
        SessionStatus.PROFILE_COMPLETED,
        SessionStatus.IN_PROGRESS,
        SessionStatus.EXPIRED,
      ],
    },
  }) satisfies Prisma.TestSessionWhereInput;

/** Berapa nama yang ikut disebut; sisanya cukup angkanya. */
const BATAS_NAMA = 10;

export async function sesiBerjalanLowongan(
  positionId: string,
): Promise<{ jumlah: number; nama: string[] }> {
  const where = SESI_BERJALAN(positionId);
  const [jumlah, baris] = await Promise.all([
    prisma.testSession.count({ where }),
    prisma.testSession.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: BATAS_NAMA,
      select: {
        invitedEmail: true,
        candidate: { select: { fullName: true } },
        applications: { select: { applicantName: true }, take: 1 },
      },
    }),
  ]);
  return {
    jumlah,
    nama: baris.map(
      (s) =>
        s.candidate?.fullName?.trim() ||
        s.applications[0]?.applicantName?.trim() ||
        s.invitedEmail ||
        '(tanpa nama)',
    ),
  };
}
