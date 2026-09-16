import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import {
  HARI_BAWAAN,
  bagianSudahSampai,
  bagianTersedia,
  satuLowonganSaja,
  type BagianHasil,
  type KandidatMassal,
} from '@/lib/hasil-user';

/**
 * Ringkasan sebelum hasil dikirim untuk BEBERAPA KANDIDAT sekaligus.
 *
 * **HANYA MEMBACA.** Tidak ada satu surat pun yang berangkat dari sini, dan
 * tidak ada tautan yang diterbitkan — yang mengirim tetap
 * `POST /api/hrd/sessions/[sessionId]/kirim-hasil` yang sudah ada, dipanggil
 * sekali per kandidat oleh layar.
 *
 * Route ini ada karena "siapa yang dilewati" tidak bisa dihitung di browser:
 * jawabannya menuntut perbandingan antara kapan surat terakhir berangkat dan
 * kapan tiap hasil selesai dihitung — keduanya kolom database yang tidak pernah
 * dikirim ke layar. Menghitungnya di sini membuat yang dikatakan layar sama
 * persis dengan yang nanti dikerjakan server.
 *
 * `POST`, bukan `GET`, semata karena daftar sesinya bisa panjang — bukan karena
 * ada yang berubah.
 *
 * ## Kenapa dikunci satu lowongan
 *
 * Penerima hasil melekat pada **lowongan**, bukan pada kandidat. Mencentang
 * orang dari empat lowongan berarti empat daftar penerima berbeda, dan tidak
 * ada satu layar pun yang bisa menampilkannya sekaligus dengan jujur. Aturannya
 * `satuLowonganSaja()`, dipakai layar DAN di sini — layar bukan yang menjaga.
 */

const schema = z.object({
  sessionIds: z.array(z.string().min(1).max(60)).min(1).max(100),
});

export async function POST(req: Request) {
  const hrd = await getApiHrdUser();
  if (!hrd) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Data tidak valid.' },
      { status: 400 },
    );
  }

  const sesi = await prisma.testSession.findMany({
    where: { id: { in: parsed.data.sessionIds } },
    select: {
      id: true,
      positionId: true,
      candidate: { select: { fullName: true } },
      invitedEmail: true,
      attempts: { select: { result: { select: { calculatedAt: true } } } },
      applications: {
        select: {
          screenings: {
            where: { jenis: 'UJIAN', status: 'SETUJU' },
            select: { agreedAt: true },
          },
        },
      },
      resultLinks: { select: { positionUserId: true, lastSentAt: true } },
    },
  });

  if (sesi.length === 0) {
    return NextResponse.json({ message: 'Sesi tes tidak ditemukan.' }, { status: 404 });
  }

  const kandidat: KandidatMassal[] = sesi.map((s) => {
    const hasilDihitungPada = s.attempts.map((a) => a.result?.calculatedAt ?? null);
    const ujianDijawabPada = s.applications.flatMap((a) => a.screenings.map((x) => x.agreedAt));

    const bagian: BagianHasil[] = bagianTersedia({
      /**
       * `bagianTersedia()` cuma menghitung ADA-TIDAKNYA hasil, jadi isi
       * kode & namanya tidak dipakai. Diisi kosong dengan sengaja — memuat
       * nama test ke sini berarti satu kueri lagi untuk keterangan yang tidak
       * ditampilkan di mana pun pada layar ini.
       */
      hasilTes: s.attempts.filter((a) => a.result).map(() => ({ kode: '', nama: '' })),
      ujianDijawab: ujianDijawabPada.length > 0,
    });

    const sudahDikirim: Record<string, BagianHasil[]> = {};
    for (const t of s.resultLinks) {
      sudahDikirim[t.positionUserId] = bagianSudahSampai({
        lastSentAt: t.lastSentAt,
        hasilDihitungPada,
        ujianDijawabPada,
      });
    }

    return {
      sessionId: s.id,
      nama: s.candidate?.fullName ?? s.invitedEmail ?? 'Kandidat',
      positionId: s.positionId,
      bagian,
      sudahDikirim,
    };
  });

  /**
   * Dijaga di sini juga, bukan cuma di layar: panggilan langsung ke API tidak
   * melewati tombol mana pun, dan yang lolos di sini akan mengirimkan hasil
   * psikometri ke daftar user yang tidak pernah dibaca siapa pun.
   */
  const lowongan = satuLowonganSaja(kandidat);
  if (!lowongan.ok) {
    return NextResponse.json({ message: lowongan.alasan }, { status: 400 });
  }

  const [posisi, users] = await Promise.all([
    prisma.position.findUnique({
      where: { id: lowongan.positionId },
      select: { name: true, jabatan: true, posisi: true },
    }),
    prisma.positionUser.findMany({
      where: { positionId: lowongan.positionId, isActive: true },
      orderBy: { nama: 'asc' },
      select: { id: true, nama: true, email: true, peran: true },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    positionId: lowongan.positionId,
    lowongan: posisi?.name ?? null,
    hariBawaan: HARI_BAWAAN,
    users,
    kandidat,
  });
}
