import { hasilAttempt } from '@/lib/hasil-rujukan-baca';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { muatSatu } from '@/lib/pengaturan-db';
import { SCREENING_UNTUK_HASIL, bahanHasilDari, waktuBagianDari } from '@/lib/hasil-link';
import { hitungBekuPerTautan } from '@/lib/hasil-beku';
import {
  bagianIzin,
  bagianSudahSampai,
  bagianTersedia,
  bedakanNamaKembar,
  satuLowonganSaja,
  type BagianHasil,
  type KandidatMassal,
} from '@/lib/hasil-user';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS, pesanIsian } from '@/lib/galat-klien';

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
  if (!hrd) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) },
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
      attempts: {
        select: {
          testDefinition: { select: { code: true, name: true } },
          result: { select: { calculatedAt: true } },
          // Hasil psikotes lama dipakai (27 Nov 2026).
          hasilDari: { select: { result: { select: { calculatedAt: true } } } },
        },
      },
      applications: { select: { screenings: SCREENING_UNTUK_HASIL } },
      resultLinks: {
        select: {
          id: true,
          testSessionId: true,
          positionUserId: true,
          lastSentAt: true,
          bagian: true,
          dibekukanPada: true,
        },
      },
    },
  });
  // Tautan yang sudah memakai pembekuan (21 Oktober 2026): psikotes "sudah
  // sampai" dibaca dari salinan beku — aturan yang sama dengan jalur per kandidat.
  const bekuPer = await hitungBekuPerTautan(sesi.flatMap((s) => s.resultLinks));

  if (sesi.length === 0) {
    return NextResponse.json({ message: 'Sesi tes tidak ditemukan.' }, { status: 404 });
  }

  const emailSesi = new Map(sesi.map((s) => [s.id, s.invitedEmail]));
  const kandidatMentah: KandidatMassal[] = sesi.map((asli) => {
    const s = { ...asli, attempts: asli.attempts.map((a) => ({ ...a, result: hasilAttempt(a) })) };
    // Aturan & waktu yang SAMA dengan jalur per kandidat (`hasil-link.ts`).
    const bagian: BagianHasil[] = bagianTersedia(bahanHasilDari(s));
    const waktu = waktuBagianDari(s);

    const sudahDikirim: Record<string, BagianHasil[]> = {};
    for (const t of s.resultLinks) {
      sudahDikirim[t.positionUserId] = bagianSudahSampai({
        lastSentAt: t.lastSentAt,
        ...waktu,
        izin: bagianIzin(t.bagian),
        psikotesBeku: bekuPer.get(t.id),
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

  // T022: nama kembar diberi email di dalam kurung supaya bisa dibedakan.
  const kandidat = bedakanNamaKembar(kandidatMentah, (k) => emailSesi.get(k.sessionId) ?? null);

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
      select: {
        id: true,
        nama: true,
        email: true,
        peran: true,
        terimaPrescreening: true,
        terimaPsikotes: true,
        terimaUjian: true,
      },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    positionId: lowongan.positionId,
    lowongan: posisi?.name ?? null,
    hariBawaan: (await muatSatu('BATAS_WAKTU')).tautanUser,
    users,
    kandidat,
  });
}
