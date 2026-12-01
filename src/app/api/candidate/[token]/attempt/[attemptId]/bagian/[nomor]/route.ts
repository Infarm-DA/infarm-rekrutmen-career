import { NextResponse } from 'next/server';
import { Prisma, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { assertAttemptOpen, resolveCandidateSession, timeState } from '@/lib/candidate-session';
import { bacaBagianCfit, bolehMulaiBagianCfit, keadaanBagianCfit } from '@/lib/cfit';
import { DURASI_SIMULASI_DETIK, simulasiRekamVideo } from '@/lib/simulasi-soal';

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
  req: Request,
  props: { params: Promise<{ token: string; attemptId: string; nomor: string }> }
) {
  const params = await props.params;
  /**
   * `lanjut: true` berarti "tutup bagian yang sedang berjalan, lalu buka yang
   * ini" — ditekan kandidat dari dalam bagian yang sedang berjalan.
   *
   * Harus DIMINTA TEGAS, bukan jadi efek samping dari memulai bagian mana pun.
   * Tombol "Mulai bagian ini" di layar instruksi TIDAK mengirimnya, jadi aturan
   * "tidak bisa memulai selagi ada yang berjalan" tetap menjaga jalur itu apa
   * adanya: yang melompat lewat panggilan langsung ke API tetap ditolak, dan
   * satu-satunya yang bisa menutup bagian berjalan adalah orang yang memang
   * menekan tombol Lanjut.
   *
   * Badannya boleh kosong — seluruh pemanggil lama tidak mengirim apa pun, dan
   * perilakunya tidak berubah.
   */
  const minta = (await req.json().catch(() => null)) as {
    lanjut?: unknown;
    tutup?: unknown;
  } | null;
  const lanjut = minta?.lanjut === true;
  /**
   * `tutup: true` = "tutup bagian INI, jangan buka apa pun" (14 September 2026,
   * keputusan HRD). Dipakai tombol Lanjut: kandidat dibawa ke LAYAR VIDEO bagian
   * berikutnya dan waktunya baru berjalan saat ia menekan "Mulai bagian N" —
   * sama persis dengan saat waktu bagiannya habis. Sebelumnya Lanjut memakai
   * `lanjut: true`, yang langsung memulai bagian berikutnya dan melewati videonya.
   */
  const tutup = minta?.tutup === true;

  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Link ini sudah tidak berlaku. Muat ulang halaman untuk melihat keterangannya.', code: guard.error }, { status: 403 });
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

  /**
   * MENUTUP satu bagian yang sedang berjalan, tanpa memulai apa pun.
   *
   * Hanya bagian bernomor itu, dan hanya kalau memang masih berjalan — bagian
   * yang sudah selesai atau belum dimulai tidak disentuh, dan permintaan kedua
   * tidak berakibat apa pun. Aturan urutan (`bolehMulaiBagianCfit()`) tidak
   * dilonggarkan sama sekali: memulai bagian berikutnya tetap lewat jalur biasa,
   * dan jalur itu membaca bagian ini sudah SELESAI.
   *
   * Menutup lebih awal memang hak kandidat (tombol Lanjut, 11 September 2026);
   * menutup lewat panggilan langsung ke API tidak memberi apa pun yang tidak
   * bisa diberikan tombol itu — sisa waktunya justru hangus.
   */
  if (tutup) {
    const berjalanIni = attempt.sections.find(
      (s) => s.bagian === nomor && s.deadlineAt.getTime() > sekarang.getTime(),
    );
    if (berjalanIni) {
      await prisma.attemptSection.update({
        where: { id: berjalanIni.id },
        data: { deadlineAt: sekarang },
      });
    }
    return NextResponse.json({
      ok: true,
      bagian: nomor,
      ditutup: berjalanIni !== undefined,
      sekarangServer: sekarang.toISOString(),
    });
  }

  /**
   * Hanya simulasi REKAM VIDEO — di simulasi SAMA PERSIS waktunya berjalan
   * seperti kandidat, jadi bagiannya ditutup persis seperti milik kandidat
   * (14 September 2026). Aturannya `simulasiRekamVideo()`.
   */
  const simulasi = simulasiRekamVideo(guard.session.simulasi, attempt.durationSeconds);

  /**
   * Menekan "Lanjut" menutup bagian yang sedang berjalan.
   *
   * DUA pemakainya, dan sebabnya berbeda:
   *
   *   simulasi → di sana tidak ada waktu yang berjalan, jadi bagiannya tidak
   *              akan pernah habis sendiri; tanpa tombol ini HRD terjebak di
   *              bagian pertama dan tiga video sisanya tidak bisa direkam.
   *   kandidat → sejak 11 September 2026, yang sudah selesai memeriksa
   *              jawabannya boleh maju tanpa menunggu sisa waktunya habis
   *              (keputusan HRD, sekalian dengan naskah instruksinya yang
   *              memang sudah menjanjikannya).
   *
   * Penutupannya dikerjakan DI SINI dengan memajukan batasnya ke sekarang —
   * sengaja begitu, bukan dengan melonggarkan `bolehMulaiBagianCfit()`. Aturan
   * itu yang menjaga kandidat tidak membuka dua bagian sekaligus di dua tab,
   * dan ia tetap berlaku apa adanya sesudah baris ini. Yang berubah cuma
   * keadaannya — bagian sebelumnya benar-benar sudah selesai saat aturannya
   * dibaca.
   *
   * **Sisa waktunya HANGUS, dan bagian itu tertutup selamanya.** Itu memang
   * artinya maju lebih awal, dan layar mengatakannya sebelum tombolnya ditekan.
   *
   * Hanya bagian yang nomornya LEBIH KECIL yang ditutup. Tanpa syarat itu,
   * memuat ulang halaman di tengah bagian akan menutup bagian itu sendiri.
   */
  if (simulasi || lanjut) {
    const berjalanSebelumnya = attempt.sections.filter(
      (s) => s.bagian < nomor && s.deadlineAt.getTime() > sekarang.getTime(),
    );
    if (berjalanSebelumnya.length > 0) {
      await prisma.attemptSection.updateMany({
        where: { id: { in: berjalanSebelumnya.map((s) => s.id) } },
        data: { deadlineAt: sekarang },
      });
      for (const s of berjalanSebelumnya) s.deadlineAt = sekarang;
    }
  }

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
  /**
   * Batasnya. Di simulasi dibuat sangat jauh — tidak ada waktu yang berjalan di
   * sana, dan bagian yang menutup sendiri di tengah perekaman memaksa videonya
   * diulang dari awal.
   *
   * `durationSeconds` pada barisnya TETAP lamanya yang sebenarnya, bukan angka
   * simulasi: kolom itu menjawab "bagian ini berapa lama", dan jawabannya tidak
   * berubah hanya karena yang mengerjakan HRD.
   */
  const batasPada = new Date(
    sekarang.getTime() + (simulasi ? DURASI_SIMULASI_DETIK : detik) * 1000,
  );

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
