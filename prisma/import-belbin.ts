import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

/**
 * Import bank soal Belbin dan keterangan sembilan perannya.
 *
 *   npm run import:belbin
 *
 * Sumber:
 *   prisma/data/belbin-items.csv   soal,prompt,option_key,statement,peran
 *   prisma/data/belbin-roles.txt   KODE / PERAN / KELEBIHAN / KEKURANGAN
 *
 * Kolom `prompt` cukup diisi pada baris pertama tiap soal.
 * Kolom `peran` memakai kode dua huruf: IM CO SH PL RI ME TW CF SP.
 *
 * Import ditolak kalau satu soal tidak memuat kesembilan peran tepat sekali —
 * kalau ada peran yang terlewat atau dobel, skor kandidat langsung berat
 * sebelah tanpa gejala yang kelihatan.
 */

const TEST_CODE = 'BELBIN';
const ITEMS_PATH = 'prisma/data/belbin-items.csv';
const ROLES_PATH = 'prisma/data/belbin-roles.txt';
const ROLES = ['IM', 'CO', 'SH', 'PL', 'RI', 'ME', 'TW', 'CF', 'SP'] as const;

type Row = {
  line: number;
  soal: number;
  prompt: string;
  optionKey: string;
  statement: string;
  peran: string;
};

/** Pembagi CSV yang menghormati tanda kutip dan "" sebagai kutip di dalam teks. */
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

function parseItems(): Row[] {
  const text = readFileSync(resolve(ITEMS_PATH), 'utf8').replace(/^﻿/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines.shift();
  if (!header) throw new Error(`${ITEMS_PATH}: CSV kosong.`);

  const expected = ['soal', 'prompt', 'option_key', 'statement', 'peran'];
  const cols = splitCsvLine(header).map((c) => c.toLowerCase());
  if (cols.length !== expected.length || expected.some((c, i) => cols[i] !== c)) {
    throw new Error(`${ITEMS_PATH}: header harus\n  ${expected.join(',')}\nditemukan\n  ${cols.join(',')}`);
  }

  return lines.map((line, i) => {
    const cells = splitCsvLine(line);
    if (cells.length !== expected.length) {
      throw new Error(
        `${ITEMS_PATH} baris ${i + 2}: ada ${cells.length} kolom, seharusnya ${expected.length}. ` +
          'Bungkus teks yang memuat koma dengan tanda kutip.',
      );
    }
    const [soal, prompt, optionKey, statement, peran] = cells;
    if (!/^\d+$/.test(soal)) throw new Error(`${ITEMS_PATH} baris ${i + 2}: kolom soal bukan angka.`);
    return {
      line: i + 2,
      soal: Number(soal),
      prompt,
      optionKey: optionKey.toUpperCase(),
      statement,
      peran: peran.toUpperCase(),
    };
  });
}

function groupItems(rows: Row[]) {
  const errors: string[] = [];
  const byItem = new Map<number, { prompt: string; options: Row[] }>();

  for (const row of rows) {
    if (!row.statement) {
      errors.push(`Baris ${row.line} (soal ${row.soal}${row.optionKey}): pernyataan kosong.`);
      continue;
    }
    if (!(ROLES as readonly string[]).includes(row.peran)) {
      errors.push(
        `Baris ${row.line} (soal ${row.soal}${row.optionKey}): peran "${row.peran}" tidak dikenali. ` +
          `Pakai salah satu dari ${ROLES.join(', ')}.`,
      );
      continue;
    }
    const entry = byItem.get(row.soal) ?? { prompt: '', options: [] };
    if (row.prompt) entry.prompt = row.prompt;
    entry.options.push(row);
    byItem.set(row.soal, entry);
  }

  const numbers = [...byItem.keys()].sort((a, b) => a - b);
  numbers.forEach((n, i) => {
    if (n !== i + 1) errors.push(`Nomor soal harus urut 1..N tanpa bolong — masalah di soal ${n}.`);
  });

  for (const [soal, entry] of byItem) {
    if (entry.options.length !== ROLES.length) {
      errors.push(`Soal ${soal} punya ${entry.options.length} pernyataan, seharusnya ${ROLES.length}.`);
      continue;
    }
    const perans = entry.options.map((o) => o.peran).sort();
    if (perans.join(',') !== [...ROLES].sort().join(',')) {
      errors.push(`Soal ${soal}: kesembilan peran harus muncul tepat sekali — ditemukan ${perans.join(', ')}.`);
    }
    if (new Set(entry.options.map((o) => o.optionKey)).size !== entry.options.length) {
      errors.push(`Soal ${soal}: option_key duplikat.`);
    }
    if (!entry.prompt) errors.push(`Soal ${soal}: kolom prompt belum diisi di baris mana pun.`);
  }

  if (errors.length > 0) {
    throw new Error(`Import dibatalkan, ${errors.length} masalah:\n- ${errors.join('\n- ')}`);
  }
  return byItem;
}

type RoleEntry = { dimension: string; name: string; strengths: string[]; weaknesses: string[] };

function parseRoles(): { entries: RoleEntry[]; issues: string[] } {
  const path = resolve(ROLES_PATH);
  if (!existsSync(path)) return { entries: [], issues: [] };

  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  const issues: string[] = [];
  const entries: RoleEntry[] = [];

  const chunks = text.split(/(?=KODE\s*:)/i).filter((c) => /KODE\s*:/i.test(c));

  for (const chunk of chunks) {
    const dimension = chunk.match(/KODE\s*:\s*(\S+)/i)?.[1]?.trim().toUpperCase() ?? '';
    const name = chunk.match(/PERAN\s*:\s*(.+)/i)?.[1]?.trim() ?? '';
    if (!dimension) continue;

    const strengths = bullets(section(chunk, 'KELEBIHAN'));
    const weaknesses = bullets(section(chunk, 'KEKURANGAN'));

    if (!name) issues.push(`Peran ${dimension}: nama kosong.`);
    if (strengths.length === 0) issues.push(`Peran ${dimension}: KELEBIHAN kosong.`);
    if (weaknesses.length === 0) issues.push(`Peran ${dimension}: KEKURANGAN kosong.`);

    entries.push({ dimension, name, strengths, weaknesses });
  }

  const missing = ROLES.filter((r) => !entries.some((e) => e.dimension === r));
  if (missing.length > 0) issues.push(`Belum ada keterangan untuk peran: ${missing.join(', ')}.`);

  return { entries, issues };
}

function section(chunk: string, heading: string): string | null {
  const start = chunk.search(new RegExp(`^${heading}\\s*:`, 'im'));
  if (start === -1) return null;
  const after = chunk.slice(start).replace(new RegExp(`^${heading}\\s*:`, 'i'), '');
  const next = after.search(/^(KELEBIHAN|KEKURANGAN)\s*:/im);
  return (next === -1 ? after : after.slice(0, next)).replace(/={5,}/g, '').trim();
}

function bullets(value: string | null): string[] {
  if (!value) return [];
  return value
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('-'))
    .map((l) => l.replace(/^-\s*/, '').trim())
    .filter(Boolean);
}

async function main() {
  const byItem = groupItems(parseItems());
  const { entries, issues } = parseRoles();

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

    await prisma.$transaction(
      async (tx) => {
        await tx.testItem.deleteMany({ where: { testDefinitionId: def.id } });

        for (const [soal, entry] of [...byItem].sort((a, b) => a[0] - b[0])) {
          await tx.testItem.create({
            data: {
              testDefinitionId: def.id,
              itemNumber: soal,
              prompt: entry.prompt,
              options: {
                create: entry.options.map((o, i) => ({
                  optionKey: o.optionKey,
                  statement: o.statement,
                  dimension: o.peran,
                  displayOrder: i + 1,
                  // Belbin tidak punya pernyataan yang tidak menghasilkan nilai.
                  scoreSets: [],
                })),
              },
            },
          });
        }

        if (entries.length > 0) {
          await tx.dimensionReference.deleteMany({ where: { testDefinitionId: def.id } });
          await tx.dimensionReference.createMany({
            data: entries.map((e, i) => ({
              testDefinitionId: def.id,
              dimension: e.dimension,
              name: e.name,
              strengths: e.strengths,
              weaknesses: e.weaknesses,
              sortOrder: i,
            })),
          });
        }
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    console.log(`Berhasil import ${byItem.size} soal ke ${TEST_CODE} v${def.version}.`);
    console.log(`Keterangan peran: ${entries.length} dari ${ROLES.length}.`);
    console.log(`Total poin yang dibagikan kandidat: ${byItem.size} soal x 10 = ${byItem.size * 10}.`);

    if (issues.length > 0) {
      console.log(`\nPERHATIAN — ${issues.length} bagian keterangan peran belum lengkap:`);
      for (const issue of issues) console.log(`  - ${issue}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
