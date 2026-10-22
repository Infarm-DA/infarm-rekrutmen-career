import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scorePapi } from '../src/lib/scoring/papi';
import { toLookup } from '../src/lib/scoring/norm-lookup';
import type { NormLookup, ScoringInput } from '../src/lib/scoring/types';
import { bandNormaBerkas, normaBerkas } from './_norma-berkas';

/**
 * Verifikasi engine scoring PAPI Kostick memakai BANK SOAL dan NORMA ASLI dari
 * berkas data, tanpa menyentuh database.
 *
 *   npm run verify:papi
 *
 * Kasus utamanya adalah contoh pada dokumen HRD: 90 tanda "x" pada dokumen harus
 * menghasilkan tabel "jumlah x per huruf" yang sama persis.
 */

const FACTORS = [
  'A', 'N', 'G',
  'C', 'D', 'R',
  'T', 'V',
  'W', 'F',
  'L', 'P', 'I',
  'S', 'B', 'O', 'X',
  'E', 'K', 'Z',
] as const;

const MAX_PER_FACTOR = 9;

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
  const lines = readFileSync(resolve('prisma/data/papi-items.csv'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith('#'));
  lines.shift();

  const byItem = new Map<number, Option[]>();
  for (const line of lines) {
    const [soal, optionKey, statement, faktor] = splitCsvLine(line);
    const n = Number(soal);
    const list = byItem.get(n) ?? [];
    list.push({
      id: `item-${n}-${optionKey}`,
      optionKey,
      dimension: faktor.toUpperCase(),
      statement,
      weight: 1,
      scoreSets: [],
    });
    byItem.set(n, list);
  }

  return [...byItem.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([n, options]) => ({
      id: `item-${n}`,
      itemNumber: n,
      options: options.sort((a, b) => a.optionKey.localeCompare(b.optionKey)),
    }));
}

// ---------- muat norma asli lewat jalur aplikasi ----------
// Pembaca importer + keBand() + pencari aplikasi (toLookup), bukan pencari
// tiruan. Pencari tiruan yang dulu ada di sini menerima baris tanpa kategori
// sementara aplikasi menolaknya — tafsir PAPI kosong di produksi sejak
// 11 Agustus 2026 dan uji ini tetap lolos (diperbaiki 22 Oktober 2026).

type Band = { faktor: string; min: number; max: number; deskripsi: string | null };

function loadNorm(): { lookup: NormLookup; bands: Band[] } {
  const bands = bandNormaBerkas('PAPI').map((b) => ({
    faktor: b.dimension ?? '',
    min: b.rawMin,
    max: b.rawMax,
    deskripsi: b.description,
  }));
  return { lookup: normaBerkas('PAPI'), bands };
}

const items = loadItems();
const { lookup: norm, bands } = loadNorm();

// ---------- keterangan faktor minimal, cukup untuk menguji fallback ----------
const dimensionRefs = FACTORS.map((f, i) => ({
  dimension: f,
  name: `Faktor ${f}`,
  strengths: [],
  weaknesses: [],
  groupLabel: 'Kelompok Uji',
  description: `Keterangan ${f}.`,
  lowMeaning: [`Arti rendah ${f}.`],
  highMeaning: [`Arti tinggi ${f}.`],
  sortOrder: i,
}));

function build(choices: Record<number, 'A' | 'B'>, withNorm = true): ScoringInput {
  return {
    items,
    responses: items
      .filter((item) => choices[item.itemNumber] !== undefined)
      .map((item) => ({
        testItemId: item.id,
        itemNumber: item.itemNumber,
        answer: { choice: choices[item.itemNumber] },
        isLate: false,
      })),
    config: {
      dimensions: [...FACTORS],
      maxPerDimension: MAX_PER_FACTOR,
      groups: [{ name: 'Kelompok Uji', description: 'Kelompok untuk pengujian.' }],
    },
    norm: withNorm ? norm : null,
    dimensionRefs,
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

const scoreOf = (out: ReturnType<typeof scorePapi>, code: string) =>
  out.finalScores.find((s) => s.dimension === code)!.rawScore;

// ---------- Bagian 1: integritas bank soal ----------
console.log(`\nBagian 1 — integritas bank soal (${items.length} soal)`);
{
  check('90 soal terbaca', items.length === 90, items.length);
  check(
    'Setiap soal punya tepat 2 pernyataan (A dan B)',
    items.every((i) => i.options.length === 2 && i.options[0].optionKey === 'A' && i.options[1].optionKey === 'B'),
    items.filter((i) => i.options.length !== 2).map((i) => i.itemNumber),
  );
  check(
    'Kedua pernyataan dalam satu soal selalu berbeda faktor',
    items.every((i) => i.options[0].dimension !== i.options[1].dimension),
    items.filter((i) => i.options[0].dimension === i.options[1].dimension).map((i) => i.itemNumber),
  );

  const count: Record<string, number> = Object.fromEntries(FACTORS.map((f) => [f, 0]));
  for (const item of items) for (const o of item.options) count[o.dimension] += 1;
  check(
    `Setiap faktor muncul tepat ${MAX_PER_FACTOR} kali`,
    FACTORS.every((f) => count[f] === MAX_PER_FACTOR),
    FACTORS.filter((f) => count[f] !== MAX_PER_FACTOR).map((f) => `${f}=${count[f]}`),
  );
  check('20 faktor dikenali seluruhnya', Object.keys(count).length === 20);
  check(
    'Semua pernyataan terisi',
    items.every((i) => i.options.every((o) => o.statement.length > 0)),
  );
}

// ---------- Bagian 2: integritas tabel norma ----------
console.log(`\nBagian 2 — integritas tabel norma (${bands.length} baris)`);
{
  // Jumlah rentang tiap faktor berbeda-beda pada lembar tafsir PAPI — ada yang
  // dua, ada yang lima — jadi yang diperiksa bukan jumlah totalnya, melainkan
  // setiap faktor punya rentang dan cakupannya rapat.
  const tanpaRentang = FACTORS.filter((f) => !bands.some((b) => b.faktor === f));
  check('Kedua puluh faktor punya baris rentang', tanpaRentang.length === 0, tanpaRentang);

  const gaps: string[] = [];
  const overlaps: string[] = [];
  for (const f of FACTORS) {
    for (let s = 0; s <= MAX_PER_FACTOR; s++) {
      const hits = bands.filter((b) => b.faktor === f && s >= b.min && s <= b.max);
      if (hits.length === 0) gaps.push(`${f}@${s}`);
      if (hits.length > 1) overlaps.push(`${f}@${s}`);
    }
  }
  check('Skor 0..9 tiap faktor selalu masuk satu rentang', gaps.length === 0, gaps);
  check('Tidak ada rentang yang tumpang tindih', overlaps.length === 0, overlaps);

  const terisi = bands.filter((b) => b.deskripsi).length;
  console.log(`       Deskripsi hasil terisi: ${terisi} dari ${bands.length} rentang.`);
}

// ---------- Bagian 3: contoh perhitungan pada dokumen HRD ----------
// Tanda "x" pada dokumen, soal demi soal.
const CONTOH: Record<number, 'A' | 'B'> = {
  1: 'B', 2: 'A', 3: 'A', 4: 'B', 5: 'A', 6: 'A', 7: 'B', 8: 'B', 9: 'A', 10: 'A',
  11: 'A', 12: 'B', 13: 'B', 14: 'B', 15: 'A', 16: 'B', 17: 'A', 18: 'B', 19: 'A', 20: 'A',
  21: 'A', 22: 'A', 23: 'B', 24: 'A', 25: 'A', 26: 'B', 27: 'B', 28: 'B', 29: 'A', 30: 'B',
  31: 'A', 32: 'A', 33: 'A', 34: 'B', 35: 'A', 36: 'A', 37: 'B', 38: 'A', 39: 'A', 40: 'A',
  41: 'A', 42: 'A', 43: 'B', 44: 'A', 45: 'A', 46: 'A', 47: 'A', 48: 'A', 49: 'A', 50: 'A',
  51: 'B', 52: 'A', 53: 'B', 54: 'B', 55: 'A', 56: 'A', 57: 'B', 58: 'B', 59: 'B', 60: 'A',
  61: 'A', 62: 'B', 63: 'A', 64: 'A', 65: 'B', 66: 'A', 67: 'B', 68: 'B', 69: 'B', 70: 'A',
  71: 'B', 72: 'A', 73: 'B', 74: 'A', 75: 'B', 76: 'B', 77: 'A', 78: 'A', 79: 'A', 80: 'A',
  81: 'B', 82: 'A', 83: 'A', 84: 'A', 85: 'B', 86: 'B', 87: 'B', 88: 'B', 89: 'A', 90: 'B',
};

/**
 * Jumlah tiap huruf untuk pola x di atas, menurut KUNCI FAKTOR YANG BERLAKU
 * (papi-items.csv, hasil koreksi HRD).
 *
 * PERHATIAN: angka ini berbeda dari tabel "jumlah x" pada dokumen awal untuk 16
 * dari 20 huruf, karena tabel itu disusun memakai kunci faktor versi lama yang
 * sudah dikoreksi. Yang cocok hanya A=4, B=5, C=2, D=6. Selisihnya:
 *
 *     huruf   dokumen lama   kunci berlaku
 *       E          4              5
 *       F          4              6
 *       G          4              5
 *       I          5              4
 *       K          3              2
 *       L          8              6
 *       N          6              4
 *       O          4              5
 *       P          2              6
 *       R          5              4
 *       S          3              2
 *       T          6              5
 *       V          2              6
 *       W          5              6
 *       X          6              3
 *       Z          6              4
 *
 * Kalau HRD punya lembar hasil manual untuk pola x ini, angkanya seharusnya
 * sama dengan kolom kanan. Kalau ternyata sama dengan kolom kiri, berarti kunci
 * faktornya yang perlu ditinjau lagi, bukan program ini.
 */
const HARAPAN: Record<string, number> = {
  A: 4, B: 5, C: 2, D: 6, E: 5, F: 6, G: 5, I: 4, K: 2, L: 6,
  N: 4, O: 5, P: 6, R: 4, S: 2, T: 5, V: 6, W: 6, X: 3, Z: 4,
};

console.log('\nBagian 3 — contoh perhitungan pada dokumen HRD');
{
  const out = scorePapi(build(CONTOH));

  for (const [code, expected] of Object.entries(HARAPAN)) {
    check(`Jumlah ${code} = ${expected}`, scoreOf(out, code) === expected, scoreOf(out, code));
  }

  check('Total seluruh faktor = 90', out.summary.totalPoin === 90, out.summary.totalPoin);
  check('90 soal terjawab', out.summary.soalDijawab === 90, out.summary.soalDijawab);
  check('Audit trail 4 langkah', out.calculationSteps.length === 4, out.calculationSteps.length);
  check('Satu kontribusi per soal yang dijawab', out.contributions.length === 90, out.contributions.length);
  check(
    'Tidak ada skor yang melewati batas 9',
    out.finalScores.every((s) => s.rawScore <= MAX_PER_FACTOR),
    out.finalScores.filter((s) => s.rawScore > MAX_PER_FACTOR),
  );
  check(
    'Peringkat 1..20 tanpa kembar',
    out.finalScores
      .map((s) => s.rank)
      .sort((a, b) => (a ?? 0) - (b ?? 0))
      .join(',') === Array.from({ length: 20 }, (_, i) => i + 1).join(','),
  );
  // Enam faktor sama-sama bernilai 6 (D, V, W, F, L, P); peringkat 1 jatuh ke
  // yang paling awal pada urutan baku faktor, yaitu D.
  check(
    'Faktor peringkat teratas adalah D (6)',
    (out.summary.tertinggi as Array<{ dimension: string }>)[0].dimension === 'D',
    out.summary.tertinggi,
  );
  // Contoh HRD menjawab seluruh 90 soal, jadi satu-satunya peringatan yang sah
  // adalah rentang yang penjelasannya belum diisi. Peringatan lain — mis. soal
  // terlewat — berarti ada yang salah.
  const peringatanLain = out.warnings.filter((w) => !w.includes('Deskripsi hasil belum diisi'));
  check('Tidak ada peringatan di luar deskripsi yang belum diisi', peringatanLain.length === 0, out.warnings);
}

// ---------- Bagian 4: penjelasan hasil dari tabel norma ----------
console.log('\nBagian 4 — penjelasan hasil dari tabel norma');
{
  const out = scorePapi(build(CONTOH));

  // PAPI tidak memakai kategori tingkatan sejak 11 Agustus 2026: jumlah rentang
  // tiap faktor berbeda-beda, jadi Rendah/Sedang/Tinggi tidak bisa memuatnya.
  check(
    'Tidak ada kategori tingkatan yang dikarang',
    out.finalScores.every((s) => s.category === null && s.categoryLabel === null),
  );

  const factors = out.summary.factors as Array<{
    dimension: string;
    score: number;
    deskripsi: string[];
    deskripsiSumber: string | null;
  }>;

  // Setiap faktor harus dapat rentangnya — kalau ada yang kosong, berkas
  // normanya berlubang dan `npm run cek:papi-norms` yang akan menunjukkannya.
  const tanpaRentang = out.finalScores.filter((s) => s.normBandId === null).map((s) => s.dimension);
  check('Setiap faktor dapat rentang dari tabel norma', tanpaRentang.length === 0, tanpaRentang);

  // Penjelasan yang tampil harus benar-benar berasal dari berkas norma, bukan
  // teks pengganti — jalur pengganti sudah dihapus supaya tidak ada tafsiran
  // yang dikarang program.
  const bukanDariNorma = factors.filter((f) => f.deskripsi.length > 0 && f.deskripsiSumber !== 'norma');
  check('Penjelasan selalu berasal dari tabel norma', bukanDariNorma.length === 0, bukanDariNorma);

  // Kalau berkasnya lengkap, penjelasan yang dipakai harus persis milik rentang
  // tempat skor kandidat jatuh — bukan milik rentang tetangganya.
  const salahRentang = factors.filter((f) => {
    const band = bands.find((b) => b.faktor === f.dimension && f.score >= b.min && f.score <= b.max);
    if (!band?.deskripsi) return false;
    return f.deskripsi[0] !== band.deskripsi.split(' | ')[0];
  });
  check('Penjelasan diambil dari rentang yang tepat', salahRentang.length === 0, salahRentang);

  const kosong = factors.filter((f) => f.deskripsi.length === 0).map((f) => f.dimension);
  console.log(`       Faktor tanpa penjelasan: ${kosong.join(', ') || '(tidak ada)'}`);
}

// ---------- Bagian 5: jawaban tidak lengkap ----------
console.log('\nBagian 5 — jawaban tidak lengkap');
{
  const sebagian = { ...CONTOH };
  delete sebagian[1];
  delete sebagian[2];
  delete sebagian[3];

  const out = scorePapi(build(sebagian));
  check('Peringatan soal tidak dijawab muncul', out.warnings.some((w) => w.includes('3 soal tidak dijawab')), out.warnings);
  check('Total menjadi 87', out.summary.totalPoin === 87, out.summary.totalPoin);
  // Soal 1B=E, 2A=A, 3A=P dibuang dari contoh.
  check('Skor E berkurang satu', scoreOf(out, 'E') === HARAPAN.E - 1, scoreOf(out, 'E'));
  check('Skor A berkurang satu', scoreOf(out, 'A') === HARAPAN.A - 1, scoreOf(out, 'A'));
  check('Skor P berkurang satu', scoreOf(out, 'P') === HARAPAN.P - 1, scoreOf(out, 'P'));
}

// ---------- Bagian 6: tanpa tabel norma ----------
console.log('\nBagian 6 — tanpa tabel norma');
{
  const out = scorePapi(build(CONTOH, false));
  check('Skor mentah tetap benar', scoreOf(out, 'L') === HARAPAN.L, scoreOf(out, 'L'));
  check('Kategori kosong', out.finalScores.every((s) => s.category === null));
  check('Peringatan norma muncul', out.warnings.some((w) => w.includes('norma PAPI belum tersedia')), out.warnings);
}

// ---------- Bagian 6b: baris norma ada, SELURUH kalimatnya kosong ----------
// Dulu tanpa peringatan sama sekali (syarat `< factors.length`) — audit psikotes
// 22 Oktober 2026. Pencarinya tetap toLookup aplikasi, hanya isi deskripsinya dikosongkan.
console.log('\nBagian 6b — norma tanpa satu kalimat pun');
{
  const kosong = bandNormaBerkas('PAPI').map((b) => ({ ...b, description: null }));
  const normaKosong = toLookup({ id: 'kosong', code: 'PAPI_KATEGORI', name: 'Norma tanpa kalimat', version: 1, bands: kosong });
  const out = scorePapi({ ...build(CONTOH), norm: normaKosong });
  check('Skor mentah tetap sama', scoreOf(out, 'L') === HARAPAN.L, scoreOf(out, 'L'));
  check('Peringatan "deskripsi belum diisi" muncul walau SEMUA faktor kosong', out.warnings.some((w) => w.includes('Deskripsi hasil belum diisi') && w.includes('Z')), out.warnings);
  check('Tidak ada peringatan "tidak punya rentang" (barisnya ada)', !out.warnings.some((w) => w.includes('tidak punya rentang')), out.warnings);

  const out2 = scorePapi(build(CONTOH));
  check('Norma berkas lengkap → tanpa peringatan deskripsi', !out2.warnings.some((w) => w.includes('Deskripsi hasil belum diisi')), out2.warnings);
}

// ---------- Bagian 7: konsistensi pada 200 pola acak ----------
console.log('\nBagian 7 — konsistensi pada 200 pola acak');
{
  let consistent = true;
  let seed = 20260807;
  const rand = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };

  for (let t = 0; t < 200; t++) {
    const choices: Record<number, 'A' | 'B'> = {};
    for (const item of items) choices[item.itemNumber] = rand(2) === 0 ? 'A' : 'B';

    const out = scorePapi(build(choices));
    if (out.summary.totalPoin !== 90) consistent = false;
    if (out.finalScores.some((s) => s.rawScore < 0 || s.rawScore > MAX_PER_FACTOR)) consistent = false;

    const ranks = out.finalScores.map((s) => s.rank).sort((a, b) => (a ?? 0) - (b ?? 0));
    if (ranks.join(',') !== Array.from({ length: 20 }, (_, i) => i + 1).join(',')) consistent = false;
    // Kategori tidak diperiksa: PAPI memang tidak memakainya lagi. Yang dijaga
    // adalah setiap faktor selalu dapat rentang dari tabel norma.
    if (out.finalScores.some((s) => s.normBandId === null)) consistent = false;
  }

  check('Total selalu 90, skor selalu 0..9, peringkat selalu 1..20, rentang selalu ketemu', consistent);
}

console.log(failures === 0 ? '\nSemua pemeriksaan lolos.' : `\n${failures} pemeriksaan GAGAL.`);
process.exit(failures === 0 ? 0 : 1);
