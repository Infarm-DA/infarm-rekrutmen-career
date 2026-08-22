import { NextResponse } from 'next/server';
import { Prisma, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { assertAttemptOpen, resolveCandidateSession, timeState } from '@/lib/candidate-session';
import { bacaBagianCfit, bolehMulaiBagianCfit, keadaanBagianCfit } from '@/lib/cfit';

/**
 * Memulai satu bagian CFIT.
 *
 * Dipanggil saat kandidat menekan "Mulai bagian ini" setelah menonton video
 * instruksinya. Waktu bagian mulai berjalan DI SINI — bukan saat halaman terbuka,
 * dan bukan saat videonya diputar. Menonton video tidak dihitung waktu.
 *
 * **Waktunya ditetapkan server, bukan diterima dari client.** Lamanya bagian
 * dibaca dari config test lalu DISALIN ke barisnya, persis seperti
 * `TestAttempt.durationSeconds` disalin dari definisi test: memperbarui berkas
 * data tidak boleh mengubah bagian yang sedang berjalan.
 *
 * **Idempoten**, dan yang menjaganya database — bukan pemeriksaan di sini.
 * `attempt_sections` punya `UNIQUE (test_attempt_id, bagian)`, jadi permintaan
 * kedua gagal di tingkat penulisan dan barisnya yang sudah ada dikembalikan apa
 * adanya. Memeriksa lebih dulu lalu menulis akan meloloskan dua permintaan yang
 * datang hampir bersamaan — dan yang kedua memberi waktu baru.
 */
export async function POST(
  _req: Request,
  { params }: { params: { token: string; attemptId: string; nomor: string } },
) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }

  const nomor = Number(params.nomor);
  if (!Number.isInteger(nomor)) {
    return NextResponse.json({ message: 'Nomor bagian tidak dikenali.' }, { status: 400 });
  }

  /**
   * Batas LUAR tetap dijaga lebih dulu. Kalau attempt-nya sudah lewat tenggat
   * server, tidak ada bagian yang boleh dimulai — termasuk yang belum tersentuh.
   */
  const keadaan = await assertAttemptOpen(params.attemptId);
  if (!keadaan.open) {
    return NextResponse.json(
      {
        message: 'Waktu test sudah habis.',
        code: 'TIME_UP',
        time: timeState(keadaan.attempt),
      },
      { status: 409 },
    );
  }

  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: params.attemptId },
    include: {
      testDefinition: { select: { type: true, config: true } },
      sections: true,
    },
  });

  if (attempt.testDefinition.type !== TestType.CFIT) {
    return NextResponse.json({ message: 'Test ini tidak berbagian.' }, { status: 400 });
  }

  const bagian = bacaBagianCfit(attempt.testDefinition.config);
  if (bagian.length === 0) {
    return NextResponse.json(
      { message: 'Test ini belum punya pengaturan bagian. Hubungi tim rekrutmen.' },
      { status: 409 },
    );
  }

  const sekarang = new Date();
  const bacaan = keadaanBagianCfit(bagian, attempt.sections, sekarang);
  const izin = bolehMulaiBagianCfit(bacaan.daftar, nomor);

  if (!izin.boleh) {
    /**
     * Bagian yang SUDAH berjalan bukan kegagalan — itu permintaan kedua atas hal
     * yang sama, dan lazim terjadi kalau kandidat memuat ulang halaman. Batasnya
     * dikembalikan apa adanya, tanpa diperpanjang.
     */
    const sudah = bacaan.daftar.find((b) => b.nomor === nomor && b.keadaan === 'BERJALAN');
    if (sudah && sudah.batasPada) {
      return NextResponse.json({
        ok: true,
        bagian: nomor,
        batasPada: sudah.batasPada.toISOString(),
        sekarangServer: sekarang.toISOString(),
        sudahBerjalan: true,
      });
    }
    return NextResponse.json(
      { message: izin.alasan, code: 'TIDAK_BOLEH_MULAI' },
      { status: 409 },
    );
  }

  const detik = bacaan.daftar.find((b) => b.nomor === nomor)!.detik;
  const batasPada = new Date(sekarang.getTime() + detik * 1000);

  try {
    const baris = await prisma.attemptSection.create({
      data: {
        testAttemptId: attempt.id,
        bagian: nomor,
        durationSeconds: detik,
        startedAt: sekarang,
        deadlineAt: batasPada,
      },
    });
    return NextResponse.json({
      ok: true,
      bagian: baris.bagian,
      batasPada: baris.deadlineAt.toISOString(),
      sekarangServer: sekarang.toISOString(),
      sudahBerjalan: false,
    });
  } catch (e) {
    /**
     * P2002 = tabrakan UNIQUE, artinya permintaan lain sudah memulai bagian ini
     * beberapa milidetik lebih dulu. Yang benar bukan mengulang penulisan,
     * melainkan mengembalikan baris yang sudah ada — dua permintaan tidak boleh
     * menghasilkan dua batas waktu.
     */
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      const ada = await prisma.attemptSection.findUnique({
        where: { testAttemptId_bagian: { testAttemptId: attempt.id, bagian: nomor } },
      });
      if (ada) {
        return NextResponse.json({
          ok: true,
          bagian: ada.bagian,
          batasPada: ada.deadlineAt.toISOString(),
          sekarangServer: sekarang.toISOString(),
          sudahBerjalan: true,
        });
      }
    }
    throw e;
  }
}
