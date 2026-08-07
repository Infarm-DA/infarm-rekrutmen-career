import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

/**
 * Import bank soal PAPI Kostick dan keterangan kedua puluh faktornya.
 *
 *   npm run import:papi
 *
 * Sumber:
 *   prisma/data/papi-items.csv    soal,option_key,statement,faktor
 *   prisma/data/papi-factors.txt  ### KELOMPOK + blok KODE/NAMA/KELOMPOK/...
 *
 * Import ditolak kalau salah satu syarat berikut tidak terpenuhi, karena
 * masing-masing membuat skor kandidat salah TANPA gejala yang kelihatan:
 *   - satu soal tidak berisi tepat dua pernyataan (A dan B);
 *   - kedua pernyataan dalam satu soal mewakili faktor yang sama, sehingga
 *     pilihan kandidat tidak membedakan apa pun;
 *   - ada faktor yang tidak muncul tepat 9 kali di seluruh bank soal, sehingga
 *     skor maksimalnya tidak lagi sama antar faktor dan tidak bisa dibandingkan.
 */

const TEST_CODE = 'PAPI';
const ITEMS_PATH = 'prisma/data/papi-items.csv';
const FACTORS_PATH = 'prisma/data/papi-factors.txt';

/** Urutan tampil kedua puluh faktor, mengikuti pengelompokan lembar kerja. */
const FACTORS = [
  'A', 'N', 'G',
  'C', 'D', 'R',
  'T', 'V',
  'W', 'F',
  'L', 'P', 'I',
  'S', 'B', 'O', 'X',
  'E', 'K', 'Z',
] as const;

/** Tiap faktor muncul tepat sekian kali di antara 180 pernyataan. */
const APPEARANCES_PER_FACTOR = 9;

type Row = { line: number; soal: number; optionKey: string; statement: string; faktor: string };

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
  const lines = text
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '' && !l.startsWith('#'));
  const header = lines.shift();
  if (!header) throw new Error(`${ITEMS_PATH}: CSV kosong.`);

  const expected = ['soal', 'option_key', 'statement', 'faktor'];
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
    const [soal, optionKey, statement, faktor] = cells;
    if (!/^\d+$/.test(soal)) throw new Error(`${ITEMS_PATH} baris ${i + 2}: kolom soal bukan angka.`);
    return {
      line: i + 2,
      soal: Number(soal),
      optionKey: optionKey.toUpperCase(),
      statement,
      faktor: faktor.toUpperCase(),
    };
  });
}

function groupItems(rows: Row[]) {
  const errors: string[] = [];
  const byItem = new Map<number, Row[]>();
  const factorCount: Record<string, number> = Object.fromEntries(FACTORS.map((f) => [f, 0]));

  for (const row of rows) {
    if (!row.statement) {
      errors.push(`Baris ${row.line} (soal ${row.soal}${row.optionKey}): pernyataan kosong.`);
      continue;
    }
    if (!(FACTORS as readonly string[]).includes(row.faktor)) {
      errors.push(
        `Baris ${row.line} (soal ${row.soal}${row.optionKey}): faktor "${row.faktor}" tidak dikenali. ` +
          `Pakai salah satu dari ${FACTORS.join(', ')}.`,
      );
      continue;
    }
    factorCount[row.faktor] += 1;
    const list = byItem.get(row.soal) ?? [];
    list.push(row);
    byItem.set(row.soal, list);
  }

  const numbers = [...byItem.keys()].sort((a, b) => a - b);
  numbers.forEach((n, i) => {
    if (n !== i + 1) errors.push(`Nomor soal harus urut 1..N tanpa bolong — masalah di soal ${n}.`);
  });

  for (const [soal, options] of byItem) {
    if (options.length !== 2) {
      errors.push(`Soal ${soal} punya ${options.length} pernyataan, seharusnya 2 (A dan B).`);
      continue;
    }
    const keys = options.map((o) => o.optionKey).sort();
    if (keys.join(',') !== 'A,B') {
      errors.push(`Soal ${soal}: option_key harus A dan B — ditemukan ${keys.join(', ')}.`);
    }
    if (options[0].faktor === options[1].faktor) {
      errors.push(
        `Soal ${soal}: kedua pernyataan sama-sama berfaktor ${options[0].faktor}, ` +
          'sehingga pilihan kandidat tidak membedakan apa pun.',
      );
    }
  }

  const wrongCount = FACTORS.filter((f) => factorCount[f] !== APPEARANCES_PER_FACTOR);
  if (wrongCount.length > 0) {
    errors.push(
      `Setiap faktor harus muncul tepat ${APPEARANCES_PER_FACTOR} kali supaya skor maksimalnya ` +
        `sama dan bisa dibandingkan. Yang tidak sesuai: ` +
        wrongCount.map((f) => `${f}=${factorCount[f]}`).join(', ') +
        '.',
    );
  }

  if (errors.length > 0) {
    throw new Error(`Import dibatalkan, ${errors.length} masalah:\n- ${errors.join('\n- ')}`);
  }
  return { byItem, factorCount };
}

type FactorEntry = {
  dimension: string;
  name: string;
  groupLabel: string;
  description: string;
  lowMeaning: string[];
  highMeaning: string[];
};
type GroupEntry = { name: string; description: string };

function parseFactors(): { entries: FactorEntry[]; groups: GroupEntry[]; issues: string[] } {
  const path = resolve(FACTORS_PATH);
  if (!existsSync(path)) return { entries: [], groups: [], issues: [`${FACTORS_PATH} tidak ditemukan.`] };

  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  const issues: string[] = [];

  // --- kelompok: "Nama | penjelasan" di bawah ### KELOMPOK ---
  const groups: GroupEntry[] = [];
  const groupSection = text.split(/^###\s*KELOMPOK\s*$/m)[1]?.split(/^###\s/m)[0] ?? '';
  for (const line of groupSection.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.includes('|')) continue;
    const [name, ...rest] = trimmed.split('|');
    groups.push({ name: name.trim(), description: rest.join('|').trim() });
  }

  // --- faktor: blok yang diawali "KODE:" ---
  const factorSection = text.split(/^###\s*FAKTOR\s*$/m)[1] ?? '';
  const entries: FactorEntry[] = [];

  for (const chunk of factorSection.split(/(?=^KODE\s*:)/m)) {
    const dimension = chunk.match(/^KODE\s*:\s*(\S+)/m)?.[1]?.trim().toUpperCase() ?? '';
    if (!dimension) continue;

    const name = chunk.match(/^NAMA\s*:\s*(.+)$/m)?.[1]?.trim() ?? '';
    const groupLabel = chunk.match(/^KELOMPOK\s*:\s*(.+)$/m)?.[1]?.trim() ?? '';
    const description = paragraph(chunk, 'KETERANGAN');
    const lowMeaning = bullets(chunk, 'ARTI SKOR RENDAH');
    const highMeaning = bullets(chunk, 'ARTI SKOR TINGGI');

    if (!name) issues.push(`Faktor ${dimension}: NAMA kosong.`);
    if (!groupLabel) issues.push(`Faktor ${dimension}: KELOMPOK kosong.`);
    if (!description) issues.push(`Faktor ${dimension}: KETERANGAN kosong.`);
    if (lowMeaning.length === 0) issues.push(`Faktor ${dimension}: ARTI SKOR RENDAH kosong.`);
    if (highMeaning.length === 0) issues.push(`Faktor ${dimension}: ARTI SKOR TINGGI kosong.`);
    if (groupLabel && !groups.some((g) => g.name === groupLabel)) {
      issues.push(`Faktor ${dimension}: kelompok "${groupLabel}" tidak ada di bagian ### KELOMPOK.`);
    }

    entries.push({ dimension, name, groupLabel, description, lowMeaning, highMeaning });
  }

  const missing = FACTORS.filter((f) => !entries.some((e) => e.dimension === f));
  if (missing.length > 0) issues.push(`Belum ada keterangan untuk faktor: ${missing.join(', ')}.`);

  return { entries, groups, issues };
}

/** Isi satu bagian sampai heading berikutnya. */
function section(chunk: string, heading: string): string {
  const start = chunk.search(new RegExp(`^${heading}\\s*:`, 'm'));
  if (start === -1) return '';
  const after = chunk.slice(start).replace(new RegExp(`^${heading}\\s*:`), '');
  const next = after.search(/^[A-Z][A-Z ]+\s*:/m);
  return (next === -1 ? after : after.slice(0, next)).trim();
}

function paragraph(chunk: string, heading: string): string {
  return section(chunk, heading)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');
}

function bullets(chunk: string, heading: string): string[] {
  return section(chunk, heading)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('-'))
    .map((l) => l.replace(/^-\s*/, '').trim())
    .filter(Boolean);
}

async function main() {
  const { byItem, factorCount } = groupItems(parseItems());
  const { entries, groups, issues } = parseFactors();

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

        for (const [soal, options] of [...byItem].sort((a, b) => a[0] - b[0])) {
          await tx.testItem.create({
            data: {
              testDefinitionId: def.id,
              itemNumber: soal,
              options: {
                create: [...options]
                  .sort((a, b) => a.optionKey.localeCompare(b.optionKey))
                  .map((o, i) => ({
                    optionKey: o.optionKey,
                    statement: o.statement,
                    dimension: o.faktor,
                    displayOrder: i + 1,
                    // PAPI tidak punya pernyataan yang tidak menghasilkan nilai.
                    scoreSets: [],
                  })),
              },
            },
          });
        }

        if (entries.length > 0) {
          const order = new Map<string, number>(FACTORS.map((f, i) => [f, i]));
          await tx.dimensionReference.deleteMany({ where: { testDefinitionId: def.id } });
          await tx.dimensionReference.createMany({
            data: entries.map((e) => ({
              testDefinitionId: def.id,
              dimension: e.dimension,
              name: e.name,
              groupLabel: e.groupLabel || null,
              description: e.description || null,
              lowMeaning: e.lowMeaning,
              highMeaning: e.highMeaning,
              // Belbin memakai strengths/weaknesses; PAPI memakai low/highMeaning.
              strengths: [],
              weaknesses: [],
              sortOrder: order.get(e.dimension) ?? 99,
            })),
          });
        }

        // Penjelasan kelompok ikut disimpan supaya halaman hasil tidak perlu
        // membaca berkas — sumbernya tetap papi-factors.txt.
        if (groups.length > 0) {
          const config = (def.config as Record<string, unknown> | null) ?? {};
          await tx.testDefinition.update({
            where: { id: def.id },
            data: { config: { ...config, groups } },
          });
        }
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    console.log(`Berhasil import ${byItem.size} soal ke ${TEST_CODE} v${def.version}.`);
    console.log(`Keterangan faktor: ${entries.length} dari ${FACTORS.length}. Kelompok: ${groups.length}.`);
    console.log(
      `Kemunculan tiap faktor: ${FACTORS.map((f) => `${f}=${factorCount[f]}`).join(' ')}` +
        ` (skor maksimal tiap faktor ${APPEARANCES_PER_FACTOR}).`,
    );

    if (issues.length > 0) {
      console.log(`\nPERHATIAN — ${issues.length} bagian keterangan faktor belum lengkap:`);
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
