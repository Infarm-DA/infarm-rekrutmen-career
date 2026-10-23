import './_sasaran-db';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

/**
 * Import item bank DISC beserta kunci skoringnya.
 *
 *   npm run import:disc-items -- prisma/data/disc-items.csv
 *
 * Format kolom: block,option_key,statement,dimensi_p,dimensi_k
 *
 *   block       : 1..N, tiap blok WAJIB punya tepat 4 baris
 *   option_key  : A|B|C|D mengikuti URUTAN TAMPIL pernyataan dalam blok.
 *                 JANGAN diubah setelah ada kandidat mengerjakan — raw_responses
 *                 menyimpan key ini, jadi mengubahnya menggeser arti jawaban lama.
 *   statement   : teks pernyataan. Bungkus tanda kutip kalau memuat koma.
 *   dimensi_p   : D|I|S|C kalau pernyataan ini di-skor saat dipilih "Paling",
 *                 atau "*" kalau tidak menghasilkan nilai di Graph I.
 *   dimensi_k   : idem untuk pilihan "Kurang" / Graph II.
 *
 * Kedua kolom dipetakan ke TestItemOption:
 *   dimension = huruf yang muncul (P dan K wajib menyebut huruf yang sama)
 *   scoreSets = ["GRAPH_I"] / ["GRAPH_II"] / ["GRAPH_I","GRAPH_II"]
 *
 * Yang membuat import DITOLAK — semuanya kesalahan yang tidak menimbulkan
 * gejala apa pun kalau lolos, tapi menggeser skor seluruh blok:
 *   - blok tidak berisi tepat 4 baris
 *   - satu blok tidak memuat D, I, S, C tepat satu kali
 *   - dimensi_p dan dimensi_k menyebut huruf berbeda pada baris yang sama
 *   - kedua kolom "*" (pernyataan tidak pernah menghasilkan nilai)
 *   - statement kosong / option_key duplikat / nomor blok bolong
 */

const DIMENSIONS = ['D', 'I', 'S', 'C'] as const;
const TEST_CODE = 'DISC';
const STAR = '*';
const GRAPH_I = 'GRAPH_I';
const GRAPH_II = 'GRAPH_II';

type Row = {
  line: number;
  block: number;
  optionKey: string;
  statement: string;
  dimensiP: string;
  dimensiK: string;
};

function parseCsv(path: string): Row[] {
  const text = readFileSync(path, 'utf8').replace(/^﻿/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines.shift();
  if (!header) throw new Error('CSV kosong.');

  const expected = ['block', 'option_key', 'statement', 'dimensi_p', 'dimensi_k'];
  const cols = header.split(',').map((c) => c.trim().toLowerCase());
  if (cols.length !== expected.length || expected.some((c, i) => cols[i] !== c)) {
    throw new Error(`Header harus:\n  ${expected.join(',')}\nditemukan:\n  ${cols.join(',')}`);
  }

  return lines.map((line, i) => {
    const cells = splitCsvLine(line);
    if (cells.length !== expected.length) {
      throw new Error(
        `Baris ${i + 2}: ada ${cells.length} kolom, seharusnya ${expected.length}. ` +
          'Kalau statement memuat koma, bungkus dengan tanda kutip.',
      );
    }
    const [block, optionKey, statement, dimensiP, dimensiK] = cells;
    if (!/^\d+$/.test(block)) throw new Error(`Baris ${i + 2}: kolom block "${block}" bukan angka.`);
    return {
      line: i + 2,
      block: Number(block),
      optionKey: optionKey.toUpperCase(),
      statement,
      dimensiP: dimensiP.toUpperCase(),
      dimensiK: dimensiK.toUpperCase(),
    };
  });
}

/** Pembagi CSV yang menghormati tanda kutip, supaya koma dalam statement aman. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

/** Menentukan dimensi + kelompok skor dari sepasang kolom P/K. */
function resolveScoring(row: Row): { dimension: string; scoreSets: string[] } | string {
  const p = row.dimensiP;
  const k = row.dimensiK;

  const validP = p === STAR || (DIMENSIONS as readonly string[]).includes(p);
  const validK = k === STAR || (DIMENSIONS as readonly string[]).includes(k);
  if (!validP) return `Baris ${row.line}: dimensi_p "${p}" harus D, I, S, C, atau *.`;
  if (!validK) return `Baris ${row.line}: dimensi_k "${k}" harus D, I, S, C, atau *.`;

  if (p === STAR && k === STAR) {
    return (
      `Baris ${row.line} (blok ${row.block}${row.optionKey}): kedua kolom bertanda "*", ` +
      'jadi pernyataan ini tidak pernah menghasilkan nilai. Periksa kunci skoring.'
    );
  }
  if (p !== STAR && k !== STAR && p !== k) {
    return (
      `Baris ${row.line} (blok ${row.block}${row.optionKey}): dimensi_p "${p}" dan dimensi_k "${k}" ` +
      'berbeda. Engine saat ini mengasumsikan satu pernyataan hanya mewakili satu dimensi. ' +
      'Kalau instrumen Anda memang memetakan Paling dan Kurang ke dimensi berbeda, ' +
      'formula scoring perlu disesuaikan lebih dulu.'
    );
  }

  const dimension = p !== STAR ? p : k;
  const scoreSets: string[] = [];
  if (p !== STAR) scoreSets.push(GRAPH_I);
  if (k !== STAR) scoreSets.push(GRAPH_II);
  return { dimension, scoreSets };
}

type PreparedOption = {
  optionKey: string;
  statement: string;
  dimension: string;
  scoreSets: string[];
  displayOrder: number;
};

function prepare(rows: Row[]) {
  const errors: string[] = [];
  const blocks = new Map<number, PreparedOption[]>();

  for (const row of rows) {
    if (!row.statement) {
      errors.push(`Baris ${row.line} (blok ${row.block}${row.optionKey}): statement kosong.`);
      continue;
    }
    const resolved = resolveScoring(row);
    if (typeof resolved === 'string') {
      errors.push(resolved);
      continue;
    }
    const list = blocks.get(row.block) ?? [];
    list.push({
      optionKey: row.optionKey,
      statement: row.statement,
      dimension: resolved.dimension,
      scoreSets: resolved.scoreSets,
      displayOrder: list.length + 1,
    });
    blocks.set(row.block, list);
  }

  const numbers = [...blocks.keys()].sort((a, b) => a - b);
  numbers.forEach((n, i) => {
    if (n !== i + 1) errors.push(`Nomor blok harus urut 1..N tanpa bolong — masalah di blok ${n}.`);
  });

  for (const [block, options] of blocks) {
    if (options.length !== 4) {
      errors.push(`Blok ${block} punya ${options.length} pilihan, seharusnya 4.`);
      continue;
    }
    const dims = options.map((o) => o.dimension).sort();
    if (dims.join('') !== [...DIMENSIONS].sort().join('')) {
      errors.push(
        `Blok ${block}: harus memuat D, I, S, dan C tepat satu kali — ditemukan ${dims.join(',')}.`,
      );
    }
    if (new Set(options.map((o) => o.optionKey)).size !== options.length) {
      errors.push(`Blok ${block}: option_key duplikat.`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Import dibatalkan, ${errors.length} masalah:\n- ${errors.join('\n- ')}`);
  }
  return blocks;
}

/** Ringkasan cakupan kunci skoring — angka ini sebaiknya dicocokkan ke manual instrumen. */
function reportCoverage(blocks: Map<number, PreparedOption[]>) {
  const count = (scoreSet: string) => {
    const per: Record<string, number> = { D: 0, I: 0, S: 0, C: 0 };
    for (const options of blocks.values()) {
      for (const o of options) if (o.scoreSets.includes(scoreSet)) per[o.dimension] += 1;
    }
    return per;
  };

  const g1 = count(GRAPH_I);
  const g2 = count(GRAPH_II);
  const total = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0);

  console.log('\nTally maksimum yang mungkin dicapai per dimensi:');
  console.log(`  Graph I  (Paling) : D=${g1.D} I=${g1.I} S=${g1.S} C=${g1.C}  (${total(g1)} dari ${blocks.size * 4} pernyataan)`);
  console.log(`  Graph II (Kurang) : D=${g2.D} I=${g2.I} S=${g2.S} C=${g2.C}  (${total(g2)} dari ${blocks.size * 4} pernyataan)`);
  console.log('  Cocokkan angka ini dengan batas atas tabel norma Anda.');
}

async function main() {
  const arg = process.argv[2] ?? 'prisma/data/disc-items.csv';
  const rows = parseCsv(resolve(arg));
  const blocks = prepare(rows);

  const prisma = new PrismaClient();
  try {
    const def = await prisma.testDefinition.findFirst({
      where: { code: TEST_CODE, isActive: true },
      orderBy: { version: 'desc' },
    });
    if (!def) throw new Error(`Definisi test ${TEST_CODE} belum ada. Jalankan npm run db:seed dulu.`);

    const usedAlready = await prisma.rawResponse.count({
      where: { testItem: { testDefinitionId: def.id } },
    });
    if (usedAlready > 0) {
      throw new Error(
        `Bank soal ${TEST_CODE} v${def.version} sudah dipakai ${usedAlready} jawaban kandidat. ` +
          'Jangan menimpanya — buat TestDefinition versi baru supaya hasil lama tetap bisa diaudit.',
      );
    }

    // Batas waktu dinaikkan dari default 5 detik: 24 blok = 24 insert berantai
    // ke database yang berada di server lain.
    await prisma.$transaction(
      async (tx) => {
      await tx.testItem.deleteMany({ where: { testDefinitionId: def.id } });

      for (const [block, options] of [...blocks].sort((a, b) => a[0] - b[0])) {
        await tx.testItem.create({
          data: {
            testDefinitionId: def.id,
            itemNumber: block,
            options: {
              create: options.map((o) => ({
                optionKey: o.optionKey,
                statement: o.statement,
                dimension: o.dimension,
                scoreSets: o.scoreSets,
                displayOrder: o.displayOrder,
              })),
            },
          },
        });
      }
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    console.log(`Berhasil import ${blocks.size} blok ke ${TEST_CODE} v${def.version}.`);
    reportCoverage(blocks);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
