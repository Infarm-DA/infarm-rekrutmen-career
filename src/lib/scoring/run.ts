import { Prisma, ResultStatus } from '@prisma/client';
import { prisma } from '../prisma';
import { getScoringEngine } from './registry';
import { loadActiveNorm, loadNormById } from './norms';
import { terapkanSoalAcak } from '../kraepelin-soal';
import type { ScoringInput } from './types';

/**
 * Menjalankan scoring untuk satu attempt dan menyimpan hasilnya.
 * Engine-agnostic: sama untuk DISC, Holland, maupun PAPI nanti.
 *
 * Dipisah dari submit kandidat SECARA SENGAJA — jawaban mentah sudah aman
 * tersimpan, jadi fungsi ini boleh gagal, diulang, atau dijalankan ulang
 * dengan formula/norma baru tanpa risiko kehilangan data.
 *
 * `opsi` (H7b, 21 Oktober 2026 — temuan I1) hanya untuk "Hitung ulang" per
 * hasil oleh admin: versi norma yang DIPILIH tegas, dan rumus yang dipakai hasil
 * itu sendiri — supaya hasil tidak pernah pindah rumus diam-diam. TANPA opsi
 * perilakunya sama persis seperti sebelumnya: norma aktif dan rumus yang
 * berlaku (perhitungan pertama, `recalculateQuietly()`, hitung ulang norma).
 * Kecocokan norma dengan test-nya diperiksa PEMANGGIL.
 */
export async function calculateAttemptResult(
  attemptId: string,
  opsi: { normTableId?: string; formulaVersion?: string } = {},
) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: {
      testDefinition: {
        include: {
          items: {
            where: { isActive: true },
            orderBy: { itemNumber: 'asc' },
            include: { options: { orderBy: { displayOrder: 'asc' } } },
          },
          profileRules: { orderBy: { ruleNumber: 'asc' } },
          profiles: { orderBy: { profileNumber: 'asc' } },
          dimensions: { orderBy: { sortOrder: 'asc' } },
        },
      },
      responses: { orderBy: { itemNumber: 'asc' } },
      result: true,
    },
  });

  const def = attempt.testDefinition;
  const norm = opsi.normTableId ? await loadNormById(opsi.normTableId) : await loadActiveNorm(def.id);
  if (opsi.normTableId && !norm) throw new Error('Versi norma yang dipilih tidak ditemukan.');
  const rumus = opsi.formulaVersion ?? def.formulaVersion;

  /**
   * Soal yang BENAR-BENAR dilihat kandidat.
   *
   * Untuk test yang soalnya diacak per kandidat (Kraepelin bentuk kotak),
   * `TestItem.payload` cuma cadangan — kotak yang sesungguhnya disusun dari
   * `attempt.soalSeed`. Fungsinya sama persis dengan yang dipakai halaman
   * pengerjaan; kalau di sini disusun sendiri, kandidat mengerjakan kotak yang
   * berbeda dari yang dinilai, dan itu tidak memunculkan error — hanya skor
   * yang salah untuk semua orang.
   *
   * Benih `null` berarti pakai payload apa adanya: seluruh test lain, dan
   * attempt lama yang dikerjakan sebelum pengacakan ada.
   */
  const items = terapkanSoalAcak(def.items, attempt.soalSeed);

  const input: ScoringInput = {
    items: items.map((item) => ({
      id: item.id,
      itemNumber: item.itemNumber,
      payload: item.payload,
      options: item.options.map((o) => ({
        id: o.id,
        optionKey: o.optionKey,
        dimension: o.dimension,
        statement: o.statement,
        weight: o.weight,
        scoreSets: o.scoreSets,
      })),
    })),
    responses: attempt.responses.map((r) => ({
      testItemId: r.testItemId,
      itemNumber: r.itemNumber,
      answer: r.answer,
      isLate: r.isLate,
      answeredAt: r.answeredAt,
    })),
    config: (def.config as Record<string, unknown> | null) ?? null,
    // Kraepelin v3 menurunkan jumlah aba-aba dari LAMANYA pengerjaan, dan
    // lamanya itu hanya bisa dihitung kalau titik mulainya ikut diberikan.
    mulaiPada: attempt.startedAt,
    norm,
    profileRules: def.profileRules.map((r) => ({
      ruleNumber: r.ruleNumber,
      expression: r.expression,
    })),
    dimensionRefs: def.dimensions.map((d) => ({
      dimension: d.dimension,
      name: d.name,
      strengths: d.strengths,
      weaknesses: d.weaknesses,
      groupLabel: d.groupLabel,
      description: d.description,
      lowMeaning: d.lowMeaning,
      highMeaning: d.highMeaning,
      sortOrder: d.sortOrder,
    })),
    profiles: def.profiles.map((p) => ({
      profileNumber: p.profileNumber,
      discCode: p.discCode,
      personality: p.personality,
      details: p.details,
      professions: p.professions,
      description: p.description,
    })),
  };

  const previousRun = attempt.result?.calculationRun ?? 0;

  try {
    const engine = getScoringEngine(def.scoringMethod, rumus);
    const out = engine(input);

    return await prisma.$transaction(async (tx) => {
      const result = await tx.testResult.upsert({
        where: { testAttemptId: attemptId },
        create: {
          testAttemptId: attemptId,
          status: ResultStatus.CALCULATED,
          formulaVersion: rumus,
          itemVersion: def.version,
          normTableId: norm?.normTableId ?? null,
          summary: out.summary as Prisma.InputJsonValue,
          calculationSteps: out.calculationSteps as unknown as Prisma.InputJsonValue,
          warnings: out.warnings as unknown as Prisma.InputJsonValue,
          calculatedAt: new Date(),
          calculationRun: 1,
          errorMessage: null,
        },
        update: {
          // Status review tidak dinaikkan otomatis: hasil yang sudah
          // dikonfirmasi HRD lalu dihitung ulang kembali ke CALCULATED
          // supaya wajib direview lagi.
          status: ResultStatus.CALCULATED,
          formulaVersion: rumus,
          itemVersion: def.version,
          normTableId: norm?.normTableId ?? null,
          summary: out.summary as Prisma.InputJsonValue,
          calculationSteps: out.calculationSteps as unknown as Prisma.InputJsonValue,
          warnings: out.warnings as unknown as Prisma.InputJsonValue,
          calculatedAt: new Date(),
          calculationRun: previousRun + 1,
          errorMessage: null,
        },
      });

      // Skor & kontribusi selalu ditulis ulang penuh — keduanya turunan.
      await tx.testResultScore.deleteMany({ where: { testResultId: result.id } });
      await tx.resultScoreContribution.deleteMany({ where: { testResultId: result.id } });

      await tx.testResultScore.createMany({
        data: out.finalScores.map((s) => ({
          testResultId: result.id,
          dimension: s.dimension,
          scoreSet: s.scoreSet,
          rawScore: s.rawScore,
          normedScore: s.normedScore ?? null,
          percentile: s.percentile ?? null,
          category: s.category ?? null,
          categoryLabel: s.categoryLabel ?? null,
          normBandId: s.normBandId ?? null,
          rank: s.rank ?? null,
        })),
      });

      if (out.contributions.length > 0) {
        await tx.resultScoreContribution.createMany({
          data: out.contributions.map((c) => ({
            testResultId: result.id,
            itemNumber: c.itemNumber,
            testItemOptionId: c.testItemOptionId,
            dimension: c.dimension,
            scoreSet: c.scoreSet,
            selectionType: c.selectionType,
            value: c.value,
            statementSnapshot: c.statementSnapshot ?? null,
          })),
        });
      }

      return result;
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Perhitungan gagal.';
    return prisma.testResult.upsert({
      where: { testAttemptId: attemptId },
      create: {
        testAttemptId: attemptId,
        status: ResultStatus.CALCULATION_FAILED,
        formulaVersion: rumus,
        itemVersion: def.version,
        errorMessage: message,
      },
      update: {
        status: ResultStatus.CALCULATION_FAILED,
        errorMessage: message,
      },
    });
  }
}
