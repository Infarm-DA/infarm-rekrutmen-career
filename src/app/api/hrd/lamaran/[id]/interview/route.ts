import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { readSmtpEnv } from '@/lib/env';
import { sebutanPosisi } from '@/lib/lowongan';

export const dynamic = 'force-dynamic';

/**
 * Bahan jendela "Jadwalkan interview" untuk kandidat Lolos CV (22 September
 * 2026). HANYA MEMBACA — penyimpanannya lewat `action: 'INTERVIEW_LANGSUNG'`
 * pada route lamaran.
 *
 * Dibaca saat jendelanya dibuka, bukan ikut dimuat bersama daftar lamaran:
 * daftar user tiap lowongan tidak dibutuhkan untuk ratusan baris yang tidak
 * pernah dibuka jendelanya.
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const lamaran = await prisma.application.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      status: true,
      applicantName: true,
      applicantEmail: true,
      phone: true,
      positionApplied: true,
      positionId: true,
      testSessionId: true,
      position: { select: { name: true, jabatan: true, posisi: true } },
    },
  });
  if (!lamaran) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });

  const users = lamaran.positionId
    ? await prisma.positionUser.findMany({
        where: { positionId: lamaran.positionId, isActive: true },
        orderBy: { nama: 'asc' },
        select: { id: true, nama: true, email: true, peran: true, ikutInterview: true },
      })
    : [];

  return NextResponse.json({
    nama: lamaran.applicantName,
    email: lamaran.applicantEmail,
    telepon: lamaran.phone,
    posisi: sebutanPosisi(lamaran.position, lamaran.positionApplied).teks,
    adaLowongan: lamaran.positionId !== null,
    sudahPunyaSesi: lamaran.testSessionId !== null,
    users,
    smtpSiap: readSmtpEnv() !== null,
  });
}
