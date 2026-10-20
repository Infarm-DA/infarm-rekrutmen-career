import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { tulisWaktuWib, untukKotakIsian } from '@/lib/kalender';
import { statusPengiriman } from '@/lib/mailer';
import { emailKandidat } from '@/lib/profil-kandidat';

export const dynamic = 'force-dynamic';

/**
 * Jadwal interview satu sesi, untuk jendela penjadwalan di halaman Progress
 * rekrutmen.
 *
 * **Dibaca saat jendelanya dibuka**, bukan ikut dimuat bersama daftar lamaran.
 * Alasannya sama dengan dua jendela lain: lokasi, pewawancara, catatan, dan
 * daftar tamu satu jadwal cukup panjang, dan memuatnya untuk ratusan lamaran
 * berarti mengirim hampir semuanya ke browser tanpa ada yang membukanya.
 *
 * TIDAK ada `POST` di sini. Penyimpanannya lewat `action: 'SCHEDULE_INTERVIEW'`
 * pada route sesi yang sudah ada — jalan tulis kedua untuk satu hal yang sama
 * pasti menyimpang, dan yang menyimpang di sini berarti undangan kalender yang
 * nomor revisinya tidak berurutan.
 */
const isiJadwal = {
  id: true,
  hiringDecision: true,
  invitedEmail: true,
  interviewAt: true,
  interviewMinutes: true,
  interviewLocation: true,
  interviewHost: true,
  interviewNote: true,
  interviewGuests: true,
  interviewSentAt: true,
  positionId: true,
  candidate: { select: { fullName: true, email: true } },
  position: { select: { name: true, jabatan: true, posisi: true } },
  /**
   * Lamaran yang jadi asal sesi ini — dipakai untuk dua hal, dan keduanya soal
   * form kandidat yang sekarang berangkat bersama undangan interview.
   *
   * `take: 1` sudah cukup: satu sesi hanya pernah punya satu lamaran. Kalau
   * suatu hari tidak lagi begitu, yang benar bukan menaikkan angkanya melainkan
   * memutuskan lamaran mana yang formnya — dan itu keputusan orang.
   */
  applications: {
    select: {
      id: true,
      screenings: {
        where: { jenis: 'FORM' },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { status: true, expiresAt: true, createdAt: true },
      },
    },
    take: 1,
  },
} satisfies Prisma.TestSessionSelect;

export async function GET(_req: Request, { params }: { params: { sessionId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const sesi = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: isiJadwal,
  });
  if (!sesi) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });

  /**
   * Tamu bawaan untuk jadwal PERTAMA (Tahap H2): user lowongan yang bertanda
   * "ikut interview" di Rincian lowongan. Hanya kalau belum pernah dijadwalkan
   * DAN belum ada tamu yang tersimpan — jadwal yang sudah ada tetap memakai
   * tamunya sendiri, supaya mengubah pengaturan lowongan tidak menggeser undangan
   * yang sudah dipegang orang. Batas 10 tamu di route POST tetap berlaku.
   */
  const tamuBawaan =
    !sesi.interviewAt && sesi.positionId
      ? sesi.interviewGuests.length > 0
        ? sesi.interviewGuests
        : (
            await prisma.positionUser.findMany({
              where: { positionId: sesi.positionId, isActive: true, ikutInterview: true },
              orderBy: { nama: 'asc' },
              select: { email: true },
              take: 10,
            })
          ).map((u) => u.email)
      : [];

  return NextResponse.json({
    ok: true,
    jadwal: {
      sesiId: sesi.id,
      nama: sesi.candidate?.fullName ?? sesi.invitedEmail ?? '(tanpa nama)',
      // Alamat yang akan menerima undangan. Sama persis dengan yang dipakai
      // panel di halaman sesi — kalau berbeda, HRD melihat satu alamat di layar
      // dan suratnya pergi ke alamat lain.
      tujuan: emailKandidat(sesi),
      posisi:
        [sesi.position?.jabatan, sesi.position?.posisi].filter(Boolean).join(' · ') ||
        sesi.position?.name ||
        null,
      /** Hanya yang diputuskan lanjut yang boleh dijadwalkan. */
      bolehDijadwalkan: sesi.hiringDecision === 'INTERVIEW',
      smtpSiap: statusPengiriman().smtpSiap,
      /**
       * Sesi tanpa lamaran tidak bisa diterbitkan form kandidat — isinya
       * diambil dari lowongan yang dilamar, dan itu tersimpan di lamarannya.
       * Dikatakan di layar, bukan dibiarkan tombolnya gagal diam-diam.
       */
      bisaKirimForm: sesi.applications.length > 0,
      /** Tautan form terakhir, kalau sudah pernah ada. `null` = belum pernah. */
      formSebelumnya: sesi.applications[0]?.screenings[0]
        ? {
            status: sesi.applications[0].screenings[0].status,
            expiresAt: sesi.applications[0].screenings[0].expiresAt.toISOString(),
          }
        : null,
      tamuBawaan,
      tersimpan: sesi.interviewAt
        ? {
            mulai: untukKotakIsian(sesi.interviewAt),
            mulaiTeks: tulisWaktuWib(sesi.interviewAt),
            menit: sesi.interviewMinutes,
            lokasi: sesi.interviewLocation,
            pewawancara: sesi.interviewHost,
            catatan: sesi.interviewNote,
            tamu: sesi.interviewGuests,
            terkirimPada: sesi.interviewSentAt?.toISOString() ?? null,
          }
        : null,
    },
  });
}
