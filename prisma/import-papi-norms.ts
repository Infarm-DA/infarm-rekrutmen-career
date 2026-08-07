import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NormBandType, NormValueBasis, PrismaClient, ScoreCategory } from '@prisma/client';

/**
 * Import tabel norma PAPI Kostick: rentang skor -> kategori + deskripsi hasil.
 *
 *   npm run import:papi-norms
 *
 * Sumber: prisma/data/papi-norms.csv
 *   faktor,skor_min,skor_max,kategori,label,deskripsi
 *
 * Berbeda dari DISC, PAPI tidak punya konversi skala — skor mentah 0..9 langsung
 * dicocokkan ke rentang kategori. Karena itu semua baris di sini bertipe
 * CATEGORY dengan basis RAW.
 *
 * Norma tidak pernah ditimpa: setiap import membuat versi baru dan menonaktifkan
 * versi sebelumnya, supaya hasil yang sudah terlanjur dihitung tetap bisa
 * ditelusuri memakai norma yang berlaku saat itu.
 *
 * Import ditolak kalau rentang satu faktor bertumpang tindih atau menyisakan
 * lubang di antara 0..9 — keduanya membuat skor tertentu tidak punya kategori
 * atau punya dua kategori sekaligus.
 */

const TEST_CODE = 'PAPI';
const NORMS_PATH = 'prisma/data/papi-norms.csv';
const NORM_CODE = 'PAPI_KATEGORI';
const NORM_NAME = 'Kategori PAPI Kostick';

const MIN_SCORE = 0;
const MAX_SCORE = 9;

const FACTORS = [
  'A', 'N', 'G',
  'C', 'D', 'R',
  'T', 'V',
  'W', 'F',
  'L', 'P', 'I',
  'S', 'B', 'O', 'X',
  'E', 'K', 'Z',
] as const;

const CATEGORY_BY_NAME: Record<string, ScoreCategory> = {
  RENDAH: ScoreCategory.LOW,
  SEDANG: ScoreCategory.MEDIUM,
  TINGGI: ScoreCategory.HIGH,
  LOW: ScoreCategory.LOW,
  MEDIUM: ScoreCategory.MEDIUM,
  HIGH: ScoreCategory.HIGH,
};

type Band = {
  line: number;
  faktor: string;
  min: number;
  max: number;
  category: ScoreCategory;
  label: string;
  deskripsi: string | null;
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

function parseNorms(): Band[] {
  const text = readFileSync(resolve(NORMS_PATH), 'utf8').replace(/^﻿/, '');
  const raw = text.split(/\r?\n/);

  const expected = ['faktor', 'skor_min', 'skor_max', 'kategori', 'label', 'deskripsi'];
  const bands: Band[] = [];
  let headerSeen = false;

  raw.forEach((line, i) => {
    const lineNumber = i + 1;
    const trimmed = line.trim();
    // Baris komentar (#) sengaja diizinkan supaya catatan untuk psikolog bisa
    // hidup berdampingan dengan datanya di satu berkas.
    if (trimmed === '' || trimmed.startsWith('#')) return;

    const cells = splitCsvLine(line);

    if (!headerSeen) {
      headerSeen = true;
      const cols = cells.map((c) => c.toLowerCase());
      if (cols.length !== expected.length || expected.some((c, j) => cols[j] !== c)) {
        throw new Error(
          `${NORMS_PATH}: header harus\n  ${expected.join(',')}\nditemukan\n  ${cols.join(',')}`,
        );
      }
      return;
    }

    if (cells.length !== expected.length) {
      throw new Error(
        `${NORMS_PATH} baris ${lineNumber}: ada ${cells.length} kolom, seharusnya ${expected.length}. ` +
          'Bungkus teks yang memuat koma dengan tanda kutip.',
      );
    }

    const [faktor, minRaw, maxRaw, kategori, label, deskripsi] = cells;
    const code = faktor.toUpperCase();
    if (!(FACTORS as readonly string[]).includes(code)) {
      throw new Error(`${NORMS_PATH} baris ${lineNumber}: faktor "${faktor}" tidak dikenali.`);
    }

    const min = Number(minRaw);
    const max = Number(maxRaw);
    if (!Number.isInteger(min) || !Number.isInteger(max)) {
      throw new Error(`${NORMS_PATH} baris ${lineNumber}: skor_min/skor_max harus bilangan bulat.`);
    }
    if (min > max) {
      throw new Error(`${NORMS_PATH} baris ${lineNumber}: skor_min (${min}) lebih besar dari skor_max (${max}).`);
    }

    const category = CATEGORY_BY_NAME[kategori.toUpperCase()];
    if (!category) {
      throw new Error(
        `${NORMS_PATH} baris ${lineNumber}: kategori "${kategori}" tidak dikenali. ` +
          'Pakai RENDAH, SEDANG, atau TINGGI.',
      );
    }

    bands.push({
      line: lineNumber,
      faktor: code,
      min,
      max,
      category,
      label: label || kategori,
      deskripsi: deskripsi || null,
    });
  });

  if (!headerSeen) throw new Error(`${NORMS_PATH}: CSV kosong.`);
  validateCoverage(bands);
  return bands;
}

/**
 * Setiap faktor harus menutup skor 0..9 sekali dan hanya sekali. Lubang berarti
 * ada kandidat yang skornya tidak punya kategori; tumpang tindih berarti urutan
 * baris menentukan hasil, yang tidak akan pernah disadari saat membaca CSV.
 */
function validateCoverage(bands: Band[]) {
  const errors: string[] = [];

  for (const faktor of FACTORS) {
    const rows = bands.filter((b) => b.faktor === faktor).sort((a, b) => a.min - b.min);
    if (rows.length === 0) {
      errors.push(`Faktor ${faktor}: tidak ada satu pun baris rentang.`);
      continue;
    }

    const covered = new Map<number, number[]>();
    for (const row of rows) {
      for (let s = row.min; s <= row.max; s++) {
        covered.set(s, [...(covered.get(s) ?? []), row.line]);
      }
      if (row.min < MIN_SCORE || row.max > MAX_SCORE) {
        errors.push(
          `Faktor ${faktor} baris ${row.line}: rentang ${row.min}..${row.max} keluar dari ` +
            `skor yang mungkin (${MIN_SCORE}..${MAX_SCORE}).`,
        );
      }
    }

    for (let s = MIN_SCORE; s <= MAX_SCORE; s++) {
      const hits = covered.get(s) ?? [];
      if (hits.length === 0) errors.push(`Faktor ${faktor}: skor ${s} tidak masuk rentang mana pun.`);
      if (hits.length > 1) {
        errors.push(`Faktor ${faktor}: skor ${s} masuk ${hits.length} rentang sekaligus (baris ${hits.join(', ')}).`);
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`Import dibatalkan, ${errors.length} masalah:\n- ${errors.join('\n- ')}`);
  }
}

async function main() {
  const bands = parseNorms();
  const kosong = bands.filter((b) => !b.deskripsi);

  const prisma = new PrismaClient();
  try {
    const def = await prisma.testDefinition.findFirst({
      where: { code: TEST_CODE, isActive: true },
      orderBy: { version: 'desc' },
    });
    if (!def) throw new Error(`Definisi test ${TEST_CODE} belum ada. Jalankan npm run db:seed dulu.`);

    const last = await prisma.normTable.findFirst({
      where: { testDefinitionId: def.id, code: NORM_CODE },
      orderBy: { version: 'desc' },
    });
    const version = (last?.version ?? 0) + 1;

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
            source: `Import dari ${NORMS_PATH}`,
            populationDesc:
              'Batas 0-3 / 4-6 / 7-9 sesuai dokumen contoh HRD Infarm, menunggu konfirmasi psikolog.',
            isActive: true,
            effectiveFrom: new Date(),
          },
        });

        await tx.normBand.createMany({
          data: bands.map((b, i) => ({
            normTableId: table.id,
            bandType: NormBandType.CATEGORY,
            basis: NormValueBasis.RAW,
            dimension: b.faktor,
            scoreSet: 'MAIN',
            rawMin: b.min,
            rawMax: b.max,
            category: b.category,
            label: b.label,
            description: b.deskripsi,
            sortOrder: i,
          })),
        });
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    console.log(`Norma ${NORM_CODE} v${version} dibuat: ${bands.length} baris rentang.`);
    console.log(`Deskripsi hasil terisi: ${bands.length - kosong.length} dari ${bands.length}.`);

    if (kosong.length > 0) {
      console.log(`\nPERHATIAN — ${kosong.length} rentang belum punya teks deskripsi hasil:`);
      const perFaktor = new Map<string, string[]>();
      for (const b of kosong) {
        perFaktor.set(b.faktor, [...(perFaktor.get(b.faktor) ?? []), `${b.min}-${b.max}`]);
      }
      for (const [faktor, rentang] of perFaktor) {
        console.log(`  - ${faktor}: ${rentang.join(', ')}`);
      }
      console.log(
        '  Halaman hasil akan memakai teks "arti skor rendah/tinggi" sebagai pengganti\n' +
          `  sampai kolom deskripsi di ${NORMS_PATH} diisi, lalu import ini dijalankan lagi.`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
