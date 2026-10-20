import { Prisma, ResultStatus, ReviewAction } from '@prisma/client';
import { prisma } from './prisma';
import { calculateAttemptResult } from './scoring/run';
import { cariDefinisiNorma } from './norma-simpan';
import type { KodeNorma } from './norma';

/**
 * Menghitung ulang hasil dari jawaban mentah — HANYA SERVER. Satu jalan untuk
 * tombol "Hitung ulang" di halaman hasil DAN hitung ulang massal setelah norma
 * diganti (Tahap H5). Snapshot hasil sebelumnya disimpan di `review_logs`
 * supaya angka lama tidak hilang.
 *
 * Yang dihitung ulang selalu memakai norma AKTIF dan rumus yang berlaku
 * sekarang (`calculateAttemptResult()`) — itu sebabnya jalur massal
 * MELEWATI hasil yang dihitung dengan rumus lain: menghitungnya ulang berarti
 * memindahkan hasil Kraepelin v2 ke rumus v3 tanpa ada yang memutuskannya.
 */
export async function hitungUlangHasil(resultId: string, reviewerId: string) {
  const before = await prisma.testResult.findUnique({
    where: { id: resultId },
    include: { scores: true },
  });
  if (!before) return null;

  const updated = await calculateAttemptResult(before.testAttemptId);

  await prisma.reviewLog.create({
    data: {
      testResultId: before.id,
      reviewerId,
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
  return updated;
}

/**
 * Hasil yang IKUT hitung ulang massal: milik test itu, bukan simulasi, dihitung
 * dengan rumus yang berlaku sekarang, dan belum memakai norma aktif.
 */
function saringan(defId: string, formulaVersion: string, aktifId: string): Prisma.TestResultWhereInput {
  return {
    testAttempt: { testDefinitionId: defId, testSession: { simulasi: false } },
    formulaVersion,
    OR: [{ normTableId: null }, { normTableId: { not: aktifId } }],
  };
}

export type RingkasHitungUlang = {
  normaAktifId: string | null;
  /** Yang akan dihitung ulang. */
  sisa: number;
  /** Belum memakai norma aktif, tapi dihitung dengan rumus lain — dilewati. */
  rumusLain: number;
  /** Seluruh hasil berumus sekarang — perkiraan yang ikut dihitung ulang SETELAH versi baru disimpan. */
  semuaRumusIni: number;
  formulaVersion: string | null;
};

export async function ringkasHitungUlang(kode: KodeNorma): Promise<RingkasHitungUlang> {
  const def = await cariDefinisiNorma(kode);
  if (!def) return { normaAktifId: null, sisa: 0, rumusLain: 0, semuaRumusIni: 0, formulaVersion: null };
  const aktif = await prisma.normTable.findFirst({
    where: { testDefinitionId: def.id, isActive: true },
    orderBy: [{ version: 'desc' }],
    select: { id: true },
  });
  const milikTes = { testDefinitionId: def.id, testSession: { simulasi: false } };
  const semuaRumusIni = await prisma.testResult.count({
    where: { testAttempt: milikTes, formulaVersion: def.formulaVersion },
  });
  if (!aktif) return { normaAktifId: null, sisa: 0, rumusLain: 0, semuaRumusIni, formulaVersion: def.formulaVersion };
  const [sisa, rumusLain] = await Promise.all([
    prisma.testResult.count({ where: saringan(def.id, def.formulaVersion, aktif.id) }),
    prisma.testResult.count({
      where: {
        testAttempt: { testDefinitionId: def.id, testSession: { simulasi: false } },
        formulaVersion: { not: def.formulaVersion },
        OR: [{ normTableId: null }, { normTableId: { not: aktif.id } }],
      },
    }),
  ]);
  return { normaAktifId: aktif.id, sisa, rumusLain, semuaRumusIni, formulaVersion: def.formulaVersion };
}

/** Berapa hasil per panggilan — function Vercel Hobby berumur pendek. */
export const BATCH_HITUNG_ULANG = 10;

/**
 * Satu putaran hitung ulang massal. Bisa dilanjutkan: yang sudah dihitung
 * ulang memakai norma aktif dan keluar sendiri dari saringan, dan `setelahId`
 * memastikan yang GAGAL dalam satu putaran berjalan tidak diulang terus.
 * Kalau halaman ditutup di tengah, menekan "Lanjutkan" mengambil sisanya.
 */
export async function hitungUlangBatch(
  kode: KodeNorma,
  olehId: string,
  setelahId: string | null,
): Promise<{ diproses: number; gagal: string[]; setelahId: string | null; selesai: boolean }> {
  const def = await cariDefinisiNorma(kode);
  if (!def) return { diproses: 0, gagal: [], setelahId, selesai: true };
  const aktif = await prisma.normTable.findFirst({
    where: { testDefinitionId: def.id, isActive: true },
    orderBy: [{ version: 'desc' }],
    select: { id: true },
  });
  if (!aktif) return { diproses: 0, gagal: [], setelahId, selesai: true };

  const baris = await prisma.testResult.findMany({
    where: { ...saringan(def.id, def.formulaVersion, aktif.id), ...(setelahId ? { id: { gt: setelahId } } : {}) },
    orderBy: { id: 'asc' },
    take: BATCH_HITUNG_ULANG,
    select: { id: true, testAttempt: { select: { testSession: { select: { candidate: { select: { fullName: true } } } } } } },
  });

  const gagal: string[] = [];
  for (const b of baris) {
    const nama = b.testAttempt.testSession.candidate?.fullName ?? '(tanpa nama)';
    try {
      const hasil = await hitungUlangHasil(b.id, olehId);
      if (!hasil || hasil.status === ResultStatus.CALCULATION_FAILED) gagal.push(nama);
    } catch (e) {
      console.warn(`[hitung-ulang] ${b.id}: ${e instanceof Error ? e.message : e}`);
      gagal.push(nama);
    }
  }
  return {
    diproses: baris.length,
    gagal,
    setelahId: baris.length > 0 ? baris[baris.length - 1].id : setelahId,
    selesai: baris.length < BATCH_HITUNG_ULANG,
  };
}
