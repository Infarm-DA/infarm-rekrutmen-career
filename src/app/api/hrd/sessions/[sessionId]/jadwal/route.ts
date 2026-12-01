import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { tulisWaktuWib, untukKotakIsian } from '@/lib/kalender';
import { statusPengiriman } from '@/lib/mailer';
import { emailKandidat, nomorKandidat } from '@/lib/profil-kandidat';
import { naskahEmailInterview } from '@/lib/naskah-interview';
import { userJadwal } from '@/lib/jadwal-bahan';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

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
  interviewJenis: true,
  interviewLocation: true,
  interviewHost: true,
  interviewNote: true,
  interviewGuests: true,
  interviewSentAt: true,
  positionId: true,
  // B7: jadwal boleh diubah walau penilai sudah mengisi — jendelanya menyebut berapa.
  _count: { select: { penilaianInterview: true } },
  candidate: { select: { fullName: true, email: true, phone: true } },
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
      phone: true,
      receivedAt: true,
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

export async function GET(_req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const sesi = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: isiJadwal,
  });
  if (!sesi) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });

  /**
   * User lowongan sebagai kotak centang (26 Oktober 2026 — satu jendela
   * "Atur jadwal & kirim" untuk semua kandidat). Jadwal PERTAMA mencentang yang
   * bertanda "ikut interview" (Tahap H2); jadwal yang sudah ada mencentang
   * tamunya sendiri, supaya mengubah pengaturan lowongan tidak menggeser
   * undangan yang sudah dipegang orang. Tamu yang bukan user lowongan tampil
   * sebagai "email lain".
   */
  const daftarUser = sesi.positionId
    ? await prisma.positionUser.findMany({
        where: { positionId: sesi.positionId, isActive: true },
        orderBy: { nama: 'asc' },
        select: { id: true, nama: true, email: true, peran: true, ikutInterview: true },
      })
    : [];
  const { users, tamuLain } = userJadwal(
    daftarUser,
    // Tamu yang tersimpan tanpa jadwal (dulu "Pindahkan ke Interview") tetap dibaca.
    sesi.interviewAt || sesi.interviewGuests.length > 0 ? sesi.interviewGuests : null,
  );
  const naskah = await naskahEmailInterview();

  return NextResponse.json({
    ok: true,
    jadwal: {
      sesiId: sesi.id,
      // Hanya id (putaran 4): tautan "Tambah penilai" membuka Rincian lowongan ini.
      positionId: sesi.positionId,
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
      lamaranId: sesi.applications[0]?.id ?? null,
      diterima: sesi.applications[0]?.receivedAt.toISOString() ?? null,
      users,
      tamuLain,
      // Nomor yang DIPAKAI pesan WA (`nomorKandidat()`). Kalau datangnya dari
      // formulir kandidat, kotaknya dikunci — mengubah nomor lamaran tidak akan
      // mengubah tujuan pesannya, dan kotak yang tampak bisa disunting padahal
      // tidak berakibat apa pun menyesatkan.
      telepon: nomorKandidat(sesi),
      teleponDariProfil: Boolean(sesi.candidate?.phone?.trim()),
      templateEmailSiap: naskah.siap,
      /** Penilai yang sudah mengisi penilaian (B7) — penilaiannya tetap tersimpan saat jadwal diubah. */
      jumlahPenilaian: sesi._count.penilaianInterview,
      tersimpan: sesi.interviewAt
        ? {
            mulai: untukKotakIsian(sesi.interviewAt),
            mulaiTeks: tulisWaktuWib(sesi.interviewAt),
            menit: sesi.interviewMinutes,
            jenis: sesi.interviewJenis,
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
