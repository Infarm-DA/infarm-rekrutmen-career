import { NextResponse } from 'next/server';
import { Prisma, ReviewAction } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { calculateAttemptResult } from '@/lib/scoring/run';

/**
 * Menghitung ulang hasil dari jawaban mentah — mungkin karena norma diperbarui
 * atau formula diperbaiki. Snapshot hasil sebelumnya disimpan di review_logs
 * supaya angka lama tidak hilang.
 */
export async function POST(_req: Request, { params }: { params: { resultId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const before = await prisma.testResult.findUnique({
    where: { id: params.resultId },
    include: { scores: true },
  });
  if (!before) return NextResponse.json({ message: 'Hasil tidak ditemukan.' }, { status: 404 });

  const updated = await calculateAttemptResult(before.testAttemptId);

  await prisma.reviewLog.create({
    data: {
      testResultId: before.id,
      reviewerId: user.id,
      action: ReviewAction.RECALCULATED,
      previousStatus: before.status,
      newStatus: updated.status,
      snapshot: {
        summary: before.summary,
        formulaVersion: before.formulaVersion,
        normTableId: before.normTableId,
        calculationRun: before.calculationRun,
        scores: before.scores.map((s) => ({
          dimension: s.dimension,
          scoreSet: s.scoreSet,
          rawScore: s.rawScore,
          category: s.category,
        })),
      } as Prisma.InputJsonValue,
    },
  });

  return NextResponse.json({ ok: true, status: updated.status, error: updated.errorMessage });
}
