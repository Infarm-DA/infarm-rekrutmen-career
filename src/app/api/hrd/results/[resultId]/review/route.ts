import { NextResponse } from 'next/server';
import { ResultStatus, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';

const bodySchema = z.object({
  action: z.enum(['CONFIRMED_CORRECT', 'FLAGGED_FOR_PSYCHOLOGIST', 'UNFLAGGED', 'COMMENT']),
  note: z.string().max(2000).optional(),
});

/** Aksi review HRD. Setiap aksi tercatat di review_logs (append-only). */
export async function POST(req: Request, props: { params: Promise<{ resultId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  }

  const result = await prisma.testResult.findUnique({ where: { id: params.resultId } });
  if (!result) return NextResponse.json({ message: 'Hasil tidak ditemukan.' }, { status: 404 });

  const nextStatus: Record<string, ResultStatus | null> = {
    CONFIRMED_CORRECT: ResultStatus.CONFIRMED,
    FLAGGED_FOR_PSYCHOLOGIST: ResultStatus.FLAGGED_FOR_PSYCHOLOGIST,
    UNFLAGGED: ResultStatus.CALCULATED,
    COMMENT: null,
  };
  const newStatus = nextStatus[parsed.data.action];

  await prisma.$transaction(async (tx) => {
    if (newStatus) {
      await tx.testResult.update({
        where: { id: result.id },
        data: { status: newStatus },
      });
    }
    await tx.reviewLog.create({
      data: {
        testResultId: result.id,
        testSessionId: null,
        reviewerId: user.id,
        action: parsed.data.action as ReviewAction,
        note: parsed.data.note || null,
        previousStatus: result.status,
        newStatus: newStatus ?? result.status,
      },
    });
  });

  return NextResponse.json({ ok: true, status: newStatus ?? result.status });
}
