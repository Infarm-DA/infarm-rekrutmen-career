import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scoreDisc } from '../src/lib/scoring/disc';
import {
  evaluateProfileRules,
  parseRuleExpression,
  type ParsedRule,
} from '../src/lib/scoring/profile-rules';
import type { NormLookup, ScoringInput } from '../src/lib/scoring/types';
import { normaBerkas } from './_norma-berkas';
import { isiTafsirBerkas } from './_tafsir-berkas';
import { masukanEngine } from '../src/lib/tafsir';

/**
 * Verifikasi engine scoring DISC memakai ITEM BANK & TABEL NORMA ASLI dari CSV,
 * tanpa menyentuh database.
 *
 *   npm run verify:disc
 *
 * Selain menguji engine, script ini memeriksa konsistensi kunci skoring hasil
 * transkripsi: setiap blok memuat D-I-S-C tepat sekali, dan tally maksimum tiap
 * dimensi tidak melampaui cakupan tabel norma.
 */

const DIMENSIONS = ['D', 'I', 'S', 'C'] as const;
const GRAPH_I = 'GRAPH_I';
const GRAPH_II = 'GRAPH_II';
const GRAPH_III = 'GRAPH_III';

// ---------- muat item bank asli ----------

type Option = {
  id: string;
  optionKey: string;
  dimension: string;
  statement: string;
  weight: number;
  scoreSets: string[];
};
type Item = { id: string; itemNumber: number; options: Option[] };

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') q = !q;
    else if (ch === ',' && !q) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function loadItems(): Item[] {
  const lines = readFileSync(resolve('prisma/data/disc-items.csv'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  lines.shift();

  const byBlock = new Map<number, Option[]>();
  for (const line of lines) {
    const [block, optionKey, statement, p, k] = splitCsvLine(line);
    const scoreSets: string[] = [];
    if (p !== '*') scoreSets.push(GRAPH_I);
    if (k !== '*') scoreSets.push(GRAPH_II);
    const dimension = p !== '*' ? p : k;

    const n = Number(block);
    const list = byBlock.get(n) ?? [];
    list.push({
      id: `item-${n}-${optionKey}`,
      optionKey,
      dimension,
      statement,
      weight: 1,
      scoreSets,
    });
    byBlock.set(n, list);
  }

  return [...byBlock.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, options]) => ({ id: `item-${n}`, itemNumber: n, options }));
}

const items = loadItems();
const BLOCKS = items.length;

/** Berapa banyak blok yang men-skor dimensi tertentu pada graph tertentu. */
function coverage(scoreSet: string) {
  const per: Record<string, number> = { D: 0, I: 0, S: 0, C: 0 };
  for (const item of items) {
    for (const o of item.options) if (o.scoreSets.includes(scoreSet)) per[o.dimension] += 1;
  }
  return per;
}

/** option_key pernyataan berdimensi `dim` di blok tertentu. */
function keyFor(item: Item, dim: string) {
  return item.options.find((o) => o.dimension === dim)?.optionKey ?? null;
}

// ---------- muat norma asli lewat jalur aplikasi ----------
// Pembaca importer + keBand() + pencari aplikasi (toLookup) — bukan pencari
// tiruan, supaya yang diuji pencarian yang sama dengan produksi.
function loadNormFromCsv(): NormLookup {
  return normaBerkas('DISC');
}

const norm = loadNormFromCsv();
const MAX_NORM_TALLY = 20;

// ---------- muat rumus penentuan profil ----------

// Lewat pembaca tafsir yang SAMA dengan importer & layar (1 November 2026),
// lalu `masukanEngine()` — bentuk yang diterima engine dari run.ts.
function loadRules(): ParsedRule[] {
  const isi = isiTafsirBerkas('DISC');
  return (masukanEngine(isi).profileRules ?? []).map((r) => ({
    ruleNumber: r.ruleNumber,
    expression: parseRuleExpression(r.expression, r.ruleNumber),
  }));
}

// ---------- kerangka pemeriksaan ----------

let failures = 0;
function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures += 1;
    console.log(`  FAIL ${name}`);
    if (detail !== undefined) console.log(`       ${JSON.stringify(detail)}`);
  }
}

type Pick = { most: string | null; least: string | null };

/** Membangun input dari pilihan per blok yang dinyatakan sebagai DIMENSI. */
function build(picks: Pick[], useNorm: boolean): ScoringInput {
  return {
    items,
    responses: picks.map((p, i) => {
      const item = items[i];
      return {
        testItemId: item.id,
        itemNumber: item.itemNumber,
        answer: {
          most: p.most ? keyFor(item, p.most) : null,
          least: p.least ? keyFor(item, p.least) : null,
        },
        isLate: false,
      };
    }),
    config: { dimensions: [...DIMENSIONS] },
    norm: useNorm ? norm : null,
  };
}

const raw = (out: ReturnType<typeof scoreDisc>, dim: string, set: string) =>
  out.finalScores.find((s) => s.dimension === dim && s.scoreSet === set)!.rawScore;

// ---------- Bagian 1: integritas item bank ----------
console.log(`\nBagian 1 — integritas item bank (${BLOCKS} blok)`);
{
  check('24 blok terbaca', BLOCKS === 24, BLOCKS);
  check(
    'Setiap blok punya 4 pilihan',
    items.every((i) => i.options.length === 4),
    items.filter((i) => i.options.length !== 4).map((i) => i.itemNumber),
  );
  check(
    'Setiap blok memuat D, I, S, C tepat satu kali',
    items.every(
      (i) => [...new Set(i.options.map((o) => o.dimension))].sort().join('') === 'CDIS',
    ),
    items
      .filter((i) => [...new Set(i.options.map((o) => o.dimension))].sort().join('') !== 'CDIS')
      .map((i) => i.itemNumber),
  );
  check(
    'Tidak ada pernyataan yang tidak menghasilkan nilai di kedua graph',
    items.every((i) => i.options.every((o) => o.scoreSets.length > 0)),
  );
  check(
    'Semua statement terisi',
    items.every((i) => i.options.every((o) => o.statement.length > 0)),
  );

  const g1 = coverage(GRAPH_I);
  const g2 = coverage(GRAPH_II);
  console.log(`       Graph I  (Paling): D=${g1.D} I=${g1.I} S=${g1.S} C=${g1.C}`);
  console.log(`       Graph II (Kurang): D=${g2.D} I=${g2.I} S=${g2.S} C=${g2.C}`);

  // Tabel norma berhenti di tally 20. Sebagian dimensi bisa melampauinya
  // (D pada Graph II mencapai 21), jadi yang harus dijamin bukan "tidak pernah
  // melampaui" melainkan "tetap dapat skor standar saat melampaui" — band
  // terakhir sengaja dibuat terbuka ke atas.
  const beyond = [
    ...Object.entries(g1).map(([d, v]) => ({ scoreSet: GRAPH_I, dimension: d, max: v })),
    ...Object.entries(g2).map(([d, v]) => ({ scoreSet: GRAPH_II, dimension: d, max: v })),
  ].filter((e) => e.max > MAX_NORM_TALLY);

  if (beyond.length > 0) {
    console.log(
      `       Catatan: ${beyond
        .map((e) => `${e.dimension} pada ${e.scoreSet} bisa mencapai ${e.max}`)
        .join(', ')} — di atas baris terakhir tabel norma (${MAX_NORM_TALLY}).`,
    );
  }

  check(
    'Tally maksimum tiap dimensi tetap mendapat skor standar',
    [...beyond, { scoreSet: GRAPH_I, dimension: 'D', max: g1.D }].every(
      (e) => norm.resolveScale(e.dimension, e.scoreSet, e.max)?.normedScore != null,
    ),
    beyond,
  );
}

// ---------- Bagian 2: tally mengikuti kunci skoring ----------
console.log('\nBagian 2 — tanda "*" benar-benar tidak menghasilkan nilai');
{
  const g1 = coverage(GRAPH_I);
  const g2 = coverage(GRAPH_II);

  // Kandidat memilih D sebagai Paling dan S sebagai Kurang di SETIAP blok.
  const out = scoreDisc(build(Array.from({ length: BLOCKS }, () => ({ most: 'D', least: 'S' })), true));

  check(
    `Graph I D = ${g1.D} (bukan ${BLOCKS}) karena sebagian blok bertanda "*"`,
    raw(out, 'D', GRAPH_I) === g1.D,
    { didapat: raw(out, 'D', GRAPH_I), diharapkan: g1.D },
  );
  check(
    `Graph II S = ${g2.S} (bukan ${BLOCKS})`,
    raw(out, 'S', GRAPH_II) === g2.S,
    { didapat: raw(out, 'S', GRAPH_II), diharapkan: g2.S },
  );
  check(
    'Pilihan tanpa nilai tercatat di ringkasan',
    (out.summary.nonScoringPicks as { paling: number }).paling === BLOCKS - g1.D,
    out.summary.nonScoringPicks,
  );
  check(
    'Audit trail menyebut pilihan bertanda "*"',
    out.calculationSteps.some((s) => (s.notes ?? []).some((n) => n.includes('"*"'))),
  );
  check('Kode dominan = D', out.summary.code === 'D', out.summary.code);
  check('Ada 12 baris skor (4 dimensi x 3 graph)', out.finalScores.length === 12, out.finalScores.length);
  check('Audit trail 10 langkah', out.calculationSteps.length === 10, out.calculationSteps.length);
  check(
    'Semua skor standar terisi (tabel norma mencakup seluruh tally)',
    out.finalScores.every((s) => s.normedScore !== null),
    out.finalScores.filter((s) => s.normedScore === null),
  );
  check('Kategori kosong karena batas belum dimasukkan', out.finalScores.every((s) => s.category === null));
}

// ---------- Bagian 2b: contoh perhitungan manual HRD ----------
// Lembar skoring HRD:  Line 1  D=1 I=5 S=5 C=6 *=7   (total 24)
//                      Line 2  D=8 I=4 S=3 C=4 *=5   (total 24)
//                      Line 3  D=-7 I=1 S=2 C=2
// Skor standar yang diharapkan:
//                      Line 1  -5,3 / 3,0 / 0,5 / 3,0
//                      Line 2  -1,5 / 0,5 / 4,0 / 2,5
//                      Line 3  -3,0 / 1,0 / 2,0 / 4,0
console.log('\nBagian 2b — cocokkan tabel norma dengan contoh perhitungan manual HRD');
{
  const cases: Array<[string, string, number, number]> = [
    [GRAPH_I, 'D', 1, -5.3],
    [GRAPH_I, 'I', 5, 3],
    [GRAPH_I, 'S', 5, 0.5],
    [GRAPH_I, 'C', 6, 3],
    [GRAPH_II, 'D', 8, -1.5],
    [GRAPH_II, 'I', 4, 0.5],
    [GRAPH_II, 'S', 3, 4],
    [GRAPH_II, 'C', 4, 2.5],
    [GRAPH_III, 'D', -7, -3],
    [GRAPH_III, 'I', 1, 1],
    [GRAPH_III, 'S', 2, 2],
    [GRAPH_III, 'C', 2, 4],
  ];

  for (const [scoreSet, dim, tally, expected] of cases) {
    const got = norm.resolveScale(dim, scoreSet, tally)?.normedScore ?? null;
    check(`${scoreSet} ${dim} tally ${tally} -> ${expected}`, got === expected, { got });
  }

  check(
    'Line 3 BUKAN jumlah skor standar Line 1 + Line 2',
    (norm.resolveScale('D', GRAPH_I, 1)!.normedScore ?? 0) +
      (norm.resolveScale('D', GRAPH_II, 8)!.normedScore ?? 0) !==
      norm.resolveScale('D', GRAPH_III, -7)!.normedScore,
  );
}

// ---------- Bagian 2c: contoh end-to-end HRD ----------
// Lembar kerja HRD (tally P dikoreksi ke 12/4/5/3 agar totalnya 24; dokumen
// menuliskan 11/4/5/2 yang totalnya 22 dan tidak cocok dengan tanda X-nya).
console.log('\nBagian 2c — 40 kolom rumus & No Profil');
{
  const rules: ParsedRule[] = loadRules();

  // Angka persis seperti dokumen HRD.
  const dokumen = {
    P: { D: 3.5, I: 1, S: 0.5, C: -3.5 },
    K: { D: 6.5, I: -2, S: -5.3, C: 0.5 },
    '-': { D: 4.7, I: -1.5, S: -3, C: -0.5 },
  };
  const expected = { P: 10, K: 18, '-': 2 };

  for (const [line, scores] of Object.entries(dokumen)) {
    const match = evaluateProfileRules(scores, rules);
    check(
      `Line ${line} -> No Profil ${expected[line as keyof typeof expected]}`,
      match.ruleNumber === expected[line as keyof typeof expected],
      { didapat: match.ruleNumber, kolomBernilai1: match.columns.filter((c) => c.value === 1).map((c) => c.ruleNumber) },
    );
  }

  // Tally P yang benar menghasilkan skor standar berbeda, tapi No Profil sama.
  const koreksi = {
    P: { D: 4, I: 1, S: 0.5, C: -1.5 },
    '-': { D: 4.85, I: -1.5, S: -3, C: 0 },
  };
  check(
    'Tally P yang dikoreksi tetap menghasilkan No Profil 10',
    evaluateProfileRules(koreksi.P, rules).ruleNumber === 10,
    evaluateProfileRules(koreksi.P, rules).ruleNumber,
  );
  check(
    'Line - yang dikoreksi tetap menghasilkan No Profil 2',
    evaluateProfileRules(koreksi['-'], rules).ruleNumber === 2,
    evaluateProfileRules(koreksi['-'], rules).ruleNumber,
  );

  check('Ada 40 rumus', rules.length === 40, rules.length);

  // Skor yang keempat dimensinya <= 0 memang tidak tercakup rumus mana pun.
  check(
    'Kombinasi semua dimensi <= 0 tidak cocok rumus apa pun (harus ditandai, bukan crash)',
    evaluateProfileRules({ D: -1, I: -2, S: -3, C: -4 }, rules).ruleNumber === null,
  );

  // Semua kombinasi tanda yang mungkin, untuk memetakan cakupan rumus.
  const uncovered: string[] = [];
  const values = [-2, 2];
  for (const d of values)
    for (const i of values)
      for (const s of values)
        for (const c of values) {
          if (evaluateProfileRules({ D: d, I: i, S: s, C: c }, rules).ruleNumber === null) {
            uncovered.push(
              `D${d > 0 ? '+' : '-'} I${i > 0 ? '+' : '-'} S${s > 0 ? '+' : '-'} C${c > 0 ? '+' : '-'}`,
            );
          }
        }
  console.log(
    uncovered.length === 0
      ? '  ok   Semua kombinasi tanda tercakup rumus'
      : `       Catatan: kombinasi tanda tanpa rumus yang cocok: ${uncovered.join(', ')}`,
  );

  // Celah "semua dimensi > 0" bisa benar-benar terjadi, bukan kasus teoretis:
  // tally P D=8 I=5 S=6 C=5 (total 24) menghasilkan 1 / 3 / 1 / 2 — semuanya > 0.
  const semuaPositif = {
    D: norm.resolveScale('D', GRAPH_I, 8)!.normedScore!,
    I: norm.resolveScale('I', GRAPH_I, 5)!.normedScore!,
    S: norm.resolveScale('S', GRAPH_I, 6)!.normedScore!,
    C: norm.resolveScale('C', GRAPH_I, 5)!.normedScore!,
  };
  check(
    'Tally P 8/5/6/5 (total 24) menghasilkan skor standar positif semua',
    Object.values(semuaPositif).every((v) => v > 0),
    semuaPositif,
  );
  console.log(
    `       Kombinasi itu tidak cocok rumus mana pun (No Profil = ${
      evaluateProfileRules(semuaPositif, rules).ruleNumber ?? 'tidak ada'
    }) — engine menandainya sebagai peringatan, bukan menebak.`,
  );
}

// ---------- Bagian 3: jawaban tidak lengkap ----------
console.log('\nBagian 3 — jawaban tidak lengkap & tidak terkirim');
{
  const picks: Pick[] = Array.from({ length: BLOCKS }, () => ({ most: 'I', least: 'C' }));
  picks[5] = { most: 'I', least: null };
  picks[6] = { most: null, least: 'C' };
  const input = build(picks, true);
  input.responses = input.responses.slice(0, BLOCKS - 2); // 2 blok terakhir tidak terkirim

  const out = scoreDisc(input);
  check('Peringatan blok tidak dijawab muncul', out.warnings.some((w) => w.includes('tidak dijawab')));
  check('Peringatan blok terisi sebagian muncul', out.warnings.some((w) => w.includes('sebagian')));
  check('Ringkasan mencatat 22 dari 24 blok', out.summary.blocksAnswered === 22, out.summary.blocksAnswered);
  check(
    'Tally tidak melebihi jumlah blok yang di-skor',
    DIMENSIONS.every((d) => raw(out, d, GRAPH_I) <= coverage(GRAPH_I)[d]),
  );
}

// ---------- Bagian 4: tanpa tabel norma ----------
console.log('\nBagian 4 — tanpa tabel norma');
{
  const out = scoreDisc(build(Array.from({ length: BLOCKS }, () => ({ most: 'C', least: 'D' })), false));
  check('Skor mentah tetap dihitung', out.finalScores.every((s) => Number.isFinite(s.rawScore)));
  check('Skor standar kosong', out.finalScores.every((s) => s.normedScore === null));
  check('Kode dominan tetap ada', out.summary.code === 'C', out.summary.code);
  check('Peringatan norma belum tersedia', out.warnings.some((w) => w.includes('norma')));
}

// ---------- Bagian 5: konsistensi pada 300 pola acak ----------
console.log('\nBagian 5 — konsistensi Graph III pada 300 pola acak');
{
  let consistent = true;
  let tallyWithinCoverage = true;
  let normedAlwaysResolved = true;
  let graphIIIFromTable = true;
  let seed = 12345;
  const rand = (n: number) => {
    // LCG sederhana supaya hasil verifikasi selalu sama di setiap run.
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };

  const g1 = coverage(GRAPH_I);
  const g2 = coverage(GRAPH_II);

  for (let t = 0; t < 300; t++) {
    const picks: Pick[] = Array.from({ length: BLOCKS }, () => {
      const m = rand(4);
      let l = rand(4);
      if (l === m) l = (l + 1) % 4;
      return { most: DIMENSIONS[m], least: DIMENSIONS[l] };
    });
    const out = scoreDisc(build(picks, true));

    for (const d of DIMENSIONS) {
      if (raw(out, d, GRAPH_III) !== raw(out, d, GRAPH_I) - raw(out, d, GRAPH_II)) consistent = false;
      if (raw(out, d, GRAPH_I) > g1[d] || raw(out, d, GRAPH_II) > g2[d]) tallyWithinCoverage = false;

      // Skor standar Graph III harus sama dengan hasil lookup tabel Line 3
      // pada selisih tally — bukan penjumlahan skor standar Line 1 + Line 2.
      const fromTable = norm.resolveScale(d, GRAPH_III, raw(out, d, GRAPH_III))?.normedScore ?? null;
      const produced =
        out.finalScores.find((s) => s.dimension === d && s.scoreSet === GRAPH_III)!.normedScore ??
        null;
      if (produced !== fromTable) graphIIIFromTable = false;
    }
    if (out.finalScores.some((s) => s.normedScore === null)) normedAlwaysResolved = false;
  }

  check('Graph III = Graph I - Graph II selalu terpenuhi', consistent);
  check('Tally tidak pernah melebihi cakupan kunci skoring', tallyWithinCoverage);
  check('Skor standar Graph III selalu diambil dari tabel Line 3', graphIIIFromTable);
  console.log(
    normedAlwaysResolved
      ? '  ok   Tabel norma mencakup semua tally yang muncul'
      : '       Catatan: ada tally yang belum tercakup tabel norma (lihat sel kosong tabel Line 3).',
  );
}

// ---------- Pencocokan profil DI DALAM scoreDisc (audit psikotes 22 Okt 2026, usulan 5) ----------
// Bagian rumus di atas memanggil evaluateProfileRules langsung; build() tidak
// pernah memberi profileRules, jadi rumus yang tidak sampai ke hasil tidak akan
// membuat uji ini gagal — celah sejenis tafsir PAPI. Di sini rumus masuk lewat
// input engine, persis jalur run.ts.
console.log('\nPencocokan profil lewat scoreDisc');
{
  const rumusInput = loadRules().map((r) => ({ ruleNumber: r.ruleNumber, expression: r.expression }));
  const jalan = (pasangan: [string, string][]) =>
    scoreDisc({
      items,
      responses: items.map((item, i) => ({
        testItemId: item.id,
        itemNumber: item.itemNumber,
        answer: { most: pasangan[i][0], least: pasangan[i][1] },
        isLate: false,
      })),
      config: { dimensions: [...DIMENSIONS] },
      norm,
      profileRules: rumusInput,
      profiles: null,
    });
  type Line = { profileNumber: number | null; scores: Record<string, number | null> };
  const tiga = (out: ReturnType<typeof scoreDisc>) => {
    const s = out.summary as Record<string, Line | null>;
    return [s.maskPublicSelf, s.corePrivateSelf, s.mirrorPerceivedSelf];
  };

  // Lembar hitung docs/lembar-hitung/disc.md: Paling = A, Kurang = D di setiap blok.
  const contoh = tiga(jalan(items.map(() => ['A', 'D'] as [string, string])));
  check('Lembar hitung: Line 1 → profil 17', contoh[0]?.profileNumber === 17, contoh[0]);
  check('Lembar hitung: Line 2 → profil 25', contoh[1]?.profileNumber === 25, contoh[1]);
  check('Lembar hitung: Line 3 → profil 25', contoh[2]?.profileNumber === 25, contoh[2]);

  // Pola uji yang membuat Line K tanpa rumus (keempat skor > 0) — peringatan wajib muncul.
  const polaK: [string, string][] = [
    ['C', 'B'], ['B', 'D'], ['C', 'B'], ['C', 'B'], ['B', 'C'], ['A', 'B'], ['C', 'B'], ['B', 'A'],
    ['B', 'A'], ['D', 'A'], ['A', 'D'], ['C', 'B'], ['D', 'A'], ['B', 'C'], ['C', 'D'], ['A', 'B'],
    ['C', 'A'], ['B', 'D'], ['D', 'B'], ['B', 'C'], ['B', 'A'], ['D', 'A'], ['C', 'A'], ['D', 'C'],
  ];
  const outK = jalan(polaK);
  const k = tiga(outK)[1];
  check('Pola ++++ di Line K → tanpa profil', k?.profileNumber === null, k);
  check('… dan peringatan "perlu penilaian psikolog" muncul', outK.warnings.some((w) => w.includes('line K') && w.includes('psikolog')), outK.warnings);

  // 300 pola acak: profil yang dipasang engine = rumus pertama yang cocok atas skor standarnya.
  let seed = 20261022;
  const acak = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n);
  let sepakat = true;
  for (let n = 0; n < 300; n++) {
    const pasangan = items.map((it) => {
      const a = acak(4);
      let c = acak(3);
      if (c >= a) c++;
      return [it.options[a].optionKey, it.options[c].optionKey] as [string, string];
    });
    for (const line of tiga(jalan(pasangan))) {
      if (!line) continue;
      if (line.profileNumber !== evaluateProfileRules(line.scores, loadRules()).ruleNumber) sepakat = false;
    }
  }
  check('300 pola acak: profil di hasil = rumus pertama yang cocok', sepakat);
}

console.log(failures === 0 ? '\nSemua pemeriksaan lolos.' : `\n${failures} pemeriksaan GAGAL.`);
process.exit(failures === 0 ? 0 : 1);
