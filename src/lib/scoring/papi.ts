import type {
  CalculationStep,
  DimensionScore,
  ScoreContribution,
  ScoringEngine,
  ScoringInput,
  ScoringResult,
} from './types';

/**
 * Scoring PAPI Kostick, formula v1.
 *
 * Logic:
 *   - 90 soal, tiap soal berisi 2 pernyataan. Kandidat memilih SATU.
 *   - Tiap pernyataan mewakili satu dari 20 faktor. Pilihan kandidat menambah
 *     1 poin ke faktor pernyataan yang dipilih — ini persis "menghitung huruf
 *     yang bertanda x" pada lembar kerja manual.
 *   - Setiap faktor muncul tepat 9 kali di antara 180 pernyataan, jadi skor tiap
 *     faktor berkisar 0..9 dan jumlah kedua puluh faktor selalu 90.
 *   - Skor lalu diterjemahkan menjadi kategori Rendah/Sedang/Tinggi lewat tabel
 *     norma (data, bukan hardcode) beserta teks deskripsi hasilnya.
 *
 * Skornya ipsatif seperti Belbin: memilih A berarti tidak memilih B, sehingga
 * total selalu 90 berapa pun jawabannya. Angka satu faktor hanya bermakna
 * relatif terhadap faktor lain pada orang yang sama — bukan perbandingan
 * antar kandidat. Karena itu kategorinya berasal dari tabel norma yang bisa
 * diganti psikolog, bukan dari rumus di dalam kode ini.
 */

const SCORE_SET = 'MAIN';
const DEFAULT_MAX_PER_DIMENSION = 9;

/** Urutan baku 20 faktor, dipakai kalau config test belum mengaturnya. */
const DEFAULT_FACTORS = [
  'A', 'N', 'G',
  'C', 'D', 'R',
  'T', 'V',
  'W', 'F',
  'L', 'P', 'I',
  'S', 'B', 'O', 'X',
  'E', 'K', 'Z',
];

type GroupConfig = { name: string; description?: string | null };

export const scorePapi: ScoringEngine = (input) => {
  const steps: CalculationStep[] = [];
  const warnings: string[] = [];
  const contributions: ScoreContribution[] = [];

  const factors = readFactors(input);
  const maxPerFactor = readMax(input);
  const refByCode = new Map((input.dimensionRefs ?? []).map((d) => [d.dimension, d]));

  const totals: Record<string, number> = Object.fromEntries(factors.map((f) => [f, 0]));
  const responsesById = new Map(input.responses.map((r) => [r.testItemId, r]));

  // ---------- Langkah 1: baca pilihan kandidat ----------
  const unanswered: number[] = [];
  const late: number[] = [];
  const unknownOption: string[] = [];
  let answeredCount = 0;

  for (const item of input.items) {
    const response = responsesById.get(item.id);
    const choice = response ? readChoice(response.answer) : null;

    if (!response || !choice) {
      unanswered.push(item.itemNumber);
      continue;
    }
    if (response.isLate) late.push(item.itemNumber);

    const option = item.options.find((o) => o.optionKey === choice);
    if (!option) {
      unknownOption.push(`soal ${item.itemNumber} pilihan ${choice}`);
      continue;
    }
    if (!factors.includes(option.dimension)) {
      unknownOption.push(`soal ${item.itemNumber} faktor ${option.dimension}`);
      continue;
    }

    answeredCount += 1;
    totals[option.dimension] += 1;
    contributions.push({
      itemNumber: item.itemNumber,
      testItemOptionId: option.id,
      dimension: option.dimension,
      scoreSet: SCORE_SET,
      selectionType: 'ANSWER',
      value: 1,
      statementSnapshot: option.statement,
    });
  }

  steps.push({
    step: 1,
    label: 'Baca pilihan kandidat',
    description:
      `Memeriksa ${input.items.length} soal. Tiap soal berisi dua pernyataan dan kandidat ` +
      'memilih satu. Pilihan yang tidak terbaca atau tidak dijawab dilewati, tidak ditebak.',
    output: {
      soalTotal: input.items.length,
      soalDijawab: answeredCount,
      soalTidakDijawab: unanswered,
      jawabanSetelahDeadline: late,
    },
    notes: buildNotes({ unanswered, late, unknownOption }),
  });

  if (unanswered.length > 0) {
    warnings.push(
      `${unanswered.length} soal tidak dijawab (nomor ${unanswered.join(', ')}). ` +
        'Skor faktor yang bersangkutan jadi lebih rendah dari seharusnya.',
    );
  }
  if (late.length > 0) {
    warnings.push(`${late.length} jawaban tersimpan setelah batas waktu: ${late.join(', ')}.`);
  }
  if (unknownOption.length > 0) {
    warnings.push(`Jawaban merujuk pilihan yang tidak dikenali dan diabaikan: ${unknownOption.join('; ')}.`);
  }

  // ---------- Langkah 2: hitung huruf ----------
  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);

  steps.push({
    step: 2,
    label: 'Hitung huruf per faktor',
    description:
      'Setiap pilihan menambah satu poin ke faktor pernyataan yang dipilih. Inilah ' +
      'tabel "jumlah x per huruf" pada lembar kerja manual. Karena tiap faktor muncul ' +
      `tepat ${maxPerFactor} kali di antara seluruh pernyataan, skor tiap faktor ` +
      `berkisar 0..${maxPerFactor} dan jumlah seluruh faktor sama dengan jumlah soal yang dijawab.`,
    formula: 'Skor[faktor] = banyaknya pernyataan berfaktor itu yang dipilih kandidat',
    output: { ...totals, total: grandTotal },
  });

  const overMax = factors.filter((f) => totals[f] > maxPerFactor);
  if (overMax.length > 0) {
    warnings.push(
      `Skor melebihi batas ${maxPerFactor} pada faktor ${overMax.join(', ')} — ` +
        'berarti bank soal memuat faktor tersebut lebih dari yang seharusnya. Periksa import bank soal.',
    );
  }

  // ---------- Langkah 3: kategori lewat norma ----------
  const noDescription: string[] = [];
  const noBand: string[] = [];

  const resolved = factors.map((code) => {
    const ref = refByCode.get(code);
    const score = totals[code];
    const band = input.norm?.resolveCategory(code, SCORE_SET, score, 'RAW') ?? null;

    if (!band) noBand.push(code);

    const fromNorm = splitBullets(band?.description);
    // Tidak ada teks pengganti lagi. Dulu rentang yang kosong dipinjami teks
    // "arti skor rendah/tinggi", karena kategorinya cuma tiga sehingga jelas
    // mana yang rendah dan mana yang tinggi. Sekarang jumlah rentang tiap faktor
    // berbeda-beda dan tanpa tingkatan, jadi menebak rentang mana yang "tinggi"
    // sama saja mengarang. Rentang kosong dilaporkan apa adanya.
    if (fromNorm.length === 0) noDescription.push(code);

    return {
      dimension: code,
      name: ref?.name ?? code,
      group: ref?.groupLabel ?? null,
      keterangan: ref?.description ?? null,
      score,
      maksimal: maxPerFactor,
      category: band?.category ?? null,
      categoryLabel: band?.label ?? null,
      normBandId: band?.id ?? null,
      deskripsi: fromNorm,
      deskripsiSumber: fromNorm.length > 0 ? 'norma' : null,
      artiSkorRendah: ref?.lowMeaning ?? [],
      artiSkorTinggi: ref?.highMeaning ?? [],
    };
  });

  steps.push({
    step: 3,
    label: 'Cocokkan skor ke rentang pada lembar tafsir',
    description:
      'Skor tiap faktor dicocokkan ke rentangnya pada tabel norma untuk memperoleh kalimat ' +
      'penjelasan hasil. Jumlah rentang berbeda-beda tiap faktor dan tidak ada pengelompokan ' +
      'Rendah/Sedang/Tinggi. Batas rentang dan teksnya adalah data yang bisa diedit psikolog, ' +
      'bukan rumus di dalam program.',
    input: totals,
    output: Object.fromEntries(
      resolved.map((f) => [
        f.dimension,
        `${f.score} → ${f.deskripsi.length > 0 ? f.deskripsi[0] : 'belum ada penjelasan untuk rentang ini'}`,
      ]),
    ),
    notes:
      noBand.length > 0
        ? [`Tidak ada baris norma yang cocok untuk faktor: ${noBand.join(', ')}.`]
        : undefined,
  });

  if (!input.norm) {
    warnings.push(
      'Tabel norma PAPI belum tersedia, jadi deskripsi hasil per rentang skor belum bisa ' +
        'ditampilkan. Skor mentahnya tetap benar.',
    );
  } else if (noBand.length > 0) {
    warnings.push(
      `Norma ${input.norm.name} tidak punya rentang yang cocok untuk faktor ${noBand.join(', ')}.`,
    );
  }
  // Faktor tanpa baris norma sudah disebut peringatan di atas — yang dikecualikan
  // cuma mereka. Dulu syaratnya `noDescription.length < factors.length`, jadi
  // norma yang barisnya ADA tapi SELURUH kalimatnya kosong lewat tanpa satu
  // peringatan pun (audit psikotes 22 Oktober 2026). Hanya pesan; skor tidak berubah.
  const tanpaKalimat = noDescription.filter((f) => !noBand.includes(f));
  if (input.norm && tanpaKalimat.length > 0) {
    warnings.push(
      `Deskripsi hasil belum diisi pada rentang skor yang dicapai kandidat untuk faktor ` +
        `${tanpaKalimat.join(', ')}. Rentang itu tampil tanpa kalimat penjelasan.`,
    );
  }
  if ((input.dimensionRefs ?? []).length === 0) {
    warnings.push('Keterangan faktor belum diimport, jadi nama faktor belum muncul.');
  }

  // ---------- Langkah 4: peringkat & pengelompokan ----------
  // Peringkat 1..20 tanpa peringkat kembar; skor sama diurutkan memakai urutan
  // baku faktor. Peringkat di sini hanya alat baca — yang bermakna klinis
  // adalah kategori per faktor, bukan urutannya.
  const ranked = [...factors].sort((a, b) => {
    if (totals[b] !== totals[a]) return totals[b] - totals[a];
    return factors.indexOf(a) - factors.indexOf(b);
  });
  const rankOf = new Map(ranked.map((code, i) => [code, i + 1]));

  const groupConfigs = readGroups(input);
  const groupNames: string[] = [];
  for (const f of resolved) {
    const g = f.group ?? 'Lainnya';
    if (!groupNames.includes(g)) groupNames.push(g);
  }
  const groups = groupNames.map((name) => ({
    name,
    description: groupConfigs.find((g) => g.name === name)?.description ?? null,
    factors: resolved.filter((f) => (f.group ?? 'Lainnya') === name).map((f) => f.dimension),
  }));

  steps.push({
    step: 4,
    label: 'Susun per kelompok & peringkat',
    description:
      'Kedua puluh faktor dikelompokkan sesuai lembar kerja (Arah Kerja, Tipe Kerja, ' +
      'Aktivitas Kerja, Kepatuhan, Kepemimpinan, Relasi Sosial, Temperamen) untuk dibaca ' +
      'HRD, dan diurutkan dari skor tertinggi sebagai alat bantu baca. Pengurutan ini ' +
      'tidak mengubah skor maupun kategori.',
    output: {
      kelompok: groups.map((g) => `${g.name}: ${g.factors.join(', ')}`),
      urutanSkor: ranked.map((c) => `${c}=${totals[c]}`),
    },
  });

  const finalScores: DimensionScore[] = resolved.map((f) => ({
    dimension: f.dimension,
    scoreSet: SCORE_SET,
    rawScore: f.score,
    normedScore: null,
    percentile: null,
    category: f.category,
    categoryLabel: f.categoryLabel,
    normBandId: f.normBandId,
    rank: rankOf.get(f.dimension) ?? null,
  }));

  const withRank = resolved.map((f) => ({ ...f, rank: rankOf.get(f.dimension) ?? null }));
  const byScore = [...withRank].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));

  const summary = {
    soalTotal: input.items.length,
    soalDijawab: answeredCount,
    totalPoin: grandTotal,
    skorMaksimalPerFaktor: maxPerFactor,
    /// Semua faktor, urut sesuai kelompok — sumber tabel dan radar chart.
    factors: withRank,
    /// Pengelompokan tampilan beserta penjelasan kelompoknya.
    groups,
    /// Lima faktor tertinggi dan terendah, sebagai pintu masuk membaca hasil.
    tertinggi: byScore.slice(0, 5).map(ringkas),
    terendah: byScore.slice(-5).reverse().map(ringkas),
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

function ringkas(f: { dimension: string; name: string; score: number; categoryLabel: string | null }) {
  return { dimension: f.dimension, name: f.name, score: f.score, categoryLabel: f.categoryLabel };
}

/** Urutan faktor diambil dari config test; fallback ke urutan baku. */
function readFactors(input: ScoringInput): string[] {
  const fromConfig = input.config?.dimensions;
  if (Array.isArray(fromConfig) && fromConfig.length > 0 && fromConfig.every((d) => typeof d === 'string')) {
    return fromConfig as string[];
  }
  return DEFAULT_FACTORS;
}

function readMax(input: ScoringInput): number {
  const raw = input.config?.maxPerDimension;
  return typeof raw === 'number' && raw > 0 ? raw : DEFAULT_MAX_PER_DIMENSION;
}

function readGroups(input: ScoringInput): GroupConfig[] {
  const raw = input.config?.groups;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((g) => {
    if (typeof g !== 'object' || g === null) return [];
    const name = (g as { name?: unknown }).name;
    if (typeof name !== 'string') return [];
    const description = (g as { description?: unknown }).description;
    return [{ name, description: typeof description === 'string' ? description : null }];
  });
}

/** Jawaban PAPI: { choice: "A" }. */
function readChoice(answer: unknown): string | null {
  if (typeof answer !== 'object' || answer === null) return null;
  const raw = (answer as { choice?: unknown }).choice;
  return typeof raw === 'string' && raw.length > 0 ? raw.toUpperCase() : null;
}

/** Teks deskripsi disimpan satu baris dengan pemisah " | " supaya mudah diedit di CSV. */
function splitBullets(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildNotes(args: { unanswered: number[]; late: number[]; unknownOption: string[] }) {
  const notes: string[] = [];
  if (args.unanswered.length > 0) notes.push(`Soal tanpa jawaban: ${args.unanswered.join(', ')}.`);
  if (args.late.length > 0) notes.push(`Jawaban lewat deadline: ${args.late.join(', ')}.`);
  if (args.unknownOption.length > 0) {
    notes.push(`Pilihan tidak dikenali: ${args.unknownOption.join('; ')}.`);
  }
  return notes.length > 0 ? notes : undefined;
}
