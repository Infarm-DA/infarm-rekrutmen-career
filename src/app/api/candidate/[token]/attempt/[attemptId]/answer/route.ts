import { NextResponse } from 'next/server';
import { ScoringMethod, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { assertAttemptOpen, resolveCandidateSession, timeState } from '@/lib/candidate-session';
import {
  answerPayloadSchema,
  belbinAnswerSchema,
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

export async function POST(
  req: Request,
  { params }: { params: { token: string; attemptId: string } },
) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  const inSession = guard.session.attempts.find((a) => a.id === params.attemptId);
  if (!inSession) return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });

  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: params.attemptId },
    // scoringMethod ikut dibaca karena dua bentuk Kraepelin memakai TestType
    // yang sama; yang membedakannya cuma metode scoringnya.
    include: { testDefinition: { select: { type: true, scoringMethod: true } } },
  });

  if (attempt.status !== 'IN_PROGRESS' || !attempt.deadlineAt) {
    return NextResponse.json(
      { message: 'Test tidak sedang berjalan.', code: 'CLOSED' },
      { status: 409 },
    );
  }

  const overdueMs = Date.now() - attempt.deadlineAt.getTime();
  if (overdueMs > GRACE_MS) {
    // Waktu habis menurut SERVER — tutup di sini, apa pun yang dikirim client.
    const closed = await assertAttemptOpen(params.attemptId);
    return NextResponse.json(
      { message: 'Waktu sudah habis.', code: 'TIME_UP', time: timeState(closed.attempt) },
      { status: 409 },
    );
  }

  const parsed = answerPayloadSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Payload tidak valid.' }, { status: 400 });
  }

  const item = await prisma.testItem.findUnique({
    where: { id: parsed.data.testItemId },
    include: { options: { select: { optionKey: true } } },
  });
  if (!item || item.testDefinitionId !== attempt.testDefinitionId) {
    return NextResponse.json({ message: 'Soal tidak dikenali.' }, { status: 400 });
  }

  let answer: unknown = parsed.data.answer;

  if (attempt.testDefinition.type === TestType.DISC) {
    const disc = discAnswerSchema.safeParse(answer);
    if (!disc.success) {
      return NextResponse.json(
        { message: disc.error.issues[0]?.message ?? 'Jawaban tidak valid.' },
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
      return NextResponse.json({ message: 'Jawaban tidak valid.' }, { status: 400 });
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

  await prisma.rawResponse.upsert({
    where: {
      testAttemptId_testItemId: { testAttemptId: attempt.id, testItemId: item.id },
    },
    create: {
      testAttemptId: attempt.id,
      testItemId: item.id,
      itemNumber: item.itemNumber,
      answer: answer as object,
      isLate: overdueMs > 0,
      timeSpentMs: parsed.data.timeSpentMs ?? null,
    },
    update: {
      answer: answer as object,
      answeredAt: new Date(),
      isLate: overdueMs > 0,
      timeSpentMs: parsed.data.timeSpentMs ?? null,
    },
  });

  return NextResponse.json({ ok: true, time: timeState(attempt) });
}
