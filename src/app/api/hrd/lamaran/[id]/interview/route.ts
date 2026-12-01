import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { readSmtpEnv } from '@/lib/env';
import { sebutanPosisi } from '@/lib/lowongan';
import { naskahEmailInterview } from '@/lib/naskah-interview';
import { userJadwal } from '@/lib/jadwal-bahan';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

export const dynamic = 'force-dynamic';

/**
 * Bahan jendela "Atur jadwal & kirim" untuk kandidat di tab Interview yang
 * BELUM punya sesi (lowongan tanpa psikotes). HANYA MEMBACA — penyimpanannya
 * lewat `action: 'INTERVIEW_LANGSUNG'` pada route lamaran.
 *
 * Bentuknya SAMA dengan `GET /api/hrd/sessions/[id]/jadwal` (26 Oktober 2026):
 * satu jendela untuk semua kandidat, jadi dua sumber bahan harus bisa dibaca
 * tanpa percabangan di layar. `sesiId` null yang membedakannya.
 *
 * Dibaca saat jendelanya dibuka, bukan ikut dimuat bersama daftar lamaran.
 */
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const lamaran = await prisma.application.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      applicantName: true,
      applicantEmail: true,
      phone: true,
      receivedAt: true,
      positionApplied: true,
      positionId: true,
      testSessionId: true,
      position: { select: { name: true, jabatan: true, posisi: true } },
      screenings: {
        where: { jenis: 'FORM' },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { status: true, expiresAt: true },
      },
    },
  });
  if (!lamaran) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });

  const daftarUser = lamaran.positionId
    ? await prisma.positionUser.findMany({
        where: { positionId: lamaran.positionId, isActive: true },
        orderBy: { nama: 'asc' },
        select: { id: true, nama: true, email: true, peran: true, ikutInterview: true },
      })
    : [];
  const { users, tamuLain } = userJadwal(daftarUser, null);
  const naskah = await naskahEmailInterview();
  const form = lamaran.screenings[0] ?? null;

  return NextResponse.json({
    ok: true,
    jadwal: {
      sesiId: null,
      lamaranId: lamaran.id,
      diterima: lamaran.receivedAt.toISOString(),
      positionId: lamaran.positionId,
      nama: lamaran.applicantName ?? lamaran.applicantEmail,
      tujuan: lamaran.applicantEmail,
      posisi: sebutanPosisi(lamaran.position, lamaran.positionApplied).teks,
      bolehDijadwalkan: lamaran.positionId !== null && lamaran.testSessionId === null,
      alasanTidakBoleh:
        lamaran.testSessionId !== null
          ? 'Lamaran ini sudah punya sesi (link tes atau jadwal). Atur jadwalnya dari tab tempat orangnya sekarang.'
          : lamaran.positionId === null
            ? 'Lamaran ini belum dipetakan ke lowongan. Tetapkan lowongannya dulu lewat Detail kandidat → Edit. Daftar user dibaca dari lowongan.'
            : null,
      smtpSiap: readSmtpEnv() !== null,
      templateEmailSiap: naskah.siap,
      bisaKirimForm: true,
      formSebelumnya: form ? { status: form.status, expiresAt: form.expiresAt.toISOString() } : null,
      users,
      tamuLain,
      telepon: lamaran.phone,
      teleponDariProfil: false,
      tersimpan: null,
    },
  });
}
