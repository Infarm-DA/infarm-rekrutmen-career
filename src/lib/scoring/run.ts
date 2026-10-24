import { Prisma, ResultStatus } from '@prisma/client';
import { prisma } from '../prisma';
import { getScoringEngine } from './registry';
import { loadActiveNorm, loadNormById } from './norms';
import { toLookup } from './norm-lookup';
import { terapkanSoalAcak } from '../kraepelin-soal';
import { keBand, type IsiNorma, type KodeNorma } from '../norma';
import { masukanEngine, type IsiTafsir } from '../tafsir';
import type { NormLookup, ScoringInput } from './types';

/**
 * Dari mana norma & tafsir satu perhitungan diambil. Tanpa satu pun = norma
 * aktif, tafsir aktif, rumus yang berlaku — perilaku sejak awal.
 *
 * Yang ber-`Draf` hanya untuk `hitungKering()` (pratinjau di halaman Norma &
 * tafsir dan kolom "versi terbaru" di halaman hasil): isi yang BELUM disimpan
 * sebagai versi, jadi hasilnya tidak pernah ditulis.
 */
export type SumberHitung = {
  normTableId?: string;
  formulaVersion?: string;
  /** Versi tafsir tersimpan. Hanya untuk hitung ulang yang memilih versi tegas. */
  tafsirVersiId?: string;
  normaDraf?: { kode: KodeNorma; isi: IsiNorma };
  tafsirDraf?: IsiTafsir;
  /**
   * Hitung TANPA norma — hanya untuk hitung ulang audit (M4) atas hasil yang
   * dulu tersimpan tanpa norma. Tanpa ini norma aktif dimuat, dan hasil yang
   * memang tidak punya norma terbaca berbeda hanya karena norma terbit sesudahnya.
   */
  tanpaNorma?: boolean;
};

/** Norma dari isi draf — `keBand()` + pencari aplikasi, jalur yang sama dengan `_norma-berkas`. */
function lookupDraf(kode: KodeNorma, isi: IsiNorma): NormLookup {
  return toLookup({
    id: 'draf',
    code: 'draf',
    name: 'Draf (belum disimpan)',
    version: 0,
    bands: keBand(kode, isi).map((b, i) => ({ ...b, id: `draf-${i}`, percentile: null })),
  });
}

/**
 * Versi tafsir untuk satu perhitungan: yang dipilih, atau yang aktif. `null`
 * kalau tes ini belum punya versi sama sekali (sebelum `tafsir:awal`) — engine
 * lalu membaca tabel lama, yang memang isi versi 1. Tidak pernah melempar
 * karena tabelnya belum ada: perhitungan kandidat tidak boleh gagal karena itu.
 */
async function tafsirUntuk(defId: string, sumber: SumberHitung): Promise<{ id: string | null; isi: IsiTafsir } | null> {
  if (sumber.tafsirDraf) return { id: null, isi: sumber.tafsirDraf };
  const v = await prisma.tafsirVersi
    .findFirst({
      where: sumber.tafsirVersiId ? { id: sumber.tafsirVersiId, testDefinitionId: defId } : { testDefinitionId: defId, aktif: true },
      select: { id: true, isi: true },
    })
    .catch(() => null);
  if (sumber.tafsirVersiId && !v) throw new Error('Versi tafsir yang dipilih tidak ditemukan.');
  return v ? { id: v.id, isi: v.isi as unknown as IsiTafsir } : null;
}

const ISI_DEFINISI = {
  items: {
    where: { isActive: true },
    orderBy: { itemNumber: 'asc' },
    include: { options: { orderBy: { displayOrder: 'asc' } } },
  },
  profileRules: { orderBy: { ruleNumber: 'asc' } },
  profiles: { orderBy: { profileNumber: 'asc' } },
  dimensions: { orderBy: { sortOrder: 'asc' } },
} satisfies Prisma.TestDefinitionInclude;
type DefinisiLengkap = Prisma.TestDefinitionGetPayload<{ include: typeof ISI_DEFINISI }>;
type AttemptUntukMasukan = Prisma.TestAttemptGetPayload<{ include: { responses: true } }>;

/** Norma, rumus, dan tafsir untuk satu definisi — sama bagi setiap attempt-nya. */
async function sumberUntuk(def: DefinisiLengkap, opsi: SumberHitung) {
  const norm = opsi.tanpaNorma
    ? null
    : opsi.normaDraf
    ? lookupDraf(opsi.normaDraf.kode, opsi.normaDraf.isi)
    : opsi.normTableId
      ? await loadNormById(opsi.normTableId)
      : await loadActiveNorm(def.id);
  if (opsi.normTableId && !norm) throw new Error('Versi norma yang dipilih tidak ditemukan.');
  const rumus = opsi.formulaVersion ?? def.formulaVersion;
  /**
   * Kalimat tafsir & aturan profil (1 November 2026): dari VERSI tafsir —
   * bentuknya sama persis dengan yang dulu disusun dari tabel, jadi `summary`
   * tidak berubah hanya karena sumbernya pindah. Tabel lama hanya dibaca kalau
   * tes ini belum punya versi sama sekali.
   */
  const tafsir = await tafsirUntuk(def.id, opsi);
  return { norm, rumus, tafsir };
}

/**
 * Masukan engine untuk satu attempt — dipakai perhitungan yang DISIMPAN
 * (`calculateAttemptResult`) dan yang tidak (`hitungKering`,
 * `hitungKeringBanyak`), supaya ketiganya tidak pernah berbeda cara membaca
 * soal, norma, dan tafsir.
 */
function masukanDari(
  def: DefinisiLengkap,
  attempt: Pick<AttemptUntukMasukan, 'soalSeed' | 'startedAt' | 'responses'>,
  norm: NormLookup | null,
  tafsir: { isi: IsiTafsir } | null,
): ScoringInput {
  const dariTafsir = tafsir ? masukanEngine(tafsir.isi) : null;
  const config = (def.config as Record<string, unknown> | null) ?? null;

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

  return {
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
    responses: [...attempt.responses]
      .sort((a, b) => a.itemNumber - b.itemNumber)
      .map((r) => ({
        testItemId: r.testItemId,
        itemNumber: r.itemNumber,
        answer: r.answer,
        isLate: r.isLate,
        answeredAt: r.answeredAt,
      })),
    // PAPI: deskripsi kelompok ikut tafsir berversi (dulu `config.groups`).
    config: dariTafsir?.groups ? { ...(config ?? {}), groups: dariTafsir.groups } : config,
    // Kraepelin v3 menurunkan jumlah aba-aba dari LAMANYA pengerjaan, dan
    // lamanya itu hanya bisa dihitung kalau titik mulainya ikut diberikan.
    mulaiPada: attempt.startedAt,
    norm,
    profileRules: dariTafsir?.profileRules ?? def.profileRules.map((r) => ({
      ruleNumber: r.ruleNumber,
      expression: r.expression,
    })),
    dimensionRefs: dariTafsir?.dimensionRefs ?? def.dimensions.map((d) => ({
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
    profiles: dariTafsir?.profiles ?? def.profiles.map((p) => ({
      profileNumber: p.profileNumber,
      discCode: p.discCode,
      personality: p.personality,
      details: p.details,
      professions: p.professions,
      description: p.description,
    })),
  };
}

async function susunMasukan(attemptId: string, opsi: SumberHitung) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: {
      testDefinition: { include: ISI_DEFINISI },
      responses: { orderBy: { itemNumber: 'asc' } },
      result: true,
    },
  });
  const def = attempt.testDefinition;
  const { norm, rumus, tafsir } = await sumberUntuk(def, opsi);
  return { attempt, def, norm, rumus, input: masukanDari(def, attempt, norm, tafsir), tafsir };
}

/**
 * Hitung kering untuk BANYAK attempt satu definisi sekaligus — pratinjau
 * "berapa hasil yang berubah" sebelum versi norma/tafsir disimpan. Definisi,
 * norma, dan tafsir dimuat sekali; jawaban seluruh attempt satu kueri.
 */
export async function hitungKeringBanyak(defId: string, attemptIds: readonly string[], opsi: SumberHitung = {}) {
  const def = await prisma.testDefinition.findUniqueOrThrow({ where: { id: defId }, include: ISI_DEFINISI });
  const { norm, rumus, tafsir } = await sumberUntuk(def, opsi);
  const engine = getScoringEngine(def.scoringMethod, rumus);
  const attempts = await prisma.testAttempt.findMany({
    where: { id: { in: [...attemptIds] }, testDefinitionId: defId },
    include: { responses: true },
  });
  const hasil = new Map<string, { summary: unknown; galat: string | null }>();
  for (const a of attempts) {
    try {
      hasil.set(a.id, { summary: engine(masukanDari(def, a, norm, tafsir)).summary, galat: null });
    } catch (e) {
      hasil.set(a.id, { summary: null, galat: e instanceof Error ? e.message : 'Perhitungan gagal.' });
    }
  }
  return { hasil, tafsir: tafsir?.isi ?? null };
}

/**
 * Menghitung TANPA menyimpan apa pun — pratinjau "lama vs baru" sebelum versi
 * norma/tafsir disimpan, dan kolom "versi terbaru" di halaman hasil. Mesin dan
 * masukannya sama persis dengan perhitungan yang disimpan.
 */
export async function hitungKering(attemptId: string, opsi: SumberHitung = {}) {
  const { def, norm, rumus, input, tafsir } = await susunMasukan(attemptId, opsi);
  const out = getScoringEngine(def.scoringMethod, rumus)(input);
  return {
    summary: out.summary,
    warnings: out.warnings,
    /** Skor per dimensi & keluaran per soal — dibaca hitung ulang audit (M4). */
    finalScores: out.finalScores,
    contributions: out.contributions,
    calculationSteps: out.calculationSteps,
    /**
     * Masukan engine apa adanya: soal yang BENAR-BENAR dinilai (kotak Kraepelin
     * dari benih) dan jawabannya. Hanya untuk server — benihnya tidak ikut.
     */
    masukan: input,
    normTableId: norm?.normTableId ?? null,
    tafsir: tafsir?.isi ?? null,
    tafsirVersiId: tafsir?.id ?? null,
  };
}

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
 * perilakunya sama persis seperti sebelumnya: norma aktif, tafsir aktif, dan
 * rumus yang berlaku (perhitungan pertama, `recalculateQuietly()`, hitung ulang
 * norma). Kecocokan norma dengan test-nya diperiksa PEMANGGIL.
 */
export async function calculateAttemptResult(
  attemptId: string,
  opsi: Pick<SumberHitung, 'normTableId' | 'formulaVersion' | 'tafsirVersiId' | 'tanpaNorma'> = {},
) {
  const { attempt, def, norm, rumus, input, tafsir } = await susunMasukan(attemptId, opsi);

  const previousRun = attempt.result?.calculationRun ?? 0;

  try {
    const engine = getScoringEngine(def.scoringMethod, rumus);
    const out = engine(input);

    // Batas bawaan Prisma 5 detik terlalu ketat: PAPI (20 skor + 90 kontribusi)
    // dari laptop ke pooler terukur 5,1 detik lalu ROLLBACK, dan hasilnya
    // tercatat gagal dihitung. Angkanya sama dengan TRANSAKSI_RIWAYAT.
    return await prisma.$transaction(async (tx) => {
      const result = await tx.testResult.upsert({
        where: { testAttemptId: attemptId },
        create: {
          testAttemptId: attemptId,
          status: ResultStatus.CALCULATED,
          formulaVersion: rumus,
          itemVersion: def.version,
          normTableId: norm?.normTableId ?? null,
          tafsirVersiId: tafsir?.id ?? null,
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
          tafsirVersiId: tafsir?.id ?? null,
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
    }, { timeout: 20000, maxWait: 10000 });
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
