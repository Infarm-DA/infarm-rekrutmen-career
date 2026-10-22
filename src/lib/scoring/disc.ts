import { evaluateProfileRules, parseRuleExpression, type ParsedRule } from './profile-rules';
import type {
  CalculationStep,
  DimensionScore,
  ScoreContribution,
  ScoringEngine,
  ScoringInput,
  ScoringResult,
} from './types';

/**
 * Scoring DISC forced-choice, formula v1.
 *
 * Logic dasar:
 *   - Tiap blok berisi 4 statement, satu per dimensi D/I/S/C.
 *   - Kandidat memilih 1 "Most" (+1) dan 1 "Least" (-1).
 *   - Graph I   = tally pilihan Most per dimensi
 *   - Graph II  = tally pilihan Least per dimensi
 *   - Graph III = Graph I - Graph II per dimensi
 *   - Tally lalu dikonversi ke skor standar lewat tabel norma di database.
 *
 * PENTING — pernyataan bertanda "*" pada kunci skoring:
 *   Tidak semua pernyataan menghasilkan nilai di kedua graph. Kunci skoring
 *   instrumen menandai sebagian pernyataan dengan "*", artinya pilihan itu
 *   tidak menambah tally pada graph tersebut. Informasi ini ada di
 *   TestItemOption.scoreSets, jadi TOTAL TALLY TIDAK SELALU SAMA DENGAN
 *   JUMLAH BLOK — sebagian pilihan kandidat memang tidak berkontribusi.
 *   Jumlah pilihan yang tidak menghasilkan nilai dicatat di audit trail
 *   supaya HRD tidak menyangka ada jawaban yang hilang.
 *
 * ASUMSI YANG PERLU DIKONFIRMASI (mudah diubah, semuanya terpusat di sini dan
 * tercatat di calculationSteps supaya HRD melihat dasar perhitungannya):
 *
 *   A1. Kode dominan ditentukan dari Graph III. Dimensi masuk kode kalau
 *       skornya di atas titik netral (Graph III mentah > 0) — ini properti
 *       matematis skor ipsatif, bukan batas norma. Kolom kategori
 *       tinggi/sedang/rendah tetap kosong — HRD mengonfirmasi (11 Agustus 2026)
 *       bahwa DISC memang tidak memakai pengelompokan itu, jadi kekosongannya
 *       adalah keadaan yang benar, bukan data yang belum lengkap.
 *
 * Yang sudah TERKONFIRMASI dari tabel & contoh perhitungan HRD:
 *   - Line 1 = Graph I (Paling), Line 2 = Graph II (Kurang), Line 3 = selisih.
 *   - Ketiga line punya tabel konversinya masing-masing. Graph III dikonversi
 *     dari SELISIH TALLY lewat tabel Line 3 — bukan dari menjumlahkan skor
 *     standar Graph I dan Graph II. (Contoh HRD: tally D 1 dan 8 menghasilkan
 *     skor standar -5,3 dan -1,5, sementara Line 3 pada selisih -7 = -3,0.)
 *   - Kolom "*" pada lembar skoring adalah tally pilihan yang tidak
 *     menghasilkan nilai. D + I + S + C + "*" harus sama dengan jumlah blok
 *     yang dijawab; engine memeriksanya dan mencatat hasilnya di audit trail.
 */

const GRAPH_I = 'GRAPH_I';
const GRAPH_II = 'GRAPH_II';
const GRAPH_III = 'GRAPH_III';

const DEFAULT_DIMENSIONS = ['D', 'I', 'S', 'C'];

type DiscAnswer = { most?: string | null; least?: string | null };

export const scoreDisc: ScoringEngine = (input) => {
  const dimensions = readDimensions(input);
  const steps: CalculationStep[] = [];
  const warnings: string[] = [];
  const contributions: ScoreContribution[] = [];

  const zero = () => Object.fromEntries(dimensions.map((d) => [d, 0])) as Record<string, number>;
  const mostTally = zero();
  const leastTally = zero();

  const itemsById = new Map(input.items.map((i) => [i.id, i]));
  const responsesById = new Map(input.responses.map((r) => [r.testItemId, r]));

  // ---------- Langkah 1: validasi kelengkapan ----------
  const unanswered: number[] = [];
  const incomplete: number[] = [];
  const late: number[] = [];
  const unknownOption: string[] = [];

  for (const item of input.items) {
    const response = responsesById.get(item.id);
    if (!response) {
      unanswered.push(item.itemNumber);
      continue;
    }
    const answer = (response.answer ?? {}) as DiscAnswer;
    if (!answer.most || !answer.least) incomplete.push(item.itemNumber);
    if (response.isLate) late.push(item.itemNumber);
  }

  const orphanResponses = input.responses.filter((r) => !itemsById.has(r.testItemId));

  /** Pilihan kandidat yang jatuh pada pernyataan bertanda "*" untuk graph itu. */
  const nonScoringMost: string[] = [];
  const nonScoringLeast: string[] = [];
  /** Berapa blok yang benar-benar punya pilihan sah, untuk cek D+I+S+C+"*" = jumlah blok. */
  let mostChosen = 0;
  let leastChosen = 0;

  steps.push({
    step: 1,
    label: 'Validasi kelengkapan jawaban',
    description:
      `Memeriksa ${input.items.length} blok terhadap ${input.responses.length} jawaban tersimpan. ` +
      'Blok tanpa jawaban dilewati tanpa menambah skor dimensi mana pun.',
    output: {
      totalBlok: input.items.length,
      blokTerjawabLengkap: input.items.length - unanswered.length - incomplete.length,
      blokTidakDijawab: unanswered,
      blokTidakLengkap: incomplete,
      jawabanSetelahDeadline: late,
    },
    notes: buildValidationNotes({ unanswered, incomplete, late, orphanCount: orphanResponses.length }),
  });

  if (unanswered.length > 0) {
    warnings.push(`${unanswered.length} blok tidak dijawab: ${unanswered.join(', ')}.`);
  }
  if (incomplete.length > 0) {
    warnings.push(
      `${incomplete.length} blok hanya terisi sebagian (Most atau Least kosong): ${incomplete.join(', ')}. ` +
        'Pilihan yang ada tetap dihitung.',
    );
  }
  if (late.length > 0) {
    warnings.push(
      `${late.length} jawaban tersimpan setelah batas waktu (dalam toleransi jaringan): ${late.join(', ')}. ` +
        'Tetap ikut dihitung.',
    );
  }
  if (orphanResponses.length > 0) {
    warnings.push(
      `${orphanResponses.length} jawaban merujuk soal yang tidak aktif di versi bank soal ini dan diabaikan.`,
    );
  }

  // ---------- Langkah 2 & 3: tabulasi Most dan Least ----------
  for (const item of input.items) {
    const response = responsesById.get(item.id);
    if (!response) continue;
    const answer = (response.answer ?? {}) as DiscAnswer;

    const most = answer.most ? item.options.find((o) => o.optionKey === answer.most) : undefined;
    const least = answer.least ? item.options.find((o) => o.optionKey === answer.least) : undefined;

    if (answer.most && !most) unknownOption.push(`blok ${item.itemNumber} Most=${answer.most}`);
    if (answer.least && !least) unknownOption.push(`blok ${item.itemNumber} Least=${answer.least}`);

    if (most && dimensions.includes(most.dimension)) {
      mostChosen += 1;
      if (!scoresIn(most, GRAPH_I)) nonScoringMost.push(`${item.itemNumber}${most.optionKey}`);
    }
    if (least && dimensions.includes(least.dimension)) {
      leastChosen += 1;
      if (!scoresIn(least, GRAPH_II)) nonScoringLeast.push(`${item.itemNumber}${least.optionKey}`);
    }

    if (most && dimensions.includes(most.dimension) && scoresIn(most, GRAPH_I)) {
      mostTally[most.dimension] += 1;
      contributions.push({
        itemNumber: item.itemNumber,
        testItemOptionId: most.id,
        dimension: most.dimension,
        scoreSet: GRAPH_I,
        selectionType: 'MOST',
        value: 1,
        statementSnapshot: most.statement,
      });
      contributions.push({
        itemNumber: item.itemNumber,
        testItemOptionId: most.id,
        dimension: most.dimension,
        scoreSet: GRAPH_III,
        selectionType: 'MOST',
        value: 1,
        statementSnapshot: most.statement,
      });
    }

    if (least && dimensions.includes(least.dimension) && scoresIn(least, GRAPH_II)) {
      leastTally[least.dimension] += 1;
      contributions.push({
        itemNumber: item.itemNumber,
        testItemOptionId: least.id,
        dimension: least.dimension,
        scoreSet: GRAPH_II,
        selectionType: 'LEAST',
        value: 1,
        statementSnapshot: least.statement,
      });
      contributions.push({
        itemNumber: item.itemNumber,
        testItemOptionId: least.id,
        dimension: least.dimension,
        scoreSet: GRAPH_III,
        selectionType: 'LEAST',
        value: -1,
        statementSnapshot: least.statement,
      });
    }
  }

  if (unknownOption.length > 0) {
    warnings.push(`Jawaban merujuk pilihan yang tidak ada dan diabaikan: ${unknownOption.join('; ')}.`);
  }

  steps.push({
    step: 2,
    label: 'Tabulasi pilihan Paling / Most (Graph I)',
    description:
      'Setiap pilihan "Paling" menambah 1 pada dimensi statement yang dipilih, ' +
      'KECUALI pernyataan yang pada kunci skoring bertanda "*" untuk Graph I — ' +
      'pernyataan itu tidak menghasilkan nilai dan dilewati.',
    formula: 'GraphI[dim] = jumlah blok dengan Paling berdimensi dim DAN ikut di-skor pada Graph I',
    output: {
      ...mostTally,
      bintang: nonScoringMost.length,
      // Setara kolom D + I + S + C + "*" pada lembar skoring manual.
      totalBarisLembarSkoring: sum(mostTally) + nonScoringMost.length,
      blokDenganPilihanPaling: mostChosen,
    },
    notes:
      nonScoringMost.length > 0
        ? [
            `${nonScoringMost.length} pilihan Paling jatuh pada pernyataan bertanda "*" ` +
              `dan tidak menghasilkan nilai: blok ${nonScoringMost.join(', ')}.`,
            'Ini normal untuk instrumen ini — bukan jawaban yang hilang.',
          ]
        : undefined,
  });

  steps.push({
    step: 3,
    label: 'Tabulasi pilihan Kurang / Least (Graph II)',
    description:
      'Setiap pilihan "Kurang" menambah 1 pada dimensi statement yang dipilih, ' +
      'kecuali pernyataan bertanda "*" untuk Graph II. Tally dicatat sebagai ' +
      'bilangan positif; arah negatifnya diterapkan pada Graph III dan pada ' +
      'konversi skor standar.',
    formula: 'GraphII[dim] = jumlah blok dengan Kurang berdimensi dim DAN ikut di-skor pada Graph II',
    output: {
      ...leastTally,
      bintang: nonScoringLeast.length,
      totalBarisLembarSkoring: sum(leastTally) + nonScoringLeast.length,
      blokDenganPilihanKurang: leastChosen,
    },
    notes:
      nonScoringLeast.length > 0
        ? [
            `${nonScoringLeast.length} pilihan Kurang jatuh pada pernyataan bertanda "*" ` +
              `dan tidak menghasilkan nilai: blok ${nonScoringLeast.join(', ')}.`,
          ]
        : undefined,
  });

  // ---------- Langkah 4: Graph III ----------
  const diffTally = zero();
  for (const d of dimensions) diffTally[d] = mostTally[d] - leastTally[d];

  steps.push({
    step: 4,
    label: 'Hitung Graph III (selisih)',
    description:
      'Graph III adalah selisih tally Most dikurangi tally Least per dimensi. ' +
      'Nilai 0 berarti sebuah dimensi sama seringnya dipilih sebagai Most dan Least.',
    formula: 'GraphIII[dim] = GraphI[dim] - GraphII[dim]',
    input: { graphI: mostTally, graphII: leastTally },
    output: diffTally,
  });

  // ---------- Langkah 5: konversi tally -> skor standar ----------
  const rawBySet: Record<string, Record<string, number>> = {
    [GRAPH_I]: mostTally,
    [GRAPH_II]: leastTally,
    [GRAPH_III]: diffTally,
  };

  const normedBySet: Record<string, Record<string, number | null>> = {
    [GRAPH_I]: {},
    [GRAPH_II]: {},
    [GRAPH_III]: {},
  };
  const bandBySet: Record<string, Record<string, string | null>> = {
    [GRAPH_I]: {},
    [GRAPH_II]: {},
    [GRAPH_III]: {},
  };
  const percentileBySet: Record<string, Record<string, number | null>> = {
    [GRAPH_I]: {},
    [GRAPH_II]: {},
    [GRAPH_III]: {},
  };

  const outOfRange: string[] = [];

  for (const set of [GRAPH_I, GRAPH_II]) {
    for (const d of dimensions) {
      const hit = input.norm?.resolveScale(d, set, rawBySet[set][d]) ?? null;
      normedBySet[set][d] = hit?.normedScore ?? null;
      percentileBySet[set][d] = hit?.percentile ?? null;
      bandBySet[set][d] = hit?.id ?? null;
      if (input.norm && !hit) outOfRange.push(`${set} ${d} (tally ${rawBySet[set][d]})`);
    }
  }

  if (!input.norm) {
    warnings.push(
      'Tabel norma belum tersedia atau belum diaktifkan — hasil hanya berupa tally mentah, ' +
        'tanpa skor standar dan tanpa kategori.',
    );
  }
  if (outOfRange.length > 0) {
    warnings.push(
      `Tidak ada baris norma yang cocok untuk: ${outOfRange.join(', ')}. ` +
        'Skor standar dibiarkan kosong — periksa cakupan tabel norma.',
    );
  }

  steps.push({
    step: 5,
    label: 'Konversi tally ke skor standar (Graph I & II)',
    description: input.norm
      ? `Tally dikonversi memakai tabel norma "${input.norm.name}" v${input.norm.version} ` +
        'dari database. Kolom grup 1 diperlakukan sebagai Graph I dan grup 2 sebagai Graph II.'
      : 'Dilewati: tidak ada tabel norma aktif untuk test ini.',
    input: { graphI: mostTally, graphII: leastTally },
    output: { graphI: normedBySet[GRAPH_I], graphII: normedBySet[GRAPH_II] },
    notes: input.norm
      ? [
          'Asumsi A1: grup 1 = Graph I (Most), grup 2 = Graph II (Least).',
          ...(outOfRange.length > 0 ? [`Tidak tercakup norma: ${outOfRange.join(', ')}.`] : []),
        ]
      : ['Isi tabel norma lalu jalankan "Hitung ulang" untuk melengkapi skor standar.'],
  });

  // ---------- Langkah 6: skor standar Graph III ----------
  const graphIIIOutOfRange: string[] = [];
  for (const d of dimensions) {
    const hit = input.norm?.resolveScale(d, GRAPH_III, diffTally[d]) ?? null;
    normedBySet[GRAPH_III][d] = hit?.normedScore ?? null;
    percentileBySet[GRAPH_III][d] = hit?.percentile ?? null;
    bandBySet[GRAPH_III][d] = hit?.id ?? null;
    if (input.norm && !hit) graphIIIOutOfRange.push(`${d} (selisih ${diffTally[d]})`);
  }

  if (graphIIIOutOfRange.length > 0) {
    warnings.push(
      `Tabel Line 3 tidak memuat nilai untuk: ${graphIIIOutOfRange.join(', ')}. ` +
        'Skor standarnya dibiarkan kosong — lengkapi sel yang bolong pada tabel norma.',
    );
  }

  steps.push({
    step: 6,
    label: 'Konversi selisih ke skor standar Graph III (Line 3)',
    description:
      'Selisih tally dikonversi memakai tabel Line 3, yaitu tabel norma tersendiri — ' +
      'BUKAN hasil menjumlahkan skor standar Graph I dan Graph II. Kedua cara ' +
      'memberi angka yang berbeda, dan yang dipakai instrumen ini adalah tabel Line 3.',
    formula: 'GraphIII_standar[dim] = tabelLine3[dim][ GraphI_tally[dim] - GraphII_tally[dim] ]',
    input: diffTally,
    output: normedBySet[GRAPH_III],
    notes:
      graphIIIOutOfRange.length > 0
        ? [`Tidak ada nilai pada tabel Line 3 untuk: ${graphIIIOutOfRange.join(', ')}.`]
        : undefined,
  });

  // ---------- Langkah 7: kategori ----------
  const finalScores: DimensionScore[] = [];
  let categorised = 0;

  for (const set of [GRAPH_I, GRAPH_II, GRAPH_III]) {
    for (const d of dimensions) {
      const raw = rawBySet[set][d];
      const normed = normedBySet[set][d];

      // Kategori dicocokkan ke skor standar bila tersedia, kalau tidak ke tally.
      const basis = normed !== null ? 'NORMED' : 'RAW';
      const value = normed !== null ? normed : raw;
      const cat = input.norm?.resolveCategory(d, set, value, basis) ?? null;
      if (cat) categorised += 1;

      finalScores.push({
        dimension: d,
        scoreSet: set,
        rawScore: raw,
        normedScore: normed,
        percentile: percentileBySet[set][d] ?? null,
        category: cat?.category ?? null,
        categoryLabel: cat?.label ?? null,
        normBandId: cat?.id ?? bandBySet[set][d] ?? null,
      });
    }
  }

  steps.push({
    step: 7,
    label: 'Konversi ke kategori tinggi/sedang/rendah',
    description:
      categorised > 0
        ? `${categorised} skor berhasil dikategorikan memakai baris norma bertipe CATEGORY.`
        : 'Dilewati: DISC pada lembar kerja HRD tidak memakai kategori tinggi/sedang/rendah ' +
          '(dikonfirmasi HRD, 11 Agustus 2026). Yang dibaca adalah skor tiap grafik beserta ' +
          'pola profilnya, bukan pengelompokan tinggi/rendah.',
  });

  // Tidak ada peringatan saat kategori kosong: itu memang keadaan yang benar
  // untuk DISC, bukan data yang belum lengkap. Jalurnya tetap dipertahankan
  // supaya norma CATEGORY tetap dipakai kalau suatu saat memang dimasukkan.

  // ---------- Langkah 8: peringkat & kode dominan ----------
  const ranked = rankWithin(finalScores, GRAPH_III);
  for (const score of finalScores) {
    if (score.scoreSet === GRAPH_III) {
      score.rank = ranked.get(score.dimension) ?? null;
    }
  }
  // Peringkat juga dihitung untuk Graph I & II agar pola tiap graph terbaca.
  for (const set of [GRAPH_I, GRAPH_II]) {
    const r = rankWithin(finalScores, set);
    for (const score of finalScores) {
      if (score.scoreSet === set) score.rank = r.get(score.dimension) ?? null;
    }
  }

  const graphIIISorted = [...dimensions].sort((a, b) => {
    const byNormed = compareForRank(
      normedBySet[GRAPH_III][a],
      diffTally[a],
      normedBySet[GRAPH_III][b],
      diffTally[b],
    );
    if (byNormed !== 0) return byNormed;
    return dimensions.indexOf(a) - dimensions.indexOf(b);
  });

  const aboveNeutral = graphIIISorted.filter((d) => diffTally[d] > 0);
  const primary = graphIIISorted[0];
  const secondary = aboveNeutral.filter((d) => d !== primary)[0] ?? null;
  const code = [primary, secondary].filter(Boolean).join('');

  const ties = findTies(dimensions, diffTally);
  if (ties.length > 0) {
    warnings.push(
      `Skor Graph III sama pada dimensi ${ties.join(' & ')} — urutan kode dominan mengikuti urutan D-I-S-C. Perlu penilaian psikolog.`,
    );
  }
  // Kalimatnya disetujui HRD 22 Oktober 2026 (audit psikotes usulan 10). Yang
  // diperiksa selisih tally MENTAH (Paling − Kurang), bukan skor standar Line 3 —
  // kalimat lama ("di atas titik netral pada Graph III") terbaca membantah grafik
  // Line 3 yang positif. 'Paling'/'Kurang' = label kolom di layar kandidat.
  if (aboveNeutral.length === 0) {
    warnings.push(
      "Tidak ada dimensi yang lebih sering dipilih sebagai 'Paling' daripada 'Kurang' — kode dominan diambil dari skor Line 3 tertinggi saja. Profil datar seperti ini sebaiknya direview psikolog.",
    );
  }

  steps.push({
    step: 8,
    label: 'Peringkat dimensi & penentuan kode dominan',
    description:
      'Dimensi diurutkan berdasarkan skor standar Graph III (memakai tally selisih bila skor ' +
      'standar belum tersedia). Dimensi masuk ke kode dominan bila tally selisihnya di atas 0.',
    formula: 'kode = dimensi peringkat 1 + dimensi peringkat 2 bila GraphIII mentah > 0',
    input: { graphIIIMentah: diffTally, graphIIIStandar: normedBySet[GRAPH_III] },
    output: { urutan: graphIIISorted, diAtasNetral: aboveNeutral, kode: code },
    notes: [
      'Asumsi A3: ambang "di atas netral" adalah 0 pada tally selisih — properti skor ipsatif, bukan batas norma.',
      ...(ties.length > 0 ? [`Skor seri: ${ties.join(' & ')}.`] : []),
    ],
  });

  // ---------- Langkah 9: 40 kolom rumus -> No Profil per line ----------
  const lineLabels: Record<string, { key: string; label: string; self: string }> = {
    [GRAPH_I]: { key: 'P', label: 'Line P (Paling)', self: 'Mask Public Self' },
    [GRAPH_II]: { key: 'K', label: 'Line K (Kurang)', self: 'Core Private Self' },
    [GRAPH_III]: { key: '-', label: 'Line - (P dikurangi K)', self: 'Mirror Perceived Self' },
  };

  const parsedRules: ParsedRule[] = [];
  let ruleError: string | null = null;
  try {
    for (const r of input.profileRules ?? []) {
      parsedRules.push({
        ruleNumber: r.ruleNumber,
        expression: parseRuleExpression(r.expression, r.ruleNumber),
      });
    }
  } catch (e) {
    ruleError = e instanceof Error ? e.message : 'Rumus profil tidak valid.';
  }

  const profileByNumber = new Map((input.profiles ?? []).map((p) => [p.profileNumber, p]));

  type LineProfile = {
    line: string;
    self: string;
    scores: Record<string, number | null>;
    profileNumber: number | null;
    discCode: string | null;
    personality: string | null;
    details: string[];
    professions: string | null;
    description: string | null;
  };

  const lineProfiles: LineProfile[] = [];
  const ruleColumns: Record<string, Array<{ ruleNumber: number; value: 0 | 1 }>> = {};

  for (const set of [GRAPH_I, GRAPH_II, GRAPH_III]) {
    const meta = lineLabels[set];
    const lineScores: Record<string, number | null> = Object.fromEntries(
      dimensions.map((d) => [d, normedBySet[set][d]]),
    );

    let profileNumber: number | null = null;
    if (parsedRules.length > 0 && !ruleError) {
      const match = evaluateProfileRules(lineScores, parsedRules);
      profileNumber = match.ruleNumber;
      ruleColumns[meta.key] = match.columns;
    }

    const ref = profileNumber !== null ? profileByNumber.get(profileNumber) : undefined;
    lineProfiles.push({
      line: meta.key,
      self: meta.self,
      scores: lineScores,
      profileNumber,
      discCode: ref?.discCode ?? null,
      personality: ref?.personality ?? null,
      details: ref?.details ?? [],
      professions: ref?.professions ?? null,
      description: ref?.description ?? null,
    });
  }

  if (ruleError) {
    warnings.push(`Rumus penentuan profil bermasalah: ${ruleError}`);
  } else if (parsedRules.length === 0) {
    warnings.push(
      'Rumus penentuan No Profil belum diimport, jadi Mask Public Self / Core Private Self / ' +
        'Mirror Perceived Self belum bisa ditentukan.',
    );
  }

  const unresolved = lineProfiles.filter((p) => p.profileNumber === null);
  if (parsedRules.length > 0 && !ruleError && unresolved.length > 0) {
    warnings.push(
      `Tidak ada kolom rumus yang bernilai 1 untuk line ${unresolved.map((p) => p.line).join(', ')}. ` +
        'Kombinasi skor ini tidak tercakup ke-40 rumus — perlu penilaian psikolog.',
    );
  }

  const missingRef = lineProfiles.filter((p) => p.profileNumber !== null && !p.personality);
  if (missingRef.length > 0) {
    warnings.push(
      `Isi rujukan No Profil ${missingRef.map((p) => p.profileNumber).join(', ')} belum tersedia. ` +
        'Import file rujukan profil untuk menampilkan personality dan deskripsi.',
    );
  }

  steps.push({
    step: 9,
    label: 'Cari No Profil lewat 40 kolom rumus',
    description:
      'Skor standar tiap line diuji ke 40 rumus secara berurutan. Nomor kolom PERTAMA ' +
      'yang bernilai 1 menjadi No Profil line tersebut — sama seperti membaca lembar kerja HRD ' +
      'dari kolom 1 ke kanan.',
    formula: 'NoProfil(line) = min{ n : rumus_n(D,I,S,C) = 1 }',
    input: Object.fromEntries(lineProfiles.map((p) => [p.line, p.scores])),
    output: Object.fromEntries(lineProfiles.map((p) => [p.line, p.profileNumber])),
    notes: [
      'Rumus memakai skor standar hasil konversi, bukan tally mentah.',
      ...(Object.keys(ruleColumns).length > 0
        ? [
            `Kolom bernilai 1: ${Object.entries(ruleColumns)
              .map(
                ([line, cols]) =>
                  `${line} -> ${cols.filter((c) => c.value === 1).map((c) => c.ruleNumber).join(', ') || 'tidak ada'}`,
              )
              .join(' | ')}`,
          ]
        : []),
    ],
  });

  // ---------- Langkah 10: petakan No Profil ke rujukan kepribadian ----------
  const mirror = lineProfiles.find((p) => p.line === '-') ?? null;

  steps.push({
    step: 10,
    label: 'Petakan No Profil ke rujukan kepribadian',
    description:
      'Line P menjadi Mask Public Self, Line K menjadi Core Private Self, dan Line - menjadi ' +
      'Mirror Perceived Self. Deskripsi Kepribadian diambil dari profil Line -.',
    input: Object.fromEntries(lineProfiles.map((p) => [p.line, p.profileNumber])),
    output: Object.fromEntries(
      lineProfiles.map((p) => [p.self, p.personality ? `${p.profileNumber} — ${p.personality}` : null]),
    ),
    notes: mirror?.description
      ? undefined
      : ['Deskripsi Kepribadian belum tersedia karena rujukan profil Line - belum ada.'],
  });

  const summary = {
    code,
    primaryDimension: primary,
    secondaryDimension: secondary,
    maskPublicSelf: lineProfiles.find((p) => p.line === 'P') ?? null,
    corePrivateSelf: lineProfiles.find((p) => p.line === 'K') ?? null,
    mirrorPerceivedSelf: mirror,
    /// Deskripsi Kepribadian dirujuk dari profil Line - (Mirror Perceived Self).
    deskripsiKepribadian: mirror?.description ?? null,
    scale: input.norm ? `Skor standar dari norma ${input.norm.name} v${input.norm.version}` : null,
    normTable: input.norm ? `${input.norm.name} v${input.norm.version}` : null,
    blocksAnswered: input.items.length - unanswered.length,
    blocksTotal: input.items.length,
    // Setara kolom "*" pada lembar skoring manual.
    nonScoringPicks: { paling: nonScoringMost.length, kurang: nonScoringLeast.length },
    profile: dimensions.map((d) => ({
      dimension: d,
      graphI: { raw: mostTally[d], normed: normedBySet[GRAPH_I][d] },
      graphII: { raw: leastTally[d], normed: normedBySet[GRAPH_II][d] },
      graphIII: { raw: diffTally[d], normed: normedBySet[GRAPH_III][d] },
      category: finalScores.find((s) => s.dimension === d && s.scoreSet === GRAPH_III)?.categoryLabel ?? null,
      rank: ranked.get(d) ?? null,
    })),
  };

  const result: ScoringResult = { finalScores, calculationSteps: steps, summary, contributions, warnings };
  return result;
};

function readDimensions(input: ScoringInput): string[] {
  const fromConfig = input.config?.dimensions;
  if (Array.isArray(fromConfig) && fromConfig.every((d) => typeof d === 'string') && fromConfig.length > 0) {
    return fromConfig as string[];
  }
  return DEFAULT_DIMENSIONS;
}

/**
 * Apakah pilihan ini menghasilkan nilai pada kelompok skor tertentu.
 * Array kosong berarti berlaku untuk semua kelompok — lihat
 * TestItemOption.scoreSets.
 */
function scoresIn(option: { scoreSets?: string[] }, scoreSet: string) {
  const sets = option.scoreSets;
  if (!sets || sets.length === 0) return true;
  return sets.includes(scoreSet);
}

function sum(tally: Record<string, number>) {
  return Object.values(tally).reduce((a, b) => a + b, 0);
}

/** Membandingkan dua dimensi: skor standar lebih diutamakan, fallback ke tally. */
function compareForRank(
  normedA: number | null,
  rawA: number,
  normedB: number | null,
  rawB: number,
) {
  if (normedA !== null && normedB !== null) return normedB - normedA;
  return rawB - rawA;
}

function rankWithin(scores: DimensionScore[], scoreSet: string) {
  const subset = scores
    .filter((s) => s.scoreSet === scoreSet)
    .slice()
    .sort((a, b) => compareForRank(a.normedScore ?? null, a.rawScore, b.normedScore ?? null, b.rawScore));

  const ranks = new Map<string, number>();
  subset.forEach((s, i) => {
    // Skor sama mendapat peringkat sama.
    const prev = subset[i - 1];
    const sameAsPrev =
      prev &&
      (prev.normedScore ?? prev.rawScore) === (s.normedScore ?? s.rawScore);
    ranks.set(s.dimension, sameAsPrev ? (ranks.get(prev.dimension) ?? i + 1) : i + 1);
  });
  return ranks;
}

function findTies(dimensions: string[], tally: Record<string, number>) {
  const sorted = [...dimensions].sort((a, b) => tally[b] - tally[a]);
  const top = tally[sorted[0]];
  const tied = sorted.filter((d) => tally[d] === top);
  return tied.length > 1 ? tied : [];
}

function buildValidationNotes(args: {
  unanswered: number[];
  incomplete: number[];
  late: number[];
  orphanCount: number;
}) {
  const notes: string[] = [];
  if (args.unanswered.length > 0) notes.push(`Blok tanpa jawaban: ${args.unanswered.join(', ')}.`);
  if (args.incomplete.length > 0) {
    notes.push(`Blok terisi sebagian: ${args.incomplete.join(', ')} — pilihan yang ada tetap dihitung.`);
  }
  if (args.late.length > 0) notes.push(`Jawaban lewat deadline: ${args.late.join(', ')}.`);
  if (args.orphanCount > 0) {
    notes.push(`${args.orphanCount} jawaban merujuk soal non-aktif dan diabaikan.`);
  }
  return notes.length > 0 ? notes : undefined;
}
