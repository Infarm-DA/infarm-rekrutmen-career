import type {
  CalculationStep,
  DimensionScore,
  ScoreContribution,
  ScoringEngine,
  ScoringInput,
  ScoringResult,
} from './types';

/**
 * Scoring Belbin Team Roles, formula v1.
 *
 * Logic:
 *   - 7 soal, tiap soal berisi 9 pernyataan yang masing-masing mewakili satu peran.
 *   - Kandidat membagi TEPAT 10 poin di antara pernyataan dalam satu soal.
 *     Boleh menaruh 10 poin di satu pernyataan, boleh dipecah ke beberapa.
 *   - Skor peran = jumlah poin peran itu dari ketujuh soal. Total seluruh
 *     peran seharusnya 70 (7 soal x 10 poin).
 *   - Tiga peran dengan skor tertinggi adalah peran yang paling menggambarkan
 *     kandidat.
 *
 * Tidak ada tabel norma: skornya ipsatif dan langsung dibandingkan antar peran
 * dalam diri kandidat yang sama, bukan terhadap kelompok pembanding. Karena itu
 * engine ini tidak pernah mengeluhkan norma yang belum ada.
 */

const SCORE_SET = 'MAIN';
const POINTS_PER_ITEM = 10;
const TOP_ROLES = 3;

type Allocation = Record<string, number>;

export const scoreBelbin: ScoringEngine = (input) => {
  const steps: CalculationStep[] = [];
  const warnings: string[] = [];
  const contributions: ScoreContribution[] = [];

  const roles = readRoles(input);
  const nameOf = new Map((input.dimensionRefs ?? []).map((d) => [d.dimension, d.name]));

  const totals: Record<string, number> = Object.fromEntries(roles.map((r) => [r, 0]));
  const responsesById = new Map(input.responses.map((r) => [r.testItemId, r]));

  // ---------- Langkah 1: validasi pembagian poin ----------
  const unanswered: number[] = [];
  const wrongTotal: Array<{ soal: number; total: number }> = [];
  const late: number[] = [];
  const unknownOption: string[] = [];
  const perItemTotals: Record<number, number> = {};

  for (const item of input.items) {
    const response = responsesById.get(item.id);
    if (!response) {
      unanswered.push(item.itemNumber);
      continue;
    }
    if (response.isLate) late.push(item.itemNumber);

    const allocation = readAllocation(response.answer);
    let itemTotal = 0;

    for (const [optionKey, points] of Object.entries(allocation)) {
      if (!Number.isFinite(points) || points <= 0) continue;

      const option = item.options.find((o) => o.optionKey === optionKey);
      if (!option) {
        unknownOption.push(`soal ${item.itemNumber} pilihan ${optionKey}`);
        continue;
      }
      if (!roles.includes(option.dimension)) {
        unknownOption.push(`soal ${item.itemNumber} peran ${option.dimension}`);
        continue;
      }

      itemTotal += points;
      totals[option.dimension] += points;
      contributions.push({
        itemNumber: item.itemNumber,
        testItemOptionId: option.id,
        dimension: option.dimension,
        scoreSet: SCORE_SET,
        selectionType: 'ANSWER',
        value: points,
        statementSnapshot: option.statement,
      });
    }

    perItemTotals[item.itemNumber] = itemTotal;
    if (itemTotal !== POINTS_PER_ITEM) wrongTotal.push({ soal: item.itemNumber, total: itemTotal });
  }

  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);
  const expectedTotal = input.items.length * POINTS_PER_ITEM;

  steps.push({
    step: 1,
    label: 'Validasi pembagian poin',
    description:
      `Memeriksa ${input.items.length} soal. Setiap soal seharusnya berisi tepat ` +
      `${POINTS_PER_ITEM} poin yang dibagi ke sembilan pernyataan.`,
    formula: `total poin seluruh peran = jumlah soal x ${POINTS_PER_ITEM}`,
    output: {
      soalDijawab: input.items.length - unanswered.length,
      soalTidakDijawab: unanswered,
      poinPerSoal: perItemTotals,
      totalPoin: grandTotal,
      totalPoinSeharusnya: expectedTotal,
    },
    notes: buildNotes({ unanswered, wrongTotal, late, unknownOption }),
  });

  if (unanswered.length > 0) {
    warnings.push(`${unanswered.length} soal tidak dijawab: ${unanswered.join(', ')}.`);
  }
  for (const w of wrongTotal) {
    warnings.push(
      `Soal ${w.soal} berjumlah ${w.total} poin, seharusnya ${POINTS_PER_ITEM}. ` +
        'Poin yang ada tetap dihitung apa adanya.',
    );
  }
  if (late.length > 0) {
    warnings.push(`${late.length} jawaban tersimpan setelah batas waktu: ${late.join(', ')}.`);
  }
  if (unknownOption.length > 0) {
    warnings.push(`Jawaban merujuk pilihan yang tidak dikenali dan diabaikan: ${unknownOption.join('; ')}.`);
  }

  // ---------- Langkah 2: rekap poin per peran ----------
  steps.push({
    step: 2,
    label: 'Rekap poin per peran',
    description:
      'Poin dari ketujuh soal dijumlahkan per peran. Inilah tabel rekap yang ' +
      'pada lembar kerja manual disusun sebagai baris soal dikali kolom peran.',
    formula: 'Skor[peran] = jumlah poin peran itu dari seluruh soal',
    output: { ...totals, total: grandTotal },
  });

  // ---------- Langkah 3: peringkat ----------
  const ranked = [...roles].sort((a, b) => {
    if (totals[b] !== totals[a]) return totals[b] - totals[a];
    return roles.indexOf(a) - roles.indexOf(b);
  });

  // Peringkat 1..9 tanpa peringkat kembar, mengikuti lembar kerja HRD: skor
  // yang sama tetap diurutkan, dengan urutan baku peran sebagai penentu.
  // Karena itu seri TIDAK hilang begitu saja — kalau serinya jatuh tepat di
  // batas tiga besar, hal itu dimunculkan sebagai peringatan di bawah.
  const rankOf = new Map<string, number>(ranked.map((role, i) => [role, i + 1]));

  const topRoles = ranked.slice(0, TOP_ROLES);
  const tiedAtCut =
    ranked.length > TOP_ROLES && totals[ranked[TOP_ROLES - 1]] === totals[ranked[TOP_ROLES]];

  if (tiedAtCut) {
    const nilai = totals[ranked[TOP_ROLES - 1]];
    const seri = ranked.filter((r) => totals[r] === nilai);
    warnings.push(
      `Skor sama (${nilai}) pada peran ${seri.map((r) => nameOf.get(r) ?? r).join(', ')} — ` +
        'batas tiga peran teratas jadi tidak tegas. Perlu penilaian psikolog.',
    );
  }

  const allZero = grandTotal === 0;
  if (allZero) {
    warnings.push('Tidak ada poin sama sekali — peringkat peran tidak bermakna.');
  }

  steps.push({
    step: 3,
    label: 'Peringkat peran & penentuan tiga teratas',
    description:
      `Peran diurutkan dari skor tertinggi. ${TOP_ROLES} peran teratas adalah peran yang ` +
      'paling menggambarkan kandidat. Peringkat diberikan 1 sampai 9 tanpa peringkat ' +
      'kembar seperti pada lembar kerja HRD; skor yang sama diurutkan memakai urutan ' +
      'baku peran. Kalau seri terjadi tepat di batas tiga besar, hal itu ditandai ' +
      'sebagai peringatan karena urutannya jadi tidak bermakna.',
    input: totals,
    output: {
      urutan: ranked.map((r) => `${nameOf.get(r) ?? r} (${totals[r]})`),
      tigaTeratas: topRoles.map((r) => nameOf.get(r) ?? r),
    },
    notes: tiedAtCut ? ['Ada skor seri tepat di batas tiga besar.'] : undefined,
  });

  const finalScores: DimensionScore[] = roles.map((role) => ({
    dimension: role,
    scoreSet: SCORE_SET,
    rawScore: totals[role],
    normedScore: null,
    percentile: null,
    category: null,
    categoryLabel: null,
    normBandId: null,
    rank: rankOf.get(role) ?? null,
  }));

  const refByCode = new Map((input.dimensionRefs ?? []).map((d) => [d.dimension, d]));

  if ((input.dimensionRefs ?? []).length === 0) {
    warnings.push(
      'Keterangan peran belum diimport, jadi nama dan poin kelebihan/kekurangan belum muncul.',
    );
  }

  const summary = {
    totalPoin: grandTotal,
    totalPoinSeharusnya: expectedTotal,
    soalDijawab: input.items.length - unanswered.length,
    soalTotal: input.items.length,
    /// Semua peran, urut peringkat — dipakai untuk tabel dan radar chart.
    roles: ranked.map((role) => ({
      dimension: role,
      name: refByCode.get(role)?.name ?? role,
      total: totals[role],
      rank: rankOf.get(role) ?? null,
    })),
    /// Tiga peran teratas beserta keterangannya.
    topRoles: topRoles.map((role) => ({
      dimension: role,
      name: refByCode.get(role)?.name ?? role,
      total: totals[role],
      rank: rankOf.get(role) ?? null,
      strengths: refByCode.get(role)?.strengths ?? [],
      weaknesses: refByCode.get(role)?.weaknesses ?? [],
    })),
    tiedAtCut,
  };

  const result: ScoringResult = {
    finalScores,
    calculationSteps: steps,
    summary,
    contributions,
    warnings,
  };
  return result;
};

/** Urutan peran diambil dari config test; fallback ke urutan baku Belbin. */
function readRoles(input: ScoringInput): string[] {
  const fromConfig = input.config?.dimensions;
  if (Array.isArray(fromConfig) && fromConfig.every((d) => typeof d === 'string') && fromConfig.length > 0) {
    return fromConfig as string[];
  }
  return ['IM', 'CO', 'SH', 'PL', 'RI', 'ME', 'TW', 'CF', 'SP'];
}

/** Jawaban Belbin: { allocations: { "A": 2, "G": 8 } }. */
function readAllocation(answer: unknown): Allocation {
  if (typeof answer !== 'object' || answer === null) return {};
  const raw = (answer as { allocations?: unknown }).allocations;
  if (typeof raw !== 'object' || raw === null) return {};

  const out: Allocation = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
  }
  return out;
}

function buildNotes(args: {
  unanswered: number[];
  wrongTotal: Array<{ soal: number; total: number }>;
  late: number[];
  unknownOption: string[];
}) {
  const notes: string[] = [];
  if (args.unanswered.length > 0) notes.push(`Soal tanpa jawaban: ${args.unanswered.join(', ')}.`);
  for (const w of args.wrongTotal) {
    notes.push(`Soal ${w.soal} berjumlah ${w.total} poin, seharusnya ${POINTS_PER_ITEM}.`);
  }
  if (args.late.length > 0) notes.push(`Jawaban lewat deadline: ${args.late.join(', ')}.`);
  if (args.unknownOption.length > 0) {
    notes.push(`Pilihan tidak dikenali: ${args.unknownOption.join('; ')}.`);
  }
  return notes.length > 0 ? notes : undefined;
}
