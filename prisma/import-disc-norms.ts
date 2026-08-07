import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NormBandType, NormValueBasis, PrismaClient } from '@prisma/client';

/**
 * Import tabel konversi norma DISC: tally mentah -> skor standar.
 * Ketiga graph punya tabelnya sendiri dan semuanya masuk ke SATU versi norma.
 *
 *   npm run import:disc-norms
 *
 * Sumber data:
 *   prisma/data/disc-norms-conversion.csv  Line 1 & Line 2 (tally 0..20)
 *     raw_tally,graph1_D,graph1_I,graph1_S,graph1_C,graph2_D,graph2_I,graph2_S,graph2_C
 *   prisma/data/disc-norms-line3.csv       Line 3 (selisih Line1 - Line2)
 *     selisih,D,I,S,C
 *
 * Line 3 memakai TABELNYA SENDIRI, bukan hasil menjumlahkan skor standar Line 1
 * dan Line 2 — dikonfirmasi dari contoh perhitungan HRD: tally D 1 dan 8
 * menghasilkan skor standar -5,3 dan -1,5, sedangkan Line 3 pada selisih -7
 * bernilai -3,0 (bukan -6,8).
 *
 * Baris paling atas dan paling bawah tiap tabel dibuat TERBUKA: tally di luar
 * cakupan tabel tetap mendapat skor standar dari band terdekat. Dengan kunci
 * skoring saat ini, tally D pada Line 2 bisa mencapai 21 sementara tabel
 * berhenti di 20, dan selisih Line 3 bisa keluar dari rentang -22..+10.
 *
 * Sel kosong DIIZINKAN tapi dilaporkan: tidak ada baris norma yang dibuat untuk
 * sel itu, sehingga skor standarnya tampil kosong di dashboard beserta
 * peringatan — bukan diisi angka hasil interpolasi.
 */

const TEST_CODE = 'DISC';
const NORM_CODE = 'DISC-CONV';
const NORM_NAME = 'Konversi tally DISC ke skor standar';

const LINE12_PATH = 'prisma/data/disc-norms-conversion.csv';
const LINE3_PATH = 'prisma/data/disc-norms-line3.csv';

const DIMENSIONS = ['D', 'I', 'S', 'C'] as const;
const OPEN_LOW = -99;
const OPEN_HIGH = 99;

type BandInput = {
  dimension: string;
  scoreSet: string;
  rawMin: number;
  rawMax: number;
  normedScore: number;
};

type ParsedTable = { bands: BandInput[]; gaps: string[] };

function readRows(path: string, expectedHeader: string[]) {
  const text = readFileSync(resolve(path), 'utf8').replace(/^﻿/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines.shift();
  if (!header) throw new Error(`${path}: CSV kosong.`);

  // Perbandingan tanpa membedakan besar-kecil huruf: Excel kerap mengubahnya
  // saat menyimpan CSV.
  const cols = header.split(',').map((c) => c.trim().toLowerCase());
  const expected = expectedHeader.map((c) => c.toLowerCase());
  if (cols.length !== expected.length || expected.some((c, i) => cols[i] !== c)) {
    throw new Error(
      `${path}: header harus\n  ${expectedHeader.join(',')}\nditemukan\n  ${cols.join(',')}`,
    );
  }

  return lines.map((line, i) => ({
    lineNumber: i + 2,
    cells: line.split(',').map((c) => c.trim()),
  }));
}

function toNumber(cell: string, where: string): number | null {
  if (cell === '') return null;
  const n = Number(cell.replace(',', '.'));
  if (!Number.isFinite(n)) throw new Error(`${where}: "${cell}" bukan angka.`);
  return n;
}

/** Line 1 & Line 2: tally 0..N, satu kolom per (graph, dimensi). */
function parseLine12(path: string): ParsedTable {
  const columns = [
    ...DIMENSIONS.map((d) => ({ header: `graph1_${d}`, scoreSet: 'GRAPH_I', dimension: d })),
    ...DIMENSIONS.map((d) => ({ header: `graph2_${d}`, scoreSet: 'GRAPH_II', dimension: d })),
  ];
  const rows = readRows(path, ['raw_tally', ...columns.map((c) => c.header)]);

  const keys: number[] = [];
  const values = new Map<string, number>();
  const gaps: string[] = [];

  for (const row of rows) {
    if (row.cells.length !== columns.length + 1) {
      throw new Error(`${path} baris ${row.lineNumber}: jumlah kolom tidak sesuai header.`);
    }
    const tally = toNumber(row.cells[0], `${path} baris ${row.lineNumber} kolom raw_tally`);
    if (tally === null || !Number.isInteger(tally)) {
      throw new Error(`${path} baris ${row.lineNumber}: raw_tally harus bilangan bulat.`);
    }
    keys.push(tally);
    columns.forEach((col, i) => {
      const v = toNumber(row.cells[i + 1], `${path} baris ${row.lineNumber} kolom ${col.header}`);
      if (v === null) gaps.push(`${col.header} pada tally ${tally}`);
      else values.set(`${col.header}|${tally}`, v);
    });
  }

  assertSequential(keys, path);
  for (const col of columns) {
    // Line 1 naik seiring tally, Line 2 turun.
    assertMonotonic(
      keys,
      (t) => values.get(`${col.header}|${t}`),
      col.scoreSet === 'GRAPH_I' ? 'asc' : 'desc',
      `${path} kolom ${col.header}`,
    );
  }

  return {
    gaps,
    bands: buildBands(keys, columns, (col, t) => values.get(`${col.header}|${t}`)),
  };
}

/** Line 3: selisih Line1 - Line2, satu kolom per dimensi. */
function parseLine3(path: string): ParsedTable {
  const columns = DIMENSIONS.map((d) => ({ header: d.toLowerCase(), scoreSet: 'GRAPH_III', dimension: d }));
  const rows = readRows(path, ['selisih', ...columns.map((c) => c.header)]);

  const keys: number[] = [];
  const values = new Map<string, number>();
  const gaps: string[] = [];

  for (const row of rows) {
    if (row.cells.length !== columns.length + 1) {
      throw new Error(`${path} baris ${row.lineNumber}: jumlah kolom tidak sesuai header.`);
    }
    const diff = toNumber(row.cells[0], `${path} baris ${row.lineNumber} kolom selisih`);
    if (diff === null || !Number.isInteger(diff)) {
      throw new Error(`${path} baris ${row.lineNumber}: selisih harus bilangan bulat.`);
    }
    keys.push(diff);
    columns.forEach((col, i) => {
      const v = toNumber(row.cells[i + 1], `${path} baris ${row.lineNumber} kolom ${col.header}`);
      if (v === null) gaps.push(`dimensi ${col.dimension} pada selisih ${diff >= 0 ? '+' : ''}${diff}`);
      else values.set(`${col.header}|${diff}`, v);
    });
  }

  assertSequential(keys, path);
  for (const col of columns) {
    assertMonotonic(keys, (d) => values.get(`${col.header}|${d}`), 'asc', `${path} kolom ${col.header}`);
  }

  return {
    gaps,
    bands: buildBands(keys, columns, (col, k) => values.get(`${col.header}|${k}`)),
  };
}

function assertSequential(keys: number[], path: string) {
  for (let i = 1; i < keys.length; i++) {
    if (keys[i] !== keys[i - 1] + 1) {
      throw new Error(
        `${path}: baris kunci harus urut naik satu-satu — ${keys[i - 1]} langsung ke ${keys[i]}.`,
      );
    }
  }
}

/**
 * Tabel konversi tidak boleh berbalik arah: tally yang lebih besar tidak boleh
 * menghasilkan skor standar yang bergerak ke arah sebaliknya. Pemeriksaan ini
 * yang menangkap tanda minus hilang atau salah ketik saat transkripsi.
 */
function assertMonotonic(
  keys: number[],
  get: (key: number) => number | undefined,
  direction: 'asc' | 'desc',
  label: string,
) {
  let prev: number | undefined;
  let prevKey: number | undefined;
  for (const key of keys) {
    const cur = get(key);
    if (cur === undefined) continue; // sel kosong dilewati, dilaporkan terpisah
    if (prev !== undefined) {
      const wrong = direction === 'asc' ? cur < prev : cur > prev;
      if (wrong) {
        throw new Error(
          `${label}: tidak monoton antara ${prevKey} (${prev}) dan ${key} (${cur}). ` +
            `Kolom ini seharusnya ${direction === 'asc' ? 'naik' : 'turun'}. ` +
            'Periksa tanda minus atau salah ketik pada sumber tabel.',
        );
      }
    }
    prev = cur;
    prevKey = key;
  }
}

function buildBands(
  keys: number[],
  columns: Array<{ header: string; scoreSet: string; dimension: string }>,
  get: (col: { header: string }, key: number) => number | undefined,
): BandInput[] {
  const first = keys[0];
  const last = keys[keys.length - 1];

  return keys.flatMap((key) =>
    columns.flatMap((col) => {
      const value = get(col, key);
      if (value === undefined) return [];
      return [
        {
          dimension: col.dimension,
          scoreSet: col.scoreSet,
          // Baris ujung dibuat terbuka supaya nilai di luar tabel tetap terkonversi.
          rawMin: key === first ? OPEN_LOW : key,
          rawMax: key === last ? OPEN_HIGH : key,
          normedScore: value,
        },
      ];
    }),
  );
}

async function main() {
  const line12 = parseLine12(LINE12_PATH);
  const line3 = parseLine3(LINE3_PATH);
  const bands = [...line12.bands, ...line3.bands];
  const gaps = [...line12.gaps, ...line3.gaps];

  const prisma = new PrismaClient();
  try {
    const def = await prisma.testDefinition.findFirst({
      where: { code: TEST_CODE, isActive: true },
      orderBy: { version: 'desc' },
    });
    if (!def) throw new Error(`Definisi test ${TEST_CODE} belum ada. Jalankan npm run db:seed dulu.`);

    // Norma tidak pernah ditimpa: setiap import membuat versi baru, versi lama
    // tetap ada supaya hasil yang sudah dihitung tetap bisa diaudit.
    const last = await prisma.normTable.findFirst({
      where: { testDefinitionId: def.id, code: NORM_CODE },
      orderBy: { version: 'desc' },
    });
    const version = (last?.version ?? 0) + 1;

    // Batas waktu transaksi dinaikkan dari default 5 detik: database Supabase
    // berada di server lain, dan import ini menulis ratusan baris sekaligus.
    await prisma.$transaction(
      async (tx) => {
      await tx.normTable.updateMany({
        where: { testDefinitionId: def.id, isActive: true },
        data: { isActive: false },
      });

      const table = await tx.normTable.create({
        data: {
          testDefinitionId: def.id,
          code: NORM_CODE,
          name: NORM_NAME,
          version,
          source: `Import dari ${LINE12_PATH} + ${LINE3_PATH}`,
          populationDesc: 'Tabel konversi yang diberikan HRD Infarm.',
          isActive: true,
          effectiveFrom: new Date(),
        },
      });

      await tx.normBand.createMany({
        data: bands.map((b, i) => ({
          normTableId: table.id,
          bandType: NormBandType.SCALE_CONVERSION,
          basis: NormValueBasis.RAW,
          dimension: b.dimension,
          scoreSet: b.scoreSet,
          rawMin: b.rawMin,
          rawMax: b.rawMax,
          normedScore: b.normedScore,
          label: null,
          category: null,
          sortOrder: i,
        })),
      });
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    console.log(`Norma ${NORM_CODE} v${version} dibuat: ${bands.length} baris konversi.`);
    for (const set of ['GRAPH_I', 'GRAPH_II', 'GRAPH_III']) {
      console.log(`  ${set}: ${bands.filter((b) => b.scoreSet === set).length} baris`);
    }

    if (gaps.length > 0) {
      console.log(`\nPERHATIAN — ${gaps.length} sel kosong pada tabel sumber:`);
      for (const gap of gaps) console.log(`  - ${gap}`);
      console.log(
        '  Skor standar untuk nilai itu akan tampil kosong di dashboard beserta peringatan.\n' +
          '  Lengkapi angkanya lalu jalankan import ini lagi (membuat versi norma baru).',
      );
    }

    console.log('\nBatas kategori (tinggi/sedang/rendah) BELUM ada — kolom kategori akan kosong.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
