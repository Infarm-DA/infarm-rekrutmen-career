/**
 * Menguji engine Kraepelin dengan deret angka ASLI dari prisma/data/,
 * TANPA database dan tanpa .env.
 *
 *   npm run verify:kraepelin
 *
 * Yang paling dijaga di sini adalah pencocokan jawaban. Salah satu langkah saja
 * — misalnya menjumlahkan angka[i] dengan angka[i-1] alih-alih angka[i+1] —
 * tidak akan menimbulkan error apa pun. Skornya tetap keluar, tetap masuk akal
 * dilihat sekilas, dan tetap salah untuk semua orang.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scoreKraepelin } from '../src/lib/scoring/kraepelin';
import type { ScoringInput } from '../src/lib/scoring/types';

const DATA_PATH = 'prisma/data/kraepelin-kolom.txt';
const TEMPO_DETIK = 15;

let lolos = 0;
let gagal = 0;

function periksa(judul: string, benar: boolean, keterangan?: string) {
  if (benar) {
    lolos += 1;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal += 1;
    console.log(`  ✗ ${judul}${keterangan ? `\n      ${keterangan}` : ''}`);
  }
}

// --- Muat deret angka yang sebenarnya dipakai ---

const kolom = readFileSync(resolve(DATA_PATH), 'utf8')
  .replace(/^﻿/, '')
  .split(/\r?\n/)
  .map((b) => b.trim())
  .filter((b) => b !== '' && !b.startsWith('#'))
  .map((b) => [...b].map(Number));

console.log('=== Engine Kraepelin ===\n');
console.log(`Deret angka: ${kolom.length} kolom x ${kolom[0]?.length ?? 0} angka\n`);

const items: ScoringInput['items'] = kolom.map((angka, i) => ({
  id: `kolom-${i + 1}`,
  itemNumber: i + 1,
  payload: { angka },
  options: [],
}));

/** Jawaban yang seluruhnya benar untuk `jumlah` penjumlahan pertama tiap kolom. */
function jawabBenar(angka: number[], jumlah: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < jumlah && i < angka.length - 1; i++) {
    out.push((angka[i] + angka[i + 1]) % 10);
  }
  return out;
}

function bangun(
  perKolom: (angka: number[], i: number) => number[],
  opsi: { durasiMs?: (i: number) => number; kolom?: number; stempelAwal?: number } = {},
): ScoringInput {
  const banyak = opsi.kolom ?? kolom.length;
  const awal = opsi.stempelAwal ?? Date.UTC(2026, 7, 14, 2, 0, 0);

  return {
    items,
    responses: kolom.slice(0, banyak).map((angka, i) => {
      const durasi = opsi.durasiMs ? opsi.durasiMs(i) : TEMPO_DETIK * 1000;
      return {
        testItemId: `kolom-${i + 1}`,
        itemNumber: i + 1,
        answer: { jawaban: perKolom(angka, i), mulaiMs: 0, selesaiMs: durasi },
        isLate: false,
        answeredAt: new Date(awal + i * TEMPO_DETIK * 1000),
      };
    }),
    config: { tempoDetik: TEMPO_DETIK, jumlahKolom: kolom.length, panjangKolom: kolom[0].length },
    norm: null,
  };
}

const ringkas = (input: ScoringInput) => scoreKraepelin(input).summary as Record<string, number>;
const skor = (input: ScoringInput, dim: string) =>
  scoreKraepelin(input).finalScores.find((s) => s.dimension === dim)?.rawScore ?? NaN;

// --- 1. Semua benar, 20 penjumlahan tiap kolom ---

console.log('Semua jawaban benar (20 penjumlahan tiap kolom):');
const semuaBenar = bangun((a) => jawabBenar(a, 20));
const rSemua = ringkas(semuaBenar);

periksa(
  `total benar = ${kolom.length} x 20 = ${kolom.length * 20}`,
  rSemua.totalBenar === kolom.length * 20,
  `dapat ${rSemua.totalBenar}`,
);
periksa('tidak ada yang salah', rSemua.totalSalah === 0, `dapat ${rSemua.totalSalah}`);
periksa('rata-rata per kolom = 20', skor(semuaBenar, 'KECEPATAN') === 20);
periksa('puncak = 20', skor(semuaBenar, 'PUNCAK') === 20);
periksa('terendah = 20', skor(semuaBenar, 'TERENDAH') === 20);
periksa('rentang = 0 (kecepatannya rata sempurna)', skor(semuaBenar, 'RENTANG') === 0);
periksa('persen benar = 100', rSemua.persenBenar === 100);

// --- 2. Semua salah ---

console.log('\nSemua jawaban salah:');
// +1 pada satuan dijamin salah, karena jawaban benarnya tepat satu angka.
const semuaSalah = bangun((a) => jawabBenar(a, 20).map((v) => (v + 1) % 10));
const rSalah = ringkas(semuaSalah);

periksa('total benar = 0', rSalah.totalBenar === 0, `dapat ${rSalah.totalBenar}`);
periksa(
  `total salah = ${kolom.length * 20}`,
  rSalah.totalSalah === kolom.length * 20,
  `dapat ${rSalah.totalSalah}`,
);
periksa('persen benar = 0', rSalah.persenBenar === 0);

// --- 3. Contoh hitungan yang dikerjakan tangan ---

/**
 * Deret buatan sendiri dengan jawaban yang sudah dihitung manual.
 *
 * Sengaja TIDAK diambil dari berkas data dan TIDAK dihitung ulang dengan rumus
 * yang sama seperti di engine — kalau jawaban pembandingnya dihasilkan rumus
 * yang sedang diuji, tesnya cuma membuktikan rumus itu sama dengan dirinya
 * sendiri.
 *
 *   1+2=3   2+3=5   3+4=7   4+5=9         -> 3,5,7,9
 *   7+8=15  8+9=17  9+6=15                -> 5,7,5   (satuannya saja)
 */
console.log('\nContoh hitungan manual:');

function ujiManual(judul: string, angka: number[], harusnya: number[]) {
  const hasil = scoreKraepelin({
    items: [{ id: 'x', itemNumber: 1, payload: { angka }, options: [] }],
    responses: [
      {
        testItemId: 'x',
        itemNumber: 1,
        answer: { jawaban: harusnya, mulaiMs: 0, selesaiMs: 15_000 },
        isLate: false,
      },
    ],
    config: { tempoDetik: TEMPO_DETIK },
    norm: null,
  });
  const s = hasil.summary as Record<string, number>;
  periksa(
    judul,
    s.totalBenar === harusnya.length && s.totalSalah === 0,
    `benar ${s.totalBenar} dari ${harusnya.length}, salah ${s.totalSalah}`,
  );
}

ujiManual('1,2,3,4,5 -> 3,5,7,9', [1, 2, 3, 4, 5], [3, 5, 7, 9]);
ujiManual('7,8,9,6 -> 5,7,5 (hasil >9 diambil satuannya)', [7, 8, 9, 6], [5, 7, 5]);

// --- 4. Pergeseran pasangan (kesalahan paling mungkin) ---

console.log('\nPergeseran pasangan:');
/**
 * Penjumlahan itu komutatif, jadi "maju" dan "mundur" menghasilkan pasangan yang
 * sama — bukan itu yang perlu diuji.
 *
 * Yang benar-benar bisa keliru adalah GESERAN indeksnya: pasangan ke-i dihitung
 * dari angka[i+1] dan angka[i+2] alih-alih angka[i] dan angka[i+1]. Kalau engine
 * punya salah geser satu, jawaban yang disusun tergeser justru akan terbaca
 * benar semua.
 */
const tergeser = bangun((a) => {
  const out: number[] = [];
  for (let i = 0; i < 20 && i + 2 < a.length; i++) out.push((a[i + 1] + a[i + 2]) % 10);
  return out;
});
const rGeser = ringkas(tergeser);
periksa(
  'jawaban yang tergeser satu pasangan sebagian besar salah',
  rGeser.totalBenar < kolom.length * 20 * 0.3,
  `benar ${rGeser.totalBenar} dari ${kolom.length * 20} — engine mungkin salah geser satu indeks`,
);

// --- 4. Grafik kerja yang menurun ---

console.log('\nGrafik kerja menurun (kelelahan):');
// Kolom 1 -> 30 penjumlahan, makin ke belakang makin sedikit.
const menurun = bangun((a, i) => jawabBenar(a, Math.max(5, 30 - i)));
const rMenurun = ringkas(menurun);

periksa('puncak = 30 (kolom pertama)', rMenurun.puncak === 30, `dapat ${rMenurun.puncak}`);
periksa('terendah = 5', rMenurun.terendah === 5, `dapat ${rMenurun.terendah}`);
periksa('rentang = 25', rMenurun.rentang === 25, `dapat ${rMenurun.rentang}`);
periksa(
  'grafik kerja panjangnya sama dengan jumlah kolom',
  Array.isArray(scoreKraepelin(menurun).summary.kurva) &&
    (scoreKraepelin(menurun).summary.kurva as unknown[]).length === kolom.length,
);

// --- 5. Berhenti di tengah ---

console.log('\nKandidat berhenti di kolom ke-10:');
const berhenti = bangun((a) => jawabBenar(a, 20), { kolom: 10 });
const hBerhenti = scoreKraepelin(berhenti);
const rBerhenti = hBerhenti.summary as Record<string, number>;

periksa('hanya 10 kolom terhitung', rBerhenti.kolomDikerjakan === 10);
periksa(
  'rata-rata tetap 20, bukan turun karena kolom kosong dihitung nol',
  skor(berhenti, 'KECEPATAN') === 20,
  `dapat ${skor(berhenti, 'KECEPATAN')} — kolom tanpa jawaban seharusnya TIDAK dihitung nol`,
);
periksa(
  'ada peringatan tentang kolom yang tidak dikerjakan',
  hBerhenti.warnings.some((w) => w.includes('tidak ada jawabannya')),
);

// --- 6. Pemeriksaan waktu ---

console.log('\nPemeriksaan kewajaran waktu:');
const waktuWajar = scoreKraepelin(bangun((a) => jawabBenar(a, 20)));
periksa(
  'tempo normal tidak menimbulkan peringatan waktu',
  (waktuWajar.summary.kolomJanggal as number) === 0,
);

const waktuJanggal = scoreKraepelin(
  bangun((a) => jawabBenar(a, 20), { durasiMs: () => 45_000 }),
);
periksa(
  'kolom yang melaporkan 45 detik ditandai janggal',
  (waktuJanggal.summary.kolomJanggal as number) === kolom.length,
  `dapat ${waktuJanggal.summary.kolomJanggal}`,
);

// Penghitung browser diperlambat: tiap kolom tetap mengaku 15 detik, tapi jam
// server menunjukkan jaraknya jauh lebih panjang.
const jamServerMeleset = scoreKraepelin({
  ...bangun((a) => jawabBenar(a, 20)),
  responses: bangun((a) => jawabBenar(a, 20)).responses.map((r, i) => ({
    ...r,
    answeredAt: new Date(Date.UTC(2026, 7, 14, 2, 0, 0) + i * 40_000),
  })),
});
periksa(
  'jam server yang jauh lebih lambat menimbulkan peringatan',
  jamServerMeleset.warnings.some((w) => w.includes('berselisih')),
  'peringatan pemeriksaan silang waktu tidak muncul',
);

// --- 7. Peringatan yang wajib selalu ada ---

console.log('\nPeringatan wajib:');
periksa(
  'menyatakan angkanya bukan panker/tianker/janker/hanker',
  waktuWajar.warnings.some((w) => w.includes('panker')),
);
periksa(
  'menyatakan norma belum ada dan kenapa norma kertas tidak dipakai',
  waktuWajar.warnings.some((w) => w.includes('TULIS TANGAN')),
);
periksa(
  'tidak ada kategori yang terisi selama norma belum ada',
  waktuWajar.finalScores.every((s) => s.category === null && s.categoryLabel === null),
);

// --- 8. Jawaban rusak ---

console.log('\nJawaban yang tidak bisa dibaca:');
const rusak = scoreKraepelin({
  ...bangun((a) => jawabBenar(a, 20), { kolom: 3 }),
  responses: [
    { testItemId: 'kolom-1', itemNumber: 1, answer: { jawaban: 'bukan array' }, isLate: false },
    { testItemId: 'kolom-2', itemNumber: 2, answer: null, isLate: false },
    {
      testItemId: 'kolom-3',
      itemNumber: 3,
      answer: { jawaban: jawabBenar(kolom[2], 20), mulaiMs: 0, selesaiMs: 15_000 },
      isLate: false,
    },
  ],
});
periksa('kolom rusak tidak menggagalkan perhitungan', rusak.finalScores.length === 6);
periksa('hanya kolom yang sah yang terhitung', (rusak.summary.kolomDikerjakan as number) === 1);
periksa(
  'ada peringatan tentang kolom yang tidak terbaca',
  rusak.warnings.some((w) => w.includes('tidak bisa dibaca')),
);

// --- 9. Tanpa jawaban sama sekali ---

console.log('\nTidak ada jawaban sama sekali:');
const kosong = scoreKraepelin({ items, responses: [], config: { tempoDetik: TEMPO_DETIK }, norm: null });
periksa('tidak melempar error', kosong.finalScores.length === 6);
periksa('semua angka nol', kosong.finalScores.every((s) => s.rawScore === 0));

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
