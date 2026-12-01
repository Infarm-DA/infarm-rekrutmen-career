import { z } from 'zod';
import { pesanIsian } from '@/lib/galat-klien';
import { NextResponse } from 'next/server';
import { ScoringMethod, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { createHmac } from 'node:crypto';
import { env } from '@/lib/env';
import { buatTiket, LABEL_TIKET, periksaTiket } from '@/lib/tiket-jawaban';
import { HEADER_PERANGKAT } from '@/lib/perangkat-ganda';
import { periksaPerangkat } from '@/lib/perangkat-ganda-simpan';
import {
  assertAttemptOpen,
  recalculateQuietly,
  resolveCandidateSession,
  resolveSesiTiket,
  timeState,
} from '@/lib/candidate-session';
import { bacaBagianCfit, KELONGGARAN_BAGIAN_DETIK } from '@/lib/cfit';
import {
  answerPayloadSchema,
  belbinAnswerSchema,
  cfitAnswerSchema,
  discAnswerSchema,
  kraepelinAnswerSchema,
  kraepelinGridAnswerSchema,
  papiAnswerSchema,
  BELBIN_POINTS_PER_ITEM,
} from '@/lib/validation';

/**
 * Toleransi keterlambatan jaringan: jawaban yang tiba <=3 detik setelah deadline
 * tetap disimpan tapi ditandai isLate, sehingga scoring bisa memutuskan sendiri
 * dan HRD tetap melihat jejaknya. Lebih dari itu ditolak dan test ditutup.
 */
const GRACE_MS = 3_000;

/** Tes yang jawabannya boleh bertiket (`tiket-jawaban.ts`). Kraepelin tidak: K8a. */
const TIPE_BERTIKET = new Set<TestType>([TestType.PAPI_KOSTICK, TestType.DISC, TestType.BELBIN, TestType.CFIT]);

/** Kunci tiket, diturunkan dari CANDIDATE_TOKEN_SECRET dengan label tetap (pola `screening-token.ts`). */
let kunciTiketCache: Buffer | null = null;
function kunciTiket(): Buffer {
  kunciTiketCache ??= createHmac('sha256', env.CANDIDATE_TOKEN_SECRET).update(LABEL_TIKET).digest();
  return kunciTiketCache;
}

/**
 * Isi soal ini di server sudah SAMA dengan yang dikirim? Disertakan pada
 * penolakan TIME_UP/CLOSED supaya peramban tidak menghitung jawaban yang
 * ternyata sudah sampai (jawaban servernya saja yang hilang) sebagai "tidak
 * terkirim". Gagal membaca = `false` (arah salahnya: terhitung tidak terkirim).
 */
async function sudahTersimpan(attemptId: string, testItemId: string, jawaban: unknown): Promise<boolean> {
  try {
    const ada = await prisma.rawResponse.findUnique({
      where: { testAttemptId_testItemId: { testAttemptId: attemptId, testItemId } },
      select: { answer: true },
    });
    return ada !== null && JSON.stringify(ada.answer) === JSON.stringify(jawaban);
  } catch {
    return false;
  }
}

export async function POST(
  req: Request,
  props: { params: Promise<{ token: string; attemptId: string }> }
) {
  const params = await props.params;
  // Jam TIBA permintaan ini — dasar `isLate`, `answeredAt`, dan tiket (17 November 2026).
  const tibaMs = Date.now();

  // Badan dibaca LEBIH DULU (17 November 2026): tiket di dalamnya menentukan
  // apakah attempt yang sudah tertutup karena waktu masih boleh menerima jawaban ini.
  const parsed = answerPayloadSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Payload tidak valid.' }, { status: 400 });
  }

  const guard = parsed.data.tiket ? await resolveSesiTiket(params.token) : await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  const inSession = guard.session.attempts.find((a) => a.id === params.attemptId);
  if (!inSession) return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });

  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: params.attemptId },
    // scoringMethod ikut dibaca karena dua bentuk Kraepelin memakai TestType
    // yang sama; yang membedakannya cuma metode scoringnya.
    // config ikut dibaca karena CFIT perlu tahu soal ini milik bagian mana, untuk
    // menolak jawaban atas bagian yang belum dimulai atau waktunya sudah lewat.
    include: { testDefinition: { select: { type: true, scoringMethod: true, config: true } } },
  });

  /**
   * Tiket (K05, 17 November 2026): hanya PAPI, DISC, Belbin, CFIT — Kraepelin
   * kotak sudah punya batas luar 11 menit (K8a). Sah = jawaban yang SAMA sudah
   * pernah tiba di server sebelum batas + 3 detik, lalu gagal disimpan.
   */
  const bolehTiket = TIPE_BERTIKET.has(attempt.testDefinition.type);
  const tiket =
    parsed.data.tiket && bolehTiket && attempt.deadlineAt
      ? periksaTiket(
          kunciTiket(),
          parsed.data.tiket,
          { attemptId: attempt.id, testItemId: parsed.data.testItemId, jawaban: parsed.data.answer },
          { sekarangMs: tibaMs, batasMs: attempt.deadlineAt.getTime(), kelonggaranTibaMs: GRACE_MS },
        )
      : null;
  const tiketSah = tiket?.sah === true ? tiket : null;
  /** Jam yang dicatat untuk jawaban ini: jam tiba PERTAMA kalau bertiket. */
  const jamJawab = tiketSah ? tiketSah.tibaMs : tibaMs;
  /** Attempt yang ditutup karena WAKTU (bukan oleh kandidat) masih menerima jawaban bertiket. */
  const tertutupWaktu = attempt.status === 'AUTO_SUBMITTED' || attempt.status === 'EXPIRED';

  if (!attempt.deadlineAt || (attempt.status !== 'IN_PROGRESS' && !(tiketSah && tertutupWaktu))) {
    return NextResponse.json(
      {
        message: 'Test tidak sedang berjalan.',
        code: 'CLOSED',
        tersimpan: await sudahTersimpan(attempt.id, parsed.data.testItemId, parsed.data.answer),
      },
      { status: 409 },
    );
  }

  const overdueMs = jamJawab - attempt.deadlineAt.getTime();
  if (!tiketSah && tibaMs - attempt.deadlineAt.getTime() > GRACE_MS) {
    // Waktu habis menurut SERVER — tutup di sini, apa pun yang dikirim client.
    const closed = await assertAttemptOpen(params.attemptId);
    return NextResponse.json(
      {
        message: 'Waktu sudah habis.',
        code: 'TIME_UP',
        time: timeState(closed.attempt),
        tersimpan: await sudahTersimpan(attempt.id, parsed.data.testItemId, parsed.data.answer),
      },
      { status: 409 },
    );
  }

  /**
   * A7 (uji manual 20 November 2026): attempt ini juga dikerjakan dari tab /
   * perangkat lain? Jawabannya TETAP disimpan — yang ditambahkan cuma tanda
   * `perangkatLain` di jawaban (kandidat diperingatkan) dan catatan sekali untuk
   * HRD. Tanpa id (halaman lama) tidak pernah terhitung. Dijalankan serentak
   * dengan penyimpanan; sesudah jawaban pertama ia tidak menambah kueri.
   */
  const perangkatLainP =
    attempt.status === 'IN_PROGRESS'
      ? periksaPerangkat(attempt.id, req.headers.get(HEADER_PERANGKAT), guard.session.simulasi)
      : Promise.resolve(false);
  const tandaPerangkat = async () => ((await perangkatLainP) ? { perangkatLain: true } : {});

  const item = await prisma.testItem.findUnique({
    where: { id: parsed.data.testItemId },
    include: { options: { select: { optionKey: true } } },
  });
  // Soal nonaktif tidak pernah tampil di layar (halaman tes menyaring `isActive`),
  // jadi jawaban atasnya hanya bisa datang dari panggilan langsung.
  if (!item || item.testDefinitionId !== attempt.testDefinitionId || !item.isActive) {
    return NextResponse.json({ message: 'Soal tidak dikenali.' }, { status: 400 });
  }

  let answer: unknown = parsed.data.answer;

  if (attempt.testDefinition.type === TestType.DISC) {
    const disc = discAnswerSchema.safeParse(answer);
    if (!disc.success) {
      return NextResponse.json(
        { message: pesanIsian(disc.error, 'Jawaban tidak valid.', z.defaultErrorMap) },
        { status: 400 },
      );
    }
    const keys = new Set(item.options.map((o) => o.optionKey));
    for (const value of [disc.data.most, disc.data.least]) {
      if (value !== null && !keys.has(value)) {
        return NextResponse.json({ message: 'Pilihan tidak dikenali.' }, { status: 400 });
      }
    }
    answer = disc.data;
  }

  if (attempt.testDefinition.type === TestType.BELBIN) {
    const belbin = belbinAnswerSchema.safeParse(answer);
    if (!belbin.success) {
      // Pesan aplikasi (berawalan "Jawaban …") diteruskan apa adanya; pesan
      // bawaan zod (bahasa Inggris) tetap jadi kalimat umum.
      const pesan = belbin.error.issues.find((i) => i.message.startsWith('Jawaban'))?.message;
      return NextResponse.json({ message: pesan ?? 'Jawaban tidak valid.' }, { status: 400 });
    }

    const keys = new Set(item.options.map((o) => o.optionKey));
    let total = 0;
    for (const [optionKey, points] of Object.entries(belbin.data.allocations)) {
      if (!keys.has(optionKey)) {
        return NextResponse.json({ message: 'Pilihan tidak dikenali.' }, { status: 400 });
      }
      total += points;
    }

    // Pembagian yang belum genap tetap disimpan supaya jawaban kandidat tidak
    // hilang saat berpindah soal; yang ditolak hanya yang MELEBIHI batas.
    if (total > BELBIN_POINTS_PER_ITEM) {
      return NextResponse.json(
        { message: `Total poin ${total}, maksimal ${BELBIN_POINTS_PER_ITEM} per soal.` },
        { status: 400 },
      );
    }

    // Nilai nol tidak perlu disimpan — mengecilkan data dan memudahkan dibaca.
    answer = {
      allocations: Object.fromEntries(
        Object.entries(belbin.data.allocations).filter(([, v]) => v > 0),
      ),
    };
  }

  if (attempt.testDefinition.type === TestType.PAPI_KOSTICK) {
    const papi = papiAnswerSchema.safeParse(answer);
    if (!papi.success) {
      return NextResponse.json({ message: 'Jawaban tidak valid.' }, { status: 400 });
    }
    const keys = new Set(item.options.map((o) => o.optionKey));
    if (papi.data.choice !== null && !keys.has(papi.data.choice)) {
      return NextResponse.json({ message: 'Pilihan tidak dikenali.' }, { status: 400 });
    }
    answer = papi.data;
  }

  if (attempt.testDefinition.type === TestType.CFIT) {
    const cfit = cfitAnswerSchema.safeParse(answer);
    if (!cfit.success) {
      return NextResponse.json({ message: 'Jawaban tidak valid.' }, { status: 400 });
    }

    /**
     * BATAS BAGIAN DIJAGA DI SERVER, bukan hanya di layar.
     *
     * Runner-nya memang menyembunyikan bagian yang sudah lewat, tapi itu
     * penjagaan di browser — dan browser milik kandidat. Tanpa pemeriksaan di
     * sini, siapa pun yang membuka alat pengembang bisa mengerjakan seluruh 50
     * soal tanpa batas waktu sama sekali.
     *
     * Bedanya dengan tes lain di aplikasi ini penting: skor DISC/Belbin/PAPI
     * ipsatif, jadi waktu berlebih tidak membuat siapa pun "lebih baik" dari
     * orang lain. IQ CFIT justru dibuat untuk dibandingkan antar orang, dan
     * waktu tambahan langsung menaikkan angkanya.
     *
     * Batasnya dibaca dari `attempt_sections` — dicatat server saat kandidat
     * menekan "Mulai bagian ini", BUKAN dihitung dari waktu mulai attempt. Sejak
     * tiap bagian punya video instruksinya sendiri, jeda antar bagian tidak
     * ditentukan siapa pun kecuali kandidatnya, jadi tidak ada jendela tetap yang
     * bisa dihitung.
     */
    const bagianSoal = (item.payload as { bagian?: number } | null)?.bagian;
    const punyaBagian = bacaBagianCfit(attempt.testDefinition.config).length > 0;

    /**
     * Soal tanpa nomor bagian pada test BERBAGIAN ditolak (21 Oktober 2026).
     * Sebelumnya ia melewati seluruh pemeriksaan di bawah — satu-satunya soal
     * yang bisa dijawab tanpa batas waktu bagian mana pun. Kedua importer CFIT
     * selalu menulis `payload.bagian`, jadi soal seperti itu cacat data.
     */
    if (punyaBagian && typeof bagianSoal !== 'number') {
      return NextResponse.json({ message: 'Soal tidak dikenali.' }, { status: 400 });
    }

    if (punyaBagian && typeof bagianSoal === 'number') {
      const baris = await prisma.attemptSection.findUnique({
        where: { testAttemptId_bagian: { testAttemptId: attempt.id, bagian: bagianSoal } },
        select: { deadlineAt: true, startedAt: true, durationSeconds: true },
      });

      /**
       * Belum ada barisnya = bagiannya belum pernah dimulai. Jawabannya ditolak,
       * bukan disimpan: soal bagian 3 yang dijawab sebelum bagian 3 dimulai
       * berarti kandidat menemukan cara melihat soalnya lebih dulu.
       */
      if (!baris) {
        return NextResponse.json(
          {
            message: `Bagian ${bagianSoal} belum dimulai.`,
            code: 'BAGIAN_BELUM_MULAI',
          },
          { status: 409 },
        );
      }

      /**
       * Yang diperiksa batas ATAS-nya, beserta kelonggaran jaringan. Batas
       * bawahnya tidak perlu: barisnya baru ada setelah bagiannya dimulai, jadi
       * "terlalu awal" tidak mungkin terjadi.
       */
      // Dihitung dari jam TIBA (17 November 2026): jawaban bertiket dinilai pada
      // saat ia pertama sampai — tiketnya hanya terbit kalau pemeriksaan ini lolos saat itu.
      const lewatDetik = (jamJawab - baris.deadlineAt.getTime()) / 1000;
      /**
       * BUG-032: bagian yang DITUTUP kandidat sendiri (Lanjut / Kirim, batasnya
       * dimajukan ke jam tutup) tidak mendapat kelonggaran jaringan — dulu
       * selama 10 detik ia masih bisa diubah lewat API sementara layar sudah di
       * video bagian berikutnya. Dikenali tanpa kolom baru: batasnya lebih awal
       * daripada mulai + lamanya. Jawaban yang masih di jalan saat Lanjut
       * ditekan ditunggu runner lebih dulu.
       */
      const ditutupAwal = baris.deadlineAt.getTime() < baris.startedAt.getTime() + baris.durationSeconds * 1000 - 1_000;
      if (lewatDetik > (ditutupAwal ? 0 : KELONGGARAN_BAGIAN_DETIK)) {
        return NextResponse.json(
          {
            message: `Waktu bagian ${bagianSoal} sudah habis, jawabannya tidak bisa diubah.`,
            code: 'BAGIAN_LEWAT',
          },
          { status: 409 },
        );
      }
    }

    /**
     * Hurufnya harus ada pada SOAL ITU, bukan sekadar berupa huruf.
     *
     * Jumlah pilihan CFIT berbeda antar bagian: bagian 1 dan 3 punya enam, bagian
     * 2 dan 4 punya lima. Kalau yang diperiksa hanya "satu huruf A-Z", jawaban
     * "F" pada soal berpilihan lima akan tersimpan, lalu dihitung SALAH oleh
     * engine — dan yang tampak adalah kandidat yang menjawab keliru, padahal
     * pilihan itu tidak pernah ada di layarnya.
     */
    /**
     * Jawabannya bisa satu huruf atau beberapa — bagian klasifikasi meminta dua
     * (2 September 2026). Yang diperiksa sama untuk keduanya, dan yang kembar
     * ditolak: dua kali huruf yang sama bukan dua jawaban, dan kalau dibiarkan
     * ia lolos sebagai "sudah memilih dua".
     */
    const dipilih =
      cfit.data.pilihan === null
        ? []
        : Array.isArray(cfit.data.pilihan)
          ? cfit.data.pilihan
          : [cfit.data.pilihan];

    if (dipilih.length > 0) {
      const keys = new Set(item.options.map((o) => o.optionKey));
      for (const huruf of dipilih) {
        if (!keys.has(huruf)) {
          return NextResponse.json({ message: 'Pilihan tidak dikenali.' }, { status: 400 });
        }
      }
      if (new Set(dipilih).size !== dipilih.length) {
        return NextResponse.json({ message: 'Ada pilihan yang dikirim dua kali.' }, { status: 400 });
      }
      if (dipilih.length > item.options.length) {
        return NextResponse.json(
          { message: 'Pilihan lebih banyak daripada yang ada pada soal ini.' },
          { status: 400 },
        );
      }
    }
    answer = cfit.data;
  }

  if (
    attempt.testDefinition.type === TestType.KRAEPELIN &&
    attempt.testDefinition.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY
  ) {
    const grid = kraepelinGridAnswerSchema.safeParse(answer);
    if (!grid.success) {
      return NextResponse.json({ message: 'Jawaban tidak valid.' }, { status: 400 });
    }

    /**
     * Soal tanpa kotak angka berarti bank soal dan runner tidak sepaham.
     * Ditolak sekarang, bukan dibiarkan lewat lalu jadi skor yang ganjil
     * berbulan-bulan kemudian.
     */
    const kotak = (item.payload as { kotak?: unknown } | null)?.kotak;
    if (!Array.isArray(kotak) || kotak.length === 0) {
      return NextResponse.json({ message: 'Soal ini tidak punya kotak angka.' }, { status: 400 });
    }

    /**
     * JAWABAN YANG SUDAH TERSIMPAN TIDAK BISA DIUBAH (14 September 2026).
     *
     * Keputusan HRD, bersama naskah petunjuknya: "Jawaban yang telah dipilih
     * tidak dapat diubah, dan Anda tidak dapat kembali ke soal sebelumnya."
     * Tombol "← Soal sebelumnya" di layar ikut dibuang — tapi layar bukan yang
     * menjaga: tanpa baris ini satu panggilan langsung ke API masih bisa
     * mengganti jawaban yang sudah terkunci, termasuk menghapus penanda PINDAH
     * yang ikut mengoreksi kedua skalanya.
     *
     * Kiriman yang ISINYA SAMA tetap diterima. Permintaan yang terkirim dua kali
     * karena jaringan tersendat bukan pengubahan jawaban, dan menolaknya cuma
     * membuat kandidat mengira jawabannya gagal tersimpan.
     *
     * Kodenya tersendiri supaya bisa dibedakan saat menelusuri. Runner diam
     * saja atas 409 yang kodenya tidak dikenalnya, jadi kandidat tidak melihat
     * pesan apa pun — memang tidak ada yang bisa ia lakukan di situ.
     */
    const lamaTersimpan = await prisma.rawResponse.findUnique({
      where: { testAttemptId_testItemId: { testAttemptId: attempt.id, testItemId: item.id } },
      select: { answer: true },
    });
    if (lamaTersimpan && JSON.stringify(lamaTersimpan.answer) !== JSON.stringify(grid.data)) {
      return NextResponse.json(
        { message: 'Jawaban soal ini sudah tersimpan dan tidak dapat diubah.', code: 'JAWABAN_TERKUNCI', ...(await tandaPerangkat()) },
        { status: 409 },
      );
    }
    /**
     * I14 (24 Oktober 2026): kiriman ulang yang isinya SAMA tidak menyentuh
     * apa pun. Lama pengerjaan v3 dihitung sampai jawaban TERAKHIR
     * (`answeredAt`), jadi menulis ulang jamnya — jaringan tersendat, tab
     * dimuat ulang — memperpanjang lamanya, menaikkan "seharusnya pindah", dan
     * bisa menurunkan Kecepatan & Ketelitian. Jawabannya sudah tersimpan;
     * yang dibalas cukup "ok".
     */
    if (lamaTersimpan) {
      return NextResponse.json({ ok: true, time: timeState(attempt), ...(await tandaPerangkat()) });
    }

    answer = grid.data;
  } else if (attempt.testDefinition.type === TestType.KRAEPELIN) {
    const kra = kraepelinAnswerSchema.safeParse(answer);
    if (!kra.success) {
      return NextResponse.json({ message: 'Jawaban tidak valid.' }, { status: 400 });
    }

    /**
     * Jawaban tidak boleh lebih banyak daripada penjumlahan yang tersedia di
     * kolomnya. Kolom sepanjang N angka hanya punya N-1 pasangan.
     *
     * Ditolak di sini, bukan dibiarkan lewat lalu dirapikan engine: kelebihan
     * jawaban berarti runner dan deret angkanya tidak sepaham, dan itu masalah
     * yang harus ketahuan sekarang — bukan berbulan-bulan kemudian lewat skor
     * yang ganjil.
     */
    const angka = (item.payload as { angka?: unknown } | null)?.angka;
    const tersedia = Array.isArray(angka) ? angka.length - 1 : 0;
    if (tersedia <= 0) {
      return NextResponse.json({ message: 'Kolom ini tidak punya deret angka.' }, { status: 400 });
    }
    if (kra.data.jawaban.length > tersedia) {
      return NextResponse.json(
        { message: `Kolom ${item.itemNumber} hanya punya ${tersedia} penjumlahan.` },
        { status: 400 },
      );
    }

    answer = kra.data;
  }

  /**
   * BUG-009 (audit 28 Oktober 2026): status di atas dibaca jauh sebelum baris
   * ini, dan `closeAttempt()` bisa menutup attempt di antaranya — jawaban lalu
   * tersimpan SESUDAH penutupan: tidak ikut dinilai, dan audit hitung ulang
   * membacanya sebagai TIDAK COCOK. Terbukti di staging 12/12.
   *
   * Penulisannya kini di belakang KUNCI baris attempt, dan statusnya dibaca
   * ulang di bawah kunci itu. `closeAttempt()` mengunci baris yang sama, jadi
   * keduanya bergiliran: yang satu selalu melihat hasil yang lain.
   */
  /**
   * Penyimpanan yang TAHAN (K05, 17 November 2026). Bawaan Prisma 5 untuk
   * transaksi interaktif 5 detik; semua jawaban satu attempt mengantre di kunci
   * yang sama, dan dari jaringan yang lambat transaksi di ujung antrean lewat
   * 5 detik (P2028) lalu jadi 500 mentah. Sekarang 10 detik, dan galatnya
   * dijawab 503 beserta TIKET (jaring terakhir, `tiket-jawaban.ts`).
   */
  let tertulis: 'TUTUP' | 'SAMA' | 'TERKUNCI' | 'URUTAN' | 'OK';
  let ditulisKeTertutup = false;
  try {
  tertulis = await prisma.$transaction(async (tx) => {
    /**
     * Batas tunggu KUNCI 8 dtk (17 November 2026). `timeout` transaksi Prisma
     * tidak menghentikan kueri yang sedang menunggu `FOR UPDATE` — uji K05 S2:
     * kunci 25 dtk, 503 baru tiba sesudah ±24,5 dtk. Dengan ini Postgres
     * sendiri menghentikannya (55P03 → `catch` di bawah → 503 + tiket). 8, bukan
     * 10: sisa kueri sesudah kunci + commit butuh ruang, dan galatnya tetap
     * terbaca sebagai galat kunci, bukan P2028. `SET LOCAL` = transaksi ini saja.
     */
    await tx.$executeRaw`SET LOCAL lock_timeout = '8s'`;
    const [kini] = await tx.$queryRaw<{ status: string }[]>`
      SELECT status::text AS status FROM test_attempts WHERE id = ${attempt.id} FOR UPDATE`;
    const tutupKarenaWaktu = kini?.status === 'AUTO_SUBMITTED' || kini?.status === 'EXPIRED';
    if (kini?.status !== 'IN_PROGRESS' && !(tiketSah && tutupKarenaWaktu)) return 'TUTUP' as const;
    if (kini?.status !== 'IN_PROGRESS') {
      // Jawaban bertiket ke attempt yang sudah ditutup karena waktu: ia kini
      // punya jawaban, jadi bukan lagi "habis tanpa jawaban".
      ditulisKeTertutup = true;
      if (kini?.status === 'EXPIRED') {
        await tx.testAttempt.update({ where: { id: attempt.id }, data: { status: 'AUTO_SUBMITTED' } });
      }
    }
    const gridKotak = attempt.testDefinition.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY;
    /**
     * BUG-022: "jawaban Kraepelin kotak tidak bisa diubah" dibaca ulang DI
     * BAWAH kunci. Pemeriksaan di atas (sebelum transaksi) cuma jalan cepat:
     * dua jawaban BERBEDA yang serentak sama-sama lolos di sana, lalu yang
     * terakhir menimpa — angka tertukar dengan penanda PINDAH. Dibaca sebelum
     * aturan urutan, supaya kiriman ulang yang sama tetap "ok", bukan
     * URUTAN_SOAL.
     */
    if (gridKotak) {
      const ada = await tx.rawResponse.findUnique({
        where: { testAttemptId_testItemId: { testAttemptId: attempt.id, testItemId: item.id } },
        select: { answer: true },
      });
      if (ada) return JSON.stringify(ada.answer) === JSON.stringify(answer) ? ('SAMA' as const) : ('TERKUNCI' as const);
    }
    /**
     * BUG-023 (keputusan pemilik 29 Oktober 2026): Kraepelin kotak hanya
     * menerima soal BERIKUTNYA — soal ke-n kalau tepat n−1 jawaban sudah
     * tersimpan. "Tidak bisa kembali / melompat" sebelumnya dijaga layar saja,
     * jadi panggilan langsung ke API bisa menjawab soal 130 lebih dulu lalu
     * mengirim. Dibaca DI BAWAH kunci yang sama dengan penulisannya. Hanya
     * attempt ber-`urutanDijaga` (dimulai sesudah fitur ini terbit).
     */
    if (attempt.urutanDijaga && gridKotak) {
      const sudah = await tx.rawResponse.count({ where: { testAttemptId: attempt.id } });
      if (item.itemNumber !== sudah + 1) return 'URUTAN' as const;
    }
    await tx.rawResponse.upsert({
      where: {
        testAttemptId_testItemId: { testAttemptId: attempt.id, testItemId: item.id },
      },
      create: {
        testAttemptId: attempt.id,
        testItemId: item.id,
        itemNumber: item.itemNumber,
        answer: answer as object,
        ...(tiketSah ? { answeredAt: new Date(jamJawab) } : {}),
        isLate: overdueMs > 0,
        timeSpentMs: parsed.data.timeSpentMs ?? null,
      },
      update: {
        answer: answer as object,
        answeredAt: tiketSah ? new Date(jamJawab) : new Date(),
        isLate: overdueMs > 0,
        timeSpentMs: parsed.data.timeSpentMs ?? null,
      },
    });
    return 'OK' as const;
  }, { maxWait: 5_000, timeout: 10_000 });
  } catch (galat) {
    console.error(`[answer] penyimpanan gagal untuk attempt ${attempt.id}:`, galat);
    return NextResponse.json(
      {
        message: 'Jawaban belum tersimpan. Dikirim ulang otomatis.',
        code: 'SIMPAN_GAGAL',
        // Tiket hanya untuk tes bertiket; jam tibanya jam tiba PERTAMA kalau
        // ini sudah ulangan bertiket, supaya kelonggarannya tidak bergeser.
        ...(bolehTiket
          ? {
              tiket: buatTiket(
                kunciTiket(),
                { attemptId: attempt.id, testItemId: parsed.data.testItemId, jawaban: parsed.data.answer },
                jamJawab,
              ),
            }
          : {}),
      },
      { status: 503 },
    );
  }
  if (tertulis === 'TUTUP') {
    return NextResponse.json(
      {
        message: 'Test tidak sedang berjalan.',
        code: 'CLOSED',
        tersimpan: await sudahTersimpan(attempt.id, parsed.data.testItemId, parsed.data.answer),
      },
      { status: 409 },
    );
  }
  // Attempt yang sudah dinilai: skornya dihitung ulang dengan jawaban yang
  // baru masuk (jalur yang sama dengan penutupan biasa; tidak pernah melempar).
  if (ditulisKeTertutup) await recalculateQuietly(attempt.id);
  if (tertulis === 'TERKUNCI') {
    return NextResponse.json(
      { message: 'Jawaban soal ini sudah tersimpan dan tidak dapat diubah.', code: 'JAWABAN_TERKUNCI', ...(await tandaPerangkat()) },
      { status: 409 },
    );
  }
  if (tertulis === 'URUTAN') {
    // Runner diam atas 409 yang kodenya tidak dikenalnya — sama dengan
    // JAWABAN_TERKUNCI; layar kandidat memang hanya maju satu soal.
    return NextResponse.json(
      { message: 'Soal harus dijawab berurutan.', code: 'URUTAN_SOAL' },
      { status: 409 },
    );
  }

  return NextResponse.json({ ok: true, time: timeState(attempt), ...(await tandaPerangkat()) });
}
