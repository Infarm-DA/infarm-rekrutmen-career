import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scoreBelbin } from '../src/lib/scoring/belbin';
import type { ScoringInput } from '../src/lib/scoring/types';

/**
 * Verifikasi engine scoring Belbin memakai BANK SOAL ASLI dari CSV, tanpa
 * menyentuh database.
 *
 *   npm run verify:belbin
 *
 * Kasus utamanya adalah contoh perhitungan manual HRD: rekap poin per soal
 * pada dokumen harus menghasilkan total, peringkat, dan tiga peran teratas
 * yang sama persis.
 */

const ROLES = ['IM', 'CO', 'SH', 'PL', 'RI', 'ME', 'TW', 'CF', 'SP'] as const;
const POINTS_PER_ITEM = 10;

// ---------- muat bank soal asli ----------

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
    if (ch === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else q = !q;
    } else if (ch === ',' && !q) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function loadItems(): Item[] {
  const lines = readFileSync(resolve('prisma/data/belbin-items.csv'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  lines.shift();

  const byItem = new Map<number, Option[]>();
  for (const line of lines) {
    const [soal, , optionKey, statement, peran] = splitCsvLine(line);
    const n = Number(soal);
    const list = byItem.get(n) ?? [];
    list.push({
      id: `item-${n}-${optionKey}`,
      optionKey,
      dimension: peran.toUpperCase(),
      statement,
      weight: 1,
      scoreSets: [],
    });
    byItem.set(n, list);
  }

  return [...byItem.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, options]) => ({ id: `item-${n}`, itemNumber: n, options }));
}

const items = loadItems();

/** option_key pernyataan berperan `role` pada soal tertentu. */
function keyFor(item: Item, role: string) {
  return item.options.find((o) => o.dimension === role)?.optionKey ?? null;
}

/** Membangun input dari rekap "soal -> {peran: poin}". */
function build(sheet: Record<number, Partial<Record<string, number>>>): ScoringInput {
  return {
    items,
    responses: items
      .filter((item) => sheet[item.itemNumber] !== undefined)
      .map((item) => {
        const allocations: Record<string, number> = {};
        for (const [role, points] of Object.entries(sheet[item.itemNumber] ?? {})) {
          const key = keyFor(item, role);
          if (key && points) allocations[key] = points;
        }
        return {
          testItemId: item.id,
          itemNumber: item.itemNumber,
          answer: { allocations },
          isLate: false,
        };
      }),
    config: { dimensions: [...ROLES], pointsPerItem: POINTS_PER_ITEM, topRoles: 3 },
    norm: null,
    dimensionRefs: ROLES.map((r, i) => ({
      dimension: r,
      name: r,
      strengths: [],
      weaknesses: [],
      sortOrder: i,
    })),
  };
}

let failures = 0;
function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) console.log(`  ok   ${name}`);
  else {
    failures += 1;
    console.log(`  FAIL ${name}`);
    if (detail !== undefined) console.log(`       ${JSON.stringify(detail)}`);
  }
}

const totalOf = (out: ReturnType<typeof scoreBelbin>, role: string) =>
  out.finalScores.find((s) => s.dimension === role)!.rawScore;
const rankOf = (out: ReturnType<typeof scoreBelbin>, role: string) =>
  out.finalScores.find((s) => s.dimension === role)!.rank;

// ---------- Bagian 1: integritas bank soal ----------
console.log(`\nBagian 1 — integritas bank soal (${items.length} soal)`);
{
  check('7 soal terbaca', items.length === 7, items.length);
  check(
    'Setiap soal punya 9 pernyataan',
    items.every((i) => i.options.length === 9),
    items.filter((i) => i.options.length !== 9).map((i) => i.itemNumber),
  );
  check(
    'Setiap soal memuat kesembilan peran tepat satu kali',
    items.every((i) => [...new Set(i.options.map((o) => o.dimension))].sort().join(',') === [...ROLES].sort().join(',')),
    items
      .filter(
        (i) => [...new Set(i.options.map((o) => o.dimension))].sort().join(',') !== [...ROLES].sort().join(','),
      )
      .map((i) => i.itemNumber),
  );
  check(
    'Semua pernyataan terisi',
    items.every((i) => i.options.every((o) => o.statement.length > 0)),
  );
  console.log(`       Total poin yang dibagikan kandidat: ${items.length} x ${POINTS_PER_ITEM} = ${items.length * POINTS_PER_ITEM}`);
}

// ---------- Bagian 2: contoh perhitungan manual HRD ----------
// Rekap pada dokumen:
//   soal 1: RI 2, ME 8      soal 5: ME 3, TW 7
//   soal 2: CO 2, ME 5, TW 3 soal 6: IM 2, SP 8
//   soal 3: ME 4, CF 6      soal 7: SH 7, RI 3
//   soal 4: TW 10
console.log('\nBagian 2 — contoh perhitungan manual HRD');
{
  const out = scoreBelbin(
    build({
      1: { RI: 2, ME: 8 },
      2: { CO: 2, ME: 5, TW: 3 },
      3: { ME: 4, CF: 6 },
      4: { TW: 10 },
      5: { ME: 3, TW: 7 },
      6: { IM: 2, SP: 8 },
      7: { SH: 7, RI: 3 },
    }),
  );

  const expectedTotals: Record<string, number> = {
    IM: 2, CO: 2, SH: 7, PL: 0, RI: 5, ME: 20, TW: 20, CF: 6, SP: 8,
  };
  for (const [role, total] of Object.entries(expectedTotals)) {
    check(`Total ${role} = ${total}`, totalOf(out, role) === total, totalOf(out, role));
  }

  const expectedRanks: Record<string, number> = {
    IM: 7, CO: 8, SH: 4, PL: 9, RI: 6, ME: 1, TW: 2, CF: 5, SP: 3,
  };
  for (const [role, rank] of Object.entries(expectedRanks)) {
    check(`Peringkat ${role} = ${rank}`, rankOf(out, role) === rank, rankOf(out, role));
  }

  const top = (out.summary.topRoles as Array<{ dimension: string }>).map((r) => r.dimension);
  check('Tiga teratas = ME, TW, SP', top.join(',') === 'ME,TW,SP', top);
  check('Total poin 70', out.summary.totalPoin === 70, out.summary.totalPoin);
  check('Audit trail 3 langkah', out.calculationSteps.length === 3, out.calculationSteps.length);
  // 2+3+2+1+2+2+2 pernyataan yang diberi poin pada ketujuh soal.
  check(
    'Kontribusi tercatat per pernyataan yang diberi poin',
    out.contributions.length === 14,
    out.contributions.length,
  );
  check(
    'Skor seri ME/TW di luar batas tiga besar tidak memicu peringatan seri',
    !out.warnings.some((w) => w.includes('batas tiga peran teratas')),
    out.warnings,
  );
  check('Tidak ada peringatan norma', !out.warnings.some((w) => w.includes('norma')));
}

// ---------- Bagian 3: soal belum genap 10 ----------
console.log('\nBagian 3 — soal yang poinnya belum genap');
{
  const out = scoreBelbin(build({ 1: { ME: 8 }, 2: { TW: 10 } }));
  check('Peringatan soal tidak dijawab muncul', out.warnings.some((w) => w.includes('tidak dijawab')));
  check(
    'Peringatan soal berjumlah 8 poin muncul',
    out.warnings.some((w) => w.includes('Soal 1 berjumlah 8 poin')),
    out.warnings,
  );
  check('Poin yang ada tetap dihitung', totalOf(out, 'ME') === 8 && totalOf(out, 'TW') === 10);
}

// ---------- Bagian 4: seri tepat di batas tiga besar ----------
console.log('\nBagian 4 — seri tepat di batas tiga besar');
{
  // ME 20, TW 20, lalu SP/CF/PL sama-sama 10 — peringkat 3 dan 4 bernilai sama,
  // sehingga batas tiga besar jatuh di tengah skor yang seri.
  const out = scoreBelbin(
    build({
      1: { ME: 10 },
      2: { ME: 10 },
      3: { TW: 10 },
      4: { TW: 10 },
      5: { SP: 10 },
      6: { CF: 10 },
      7: { PL: 10 },
    }),
  );
  check(
    'Peringatan seri di batas tiga besar muncul',
    out.warnings.some((w) => w.includes('batas tiga peran teratas')),
    out.warnings,
  );
}

// ---------- Bagian 5: total selalu 10 per soal pada 200 pola acak ----------
console.log('\nBagian 5 — konsistensi pada 200 pola acak');
{
  let consistent = true;
  let seed = 987654;
  const rand = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };

  for (let t = 0; t < 200; t++) {
    const sheet: Record<number, Partial<Record<string, number>>> = {};
    for (let soal = 1; soal <= items.length; soal++) {
      let left = POINTS_PER_ITEM;
      const alloc: Partial<Record<string, number>> = {};
      while (left > 0) {
        const role = ROLES[rand(ROLES.length)];
        const give = 1 + rand(left);
        alloc[role] = (alloc[role] ?? 0) + give;
        left -= give;
      }
      sheet[soal] = alloc;
    }

    const out = scoreBelbin(build(sheet));
    if (out.summary.totalPoin !== items.length * POINTS_PER_ITEM) consistent = false;

    const ranks = out.finalScores.map((s) => s.rank).sort((a, b) => (a ?? 0) - (b ?? 0));
    if (ranks.join(',') !== '1,2,3,4,5,6,7,8,9') consistent = false;
    if (out.warnings.some((w) => w.includes('seharusnya 10'))) consistent = false;
  }

  check('Total selalu 70 dan peringkat selalu 1..9 tanpa kembar', consistent);
}

console.log(failures === 0 ? '\nSemua pemeriksaan lolos.' : `\n${failures} pemeriksaan GAGAL.`);
process.exit(failures === 0 ? 0 : 1);
