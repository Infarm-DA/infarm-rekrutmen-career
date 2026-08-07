import { NextResponse } from 'next/server';
import { TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { assertAttemptOpen, resolveCandidateSession, timeState } from '@/lib/candidate-session';
import {
  answerPayloadSchema,
  belbinAnswerSchema,
  discAnswerSchema,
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
    include: { testDefinition: { select: { type: true } } },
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
