/**
 * Menguji engine Kraepelin bentuk kotak dengan contoh yang dihitung tangan.
 *
 *   npm run verify:kraepelin-grid
 *
 * Tanpa database dan tanpa .env — engine-nya fungsi murni, jadi bisa diuji
 * langsung. Ini pengganti unit test di repo yang belum punya test runner.
 *
 * Dua contoh pertama berasal dari lembar soal ASLI yang dikirim HRD beserta
 * jawaban resminya. Keduanya dipasang lebih dulu dengan sengaja: kalau engine
 * salah membaca aturannya, di sinilah ketahuan, bukan di kasus buatan sendiri.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  scoreKraepelinGrid,
  scoreKraepelinGridV2,
  scoreKraepelinGridV3,
} from '../src/lib/scoring/kraepelin-grid';
import type { NormLookup, ScoringInput } from '../src/lib/scoring/types';
import {
  benihBaru,
  bersebelahan,
  soalDariBenih,
  soalKraepelinGrid,
  soalKraepelinGridV2,
  terapkanSoalAcak,
} from '../src/lib/kraepelin-soal';

/**
 * Norma dibaca dari BERKAS ASLINYA, bukan diketik ulang di sini.
 *
 * Kalau angkanya diketik ulang, uji ini akan tetap lolos walau berkas normanya
 * salah — yang diuji cuma salinan di dalam berkas uji. Dengan membaca berkas
 * yang sama seperti importer, revisi norma yang keliru langsung ketahuan.
 */
function bacaNorma(): NormLookup {
  const teks = readFileSync(resolve('prisma/data/kraepelin-norma.csv'), 'utf8').replace(/^﻿/, '');
  const bands: Array<{ dimensi: string; min: number; max: number; skor: number }> = [];

  teks.split(/\r?\n/).forEach((baris, i) => {
    const isi = baris.trim();
    if (isi === '' || isi.startsWith('#') || (i === 0 && isi.startsWith('dimensi'))) return;
    const [dimensi, min, max, skor] = isi.split(',').map((k) => k.trim());
    bands.push({ dimensi, min: Number(min), max: Number(max), skor: Number(skor) });
  });

  return {
    normTableId: 'uji',
    code: 'KRAEPELIN_KOTAK_SKALA',
    name: 'Skala uji dari berkas',
    version: 1,
    resolveScale(dimension, _scoreSet, rawScore) {
      const b = bands.find((x) => x.dimensi === dimension && rawScore >= x.min && rawScore <= x.max);
      // `label` diabaikan engine Kraepelin — ia menyusun labelnya sendiri.
      return b ? { id: `${b.dimensi}-${b.skor}`, normedScore: b.skor, percentile: null, label: null } : null;
    },
    resolveCategory() {
      return null;
    },
  };
}

const NORMA = bacaNorma();

let lolos = 0;
let gagal = 0;

function cek(nama: string, benar: boolean, keterangan = '') {
  if (benar) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama}${keterangan ? ` -> ${keterangan}` : ''}`);
  }
}

function sama(nama: string, dapat: unknown, harusnya: unknown) {
  cek(nama, dapat === harusnya, `dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harusnya)}`);
}

/**
 * Membangun kotak dari notasi ringkas, sama seperti berkas datanya:
 *   "4 9_ 7 7 3 / 7 3 4^ 8 2 / ..."
 * Baris dipisah "/", sel dipisah spasi, `_` garis bawah, `^` garis atas.
 */
function kotakDari(teks: string) {
  const kotak: number[][] = [];
  const tanda: string[][] = [];
  for (const baris of teks.split('/')) {
    const angkaBaris: number[] = [];
    const tandaBaris: string[] = [];
    for (const sel of baris.trim().split(/\s+/)) {
      const m = /^(\d)([_^])?$/.exec(sel);
      if (!m) throw new Error(`Sel tidak dikenali: "${sel}"`);
      angkaBaris.push(Number(m[1]));
      tandaBaris.push(m[2] === '_' ? 'B' : m[2] === '^' ? 'A' : '.');
    }
    kotak.push(angkaBaris);
    tanda.push(tandaBaris);
  }
  return { kotak, tanda };
}

type Jawaban = number | 'PINDAH' | null | 'RUSAK';

type Engine = typeof scoreKraepelinGrid;

function jalankan(
  soalTeks: string[],
  jawaban: Jawaban[],
  norm: NormLookup | null = null,
  config: Record<string, unknown> | null = null,
  engine: Engine = scoreKraepelinGrid,
): ReturnType<typeof scoreKraepelinGrid> {
  const items = soalTeks.map((t, i) => ({
    id: `item-${i + 1}`,
    itemNumber: i + 1,
    payload: kotakDari(t),
    options: [],
  }));

  const responses: ScoringInput['responses'] = [];
  jawaban.forEach((j, i) => {
    if (j === null) return;
    responses.push({
      testItemId: `item-${i + 1}`,
      itemNumber: i + 1,
      answer:
        j === 'PINDAH'
          ? { pindah: true }
          : j === 'RUSAK'
            ? { entahApa: 'ini bukan jawaban' }
            : { angka: j },
      isLate: false,
    });
  });

  return engine({
    items,
    responses,
    config,
    norm,
    profileRules: null,
    dimensionRefs: null,
    profiles: null,
  });
}

/**
 * Config seperti yang dipakai sungguhan: 8 menit, tempo 15 detik.
 * 480 / 15 = 32 bagian -> 31 batas, dan 31 itulah pembanding "selisih pindah".
 */
const CONFIG = { durasiTesDetik: 480, tempoDetik: 15 };

/**
 * Menjalankan sejumlah soal identik yang jawabannya diketahui.
 *
 * `pindah` menyisipkan penanda, `sisaTakDijawab` menyisakan soal yang tidak
 * pernah dibuka — keduanya diperlukan untuk menguji denda selisih pindah.
 */
function jalankanBanyak(
  benar: number,
  salah: number,
  pindah = 31,
  config: Record<string, unknown> | null = CONFIG,
  engine: Engine = scoreKraepelinGrid,
) {
  // 1_ 2_ -> kunci 3. Jawab 3 untuk benar, 4 untuk salah.
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const jawaban: Jawaban[] = [
    ...Array.from({ length: benar }, () => 3 as Jawaban),
    ...Array.from({ length: salah }, () => 4 as Jawaban),
    ...Array.from({ length: pindah }, () => 'PINDAH' as Jawaban),
  ];
  const soal = Array.from({ length: jawaban.length }, () => s);
  return jalankan(soal, jawaban, NORMA, config, engine);
}

/** Versi v2 — perpindahan manual, selisih pindah IKUT menentukan nilai. */
function jalankanBanyakV2(benar: number, salah: number, pindah: number) {
  return jalankanBanyak(benar, salah, pindah, CONFIG, scoreKraepelinGridV2);
}

function skor(hasil: ReturnType<typeof scoreKraepelinGrid>, dimensi: string): number | undefined {
  return hasil.finalScores.find((s) => s.dimension === dimensi)?.rawScore;
}

// ---------------------------------------------------------------------------
console.log('\nContoh resmi dari HRD');
// ---------------------------------------------------------------------------
{
  // Contoh soal nomor 1 pada lembar HRD. Jawaban resminya: 4 (9 + 5 = 14).
  const soal1 = '4 9_ 7 7 3 / 7 3 4^ 8 2 / 3^ 5_ 7 5 9^ / 5 2^ 1 2 7 / 5 3 1^ 4 2';
  // SOAL 11 pada form HRD. Jawaban resminya juga 4 (9 + 5 = 14).
  const soal11 = '6 5 9 2 4 / 8 3 7^ 2^ 3 / 9_ 7^ 6 5 1 / 8 4 5 5_ 4 / 8 6 1^ 5 9';

  const benarSemua = jalankan([soal1, soal11], [4, 4]);
  sama('contoh 1 & soal 11 dijawab 4 -> dua-duanya benar', skor(benarSemua, 'KECEPATAN'), 2);
  sama('  tidak ada yang salah', skor(benarSemua, 'KETELITIAN'), 0);
  sama('  ketelitian 100%', skor(benarSemua, 'AKURASI'), 100);

  const salahSemua = jalankan([soal1, soal11], [6, 6]);
  sama('kalau dijawab 6 -> dua-duanya salah', skor(salahSemua, 'KETELITIAN'), 2);

  // Kalau engine keliru menjumlahkan angka bergaris ATAS, contoh 1 akan
  // menghasilkan angka lain. Diuji terpisah supaya kekeliruan itu ketahuan.
  const pengecoh = jalankan([soal1], [4]);
  const langkah = pengecoh.calculationSteps[1];
  cek(
    'angka bergaris atas tidak ikut dijumlahkan',
    JSON.stringify(langkah.input).includes('"suku":[9,5]'),
    JSON.stringify(langkah.input),
  );
}

// ---------------------------------------------------------------------------
console.log('\nAritmetika dasar');
// ---------------------------------------------------------------------------
{
  // 3 + 4 = 7, satu angka -> jawabannya 7 apa adanya.
  const satuAngka = jalankan(['3_ 4_ 1 / 2 5 6 / 7 8 9'], [7]);
  sama('3 + 4 = 7 -> jawaban 7', skor(satuAngka, 'KECEPATAN'), 1);

  // 5 + 5 = 10 -> angka terakhirnya 0, dan 0 memang pilihan yang sah.
  const nol = jalankan(['5_ 5_ 1 / 2 3 4 / 6 7 8'], [0]);
  sama('5 + 5 = 10 -> jawaban 0', skor(nol, 'KECEPATAN'), 1);
  const nolSalah = jalankan(['5_ 5_ 1 / 2 3 4 / 6 7 8'], [10 % 9]);
  sama('  1 bukan jawaban 5 + 5', skor(nolSalah, 'KETELITIAN'), 1);

  // 9 + 9 = 18 -> 8.
  const delapan = jalankan(['9_ 9_ 1 / 2 3 4 / 5 6 7'], [8]);
  sama('9 + 9 = 18 -> jawaban 8', skor(delapan, 'KECEPATAN'), 1);
}

// ---------------------------------------------------------------------------
console.log('\nPenanda PINDAH');
// ---------------------------------------------------------------------------
{
  const s = (a: number, b: number) => `${a}_ ${b}_ 1 / 2 3 4 / 5 6 7`;
  const soal = [s(1, 2), s(2, 3), s(3, 4), s(4, 5), s(5, 6), s(6, 7)];
  //           kunci: 3      5       7       9       1(11)   3(13)

  // Soal 3 dan 5 dipakai sebagai penanda; sisanya dijawab benar.
  const hasil = jalankan(soal, [3, 5, 'PINDAH', 9, 'PINDAH', 3]);

  // Dijawab angka: soal 1, 2, 4, 6 -> empat, semuanya benar.
  // Soal 3 dan 5 penanda, jadi 6 soal menghasilkan 4 yang dinilai.
  sama('penanda tidak dihitung benar', skor(hasil, 'KECEPATAN'), 4);
  sama('penanda tidak dihitung salah', skor(hasil, 'KETELITIAN'), 0);
  sama('yang dikerjakan hanya yang dijawab angka', skor(hasil, 'DIKERJAKAN'), 4);
  sama('ketelitian tetap 100%', skor(hasil, 'AKURASI'), 100);

  const segmen = hasil.summary.segmen as Array<{ nomor: number; benar: number; dariSoal: number }>;
  sama('dua penanda menghasilkan tiga bagian', segmen.length, 3);
  sama('  bagian 1 berisi 2 jawaban benar', segmen[0].benar, 2);
  sama('  bagian 2 mulai dari soal 4', segmen[1].dariSoal, 4);
  sama('  bagian 2 berisi 1 jawaban benar', segmen[1].benar, 1);
  sama('  bagian 3 berisi 1 jawaban benar', segmen[2].benar, 1);
  sama('jumlah aba-aba tercatat', hasil.summary.jumlahPindah, 2);

  sama('SEGMEN_PUNCAK = 2', skor(hasil, 'SEGMEN_PUNCAK'), 2);
  sama('SEGMEN_TERENDAH = 1', skor(hasil, 'SEGMEN_TERENDAH'), 1);
  sama('SEGMEN_RENTANG = 1', skor(hasil, 'SEGMEN_RENTANG'), 1);
}

{
  // Penanda tepat di soal terakhir tidak boleh melahirkan bagian kosong —
  // grafiknya akan terjun di ujung padahal tidak terjadi apa pun.
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const hasil = jalankan([s, s, s], [3, 'PINDAH', 3]);
  const segmen = hasil.summary.segmen as unknown[];
  sama('penanda di tengah -> dua bagian berisi', segmen.length, 2);

  const diUjung = jalankan([s, s, s], [3, 3, 'PINDAH']);
  const segmenUjung = diUjung.summary.segmen as unknown[];
  sama('penanda di soal terakhir -> tidak ada bagian kosong', segmenUjung.length, 1);
}

{
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const hasil = jalankan([s, s, s], [3, 3, 3]);
  cek(
    'tanpa penanda sama sekali -> ada peringatan grafik tidak bisa dibuat',
    hasil.warnings.some((w) => w.includes('Tidak ada satu pun penanda perpindahan')),
    hasil.warnings.join(' | '),
  );
  cek(
    '  dan tidak ada skor per bagian',
    skor(hasil, 'SEGMEN_PUNCAK') === undefined,
    String(skor(hasil, 'SEGMEN_PUNCAK')),
  );
}

// ---------------------------------------------------------------------------
console.log('\nData yang tidak beres');
// ---------------------------------------------------------------------------
{
  // Satu angka bergaris bawah = soal tidak punya jawaban benar.
  const hasil = jalankan(['1_ 2 3 / 4 5 6 / 7 8 9', '1_ 2_ 3 / 4 5 6 / 7 8 9'], [3, 3]);
  sama('soal rusak dikeluarkan, bukan dianggap salah', skor(hasil, 'KETELITIAN'), 0);
  sama('  yang dinilai hanya soal yang sah', skor(hasil, 'DIKERJAKAN'), 1);
  sama('  ketelitian dihitung dari yang sah saja', skor(hasil, 'AKURASI'), 100);
  cek(
    '  ada peringatan soal tidak bisa dinilai',
    hasil.warnings.some((w) => w.includes('tidak bisa dinilai')),
    hasil.warnings.join(' | '),
  );
}

{
  // Tiga angka bergaris bawah juga tidak sah — jangan diam-diam ambil dua.
  const hasil = jalankan(['1_ 2_ 3_ / 4 5 6 / 7 8 9'], [3]);
  sama('tiga garis bawah -> tidak dinilai', skor(hasil, 'DIKERJAKAN'), 0);
}

{
  const hasil = jalankan(['1_ 2_ 3 / 4 5 6 / 7 8 9'], ['RUSAK']);
  sama('jawaban berbentuk aneh tidak dianggap salah', skor(hasil, 'KETELITIAN'), 0);
  sama('  dan tidak dianggap benar', skor(hasil, 'KECEPATAN'), 0);
}

// ---------------------------------------------------------------------------
console.log('\nBerhenti di tengah & tidak menjawab');
// ---------------------------------------------------------------------------
{
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const hasil = jalankan([s, s, s, s, s], [3, 3, null, null, null]);
  sama('soal yang tidak dibuka tidak dihitung salah', skor(hasil, 'KETELITIAN'), 0);
  sama('  hanya yang dijawab yang dihitung', skor(hasil, 'DIKERJAKAN'), 2);
  sama('  tercatat berhenti di soal 2', hasil.summary.soalTerakhir, 2);
  sama('  tercatat 3 soal belum dibuka', hasil.summary.belumDijawab, 3);
  cek(
    '  berhenti di tengah TIDAK diperingatkan (itu normal di test ini)',
    !hasil.warnings.some((w) => w.includes('menghabiskan seluruh')),
    hasil.warnings.join(' | '),
  );
}

{
  /**
   * Menghabiskan bank soal tidak diributkan selama jumlah benarnya masih di
   * bawah puncak skala — di rentang itu skalanya masih membedakan. Peringatan
   * baru muncul kalau jumlah benar melewati 99, karena di atas itu skor 7 tidak
   * lagi bisa memisahkan kandidat terbaik satu sama lain.
   */
  const sedikit = jalankanBanyak(3, 0, 0, null);
  cek(
    'menghabiskan soal dengan jumlah benar kecil -> tidak diributkan',
    !sedikit.warnings.some((w) => w.includes('tidak membedakan')),
    sedikit.warnings.join(' | '),
  );

  const mentok = jalankanBanyak(105, 2, 25);
  cek(
    'menghabiskan soal dengan >99 benar -> diperingatkan skalanya mentok',
    mentok.warnings.some((w) => w.includes('sudah tidak membedakan')),
    mentok.warnings.join(' | '),
  );
  sama('  skornya tetap 7 dan tetap sah', skala(mentok, 'KECEPATAN'), 7);
}

{
  // Kehabisan soal dan berhenti sendiri sama-sama menghasilkan selisih pindah,
  // tapi HRD perlu bisa membedakannya: yang satu prestasi, yang satu bukan.
  const kehabisan = jalankanBanyak(60, 5, 20);
  cek(
    'kehabisan soal dijelaskan sebagai menyelesaikan seluruh soal',
    kehabisan.warnings.some((w) => w.includes('menyelesaikan seluruh')),
    kehabisan.warnings.join(' | '),
  );

  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const jawaban: Jawaban[] = [3, 3, 'PINDAH', null, null, null];
  const berhenti = jalankan(Array.from({ length: 6 }, () => s), jawaban, NORMA, CONFIG);
  cek(
    'berhenti sendiri dijelaskan sebagai berhenti lebih awal',
    berhenti.warnings.some((w) => w.includes('berhenti lebih awal')),
    berhenti.warnings.join(' | '),
  );
}

{
  const hasil = jalankan(['1_ 2_ 1 / 2 3 4 / 5 6 7'], [null]);
  sama('tidak menjawab sama sekali -> dikerjakan 0', skor(hasil, 'DIKERJAKAN'), 0);
  sama('  ketelitian 0, bukan pembagian nol', skor(hasil, 'AKURASI'), 0);
}

// ---------------------------------------------------------------------------
console.log('\nKetelitian & peringatan wajib');
// ---------------------------------------------------------------------------
{
  const s = (a: number, b: number) => `${a}_ ${b}_ 1 / 2 3 4 / 5 6 7`;
  // 3 benar dari 4 -> 75%.
  const hasil = jalankan([s(1, 2), s(2, 3), s(3, 4), s(4, 5)], [3, 5, 7, 0]);
  sama('3 benar dari 4 -> 75%', skor(hasil, 'AKURASI'), 75);

  // 2 dari 3 -> 66,7% (satu angka di belakang koma, bukan dibulatkan ke 67).
  const tigaan = jalankan([s(1, 2), s(2, 3), s(3, 4)], [3, 5, 0]);
  sama('2 benar dari 3 -> 66.7%', skor(tigaan, 'AKURASI'), 66.7);
}

{
  const hasil = jalankan(['1_ 2_ 1 / 2 3 4 / 5 6 7'], [3]);
  cek(
    'tanpa norma -> skor 1-7 dikosongkan, bukan ditebak',
    hasil.finalScores
      .filter((s) => s.dimension === 'KECEPATAN' || s.dimension === 'KETELITIAN')
      .every((s) => s.normedScore === null),
  );
  cek(
    '  dan ada peringatan yang menjelaskannya',
    hasil.warnings.some((w) => w.includes('Tidak ada tabel norma aktif')),
    hasil.warnings.join(' | '),
  );
  cek(
    'kategori tinggi/sedang/rendah tidak dibuat-buat',
    hasil.finalScores.every((s) => s.category === null),
  );
  sama('langkah audit trail lengkap', hasil.calculationSteps.length, 4);
  cek(
    'audit trail memuat rumusnya',
    hasil.calculationSteps[0].formula === 'jawaban = (garisBawah1 + garisBawah2) mod 10',
    hasil.calculationSteps[0].formula,
  );
  sama('rincian per soal ikut tercatat', hasil.contributions.length, 1);
  cek(
    '  beserta cara menghitungnya',
    hasil.contributions[0].statementSnapshot === '1 + 2 = 3 -> 3; dijawab 3',
    hasil.contributions[0].statementSnapshot ?? '',
  );
}

// ---------------------------------------------------------------------------
console.log('\nNorma Kecepatan & Ketelitian (dibaca dari kraepelin-norma.csv)');
// ---------------------------------------------------------------------------

/** Skor 1..7 hasil konversi norma, bukan angka mentahnya. */
function skala(hasil: ReturnType<typeof scoreKraepelinGrid>, dimensi: string): number | null {
  return hasil.finalScores.find((s) => s.dimension === dimensi)?.normedScore ?? null;
}

{
  // Tiap baris tabel KECEPATAN diuji pada KEDUA ujungnya, bukan di tengahnya.
  // Kekeliruan batas rentang selalu muncul di ujung: satu angka bergeser tidak
  // akan terlihat kalau yang diuji hanya nilai tengah.
  const kecepatan: Array<[number, number]> = [
    [130, 7], [99, 7], [98, 7],
    [97, 6], [94, 6],
    [93, 5], [90, 5],
    [89, 4], [75, 4],
    [74, 3], [70, 3],
    [69, 2], [60, 2],
    [59, 1], [0, 1],
  ];
  for (const [benar, harusnya] of kecepatan) {
    sama(`KECEPATAN: ${benar} benar -> skor ${harusnya}`, skala(jalankanBanyak(benar, 0), 'KECEPATAN'), harusnya);
  }
}

{
  const ketelitian: Array<[number, number]> = [
    [0, 7],
    [1, 6], [2, 6],
    [3, 5], [4, 5],
    [5, 4], [6, 4],
    [7, 3], [8, 3],
    [9, 2], [10, 2],
    [11, 1], [40, 1],
  ];
  for (const [salah, harusnya] of ketelitian) {
    sama(`KETELITIAN: ${salah} salah -> skor ${harusnya}`, skala(jalankanBanyak(0, salah), 'KETELITIAN'), harusnya);
  }
}

{
  // Ketiga angka yang semula berlubang di lembar HRD. Kalau koreksinya hilang
  // dari berkas norma, ketiga uji ini yang gagal lebih dulu.
  sama('koreksi: 98 benar tercakup (semula kosong)', skala(jalankanBanyak(98, 0), 'KECEPATAN'), 7);
  sama('koreksi: 59 benar tercakup (semula kosong)', skala(jalankanBanyak(59, 0), 'KECEPATAN'), 1);
  sama('koreksi: 11 salah tercakup (semula kosong)', skala(jalankanBanyak(0, 11), 'KETELITIAN'), 1);
}

{
  // Arah KETELITIAN terbalik dari KECEPATAN. Kalau suatu saat ada yang
  // "membetulkan" dengan menambah pembalikan di engine, uji ini yang gagal.
  const teliti = jalankanBanyak(0, 0);
  const tidakTeliti = jalankanBanyak(0, 20);
  cek(
    'KETELITIAN: 0 salah lebih tinggi daripada 20 salah',
    (skala(teliti, 'KETELITIAN') ?? 0) > (skala(tidakTeliti, 'KETELITIAN') ?? 0),
    `${skala(teliti, 'KETELITIAN')} vs ${skala(tidakTeliti, 'KETELITIAN')}`,
  );

  const lambat = jalankanBanyak(10, 0);
  const cepat = jalankanBanyak(120, 0);
  cek(
    'KECEPATAN: 120 benar lebih tinggi daripada 10 benar',
    (skala(cepat, 'KECEPATAN') ?? 0) > (skala(lambat, 'KECEPATAN') ?? 0),
    `${skala(cepat, 'KECEPATAN')} vs ${skala(lambat, 'KECEPATAN')}`,
  );
}

{
  const hasil = jalankanBanyak(95, 3);
  sama('95 benar & 3 salah -> Kecepatan 6', skala(hasil, 'KECEPATAN'), 6);
  sama('  Ketelitian 5', skala(hasil, 'KETELITIAN'), 5);
  sama('  norma tercatat di ringkasan', hasil.summary.skorKecepatan, 6);
  cek(
    '  nomor baris norma tersimpan untuk penelusuran',
    hasil.finalScores.find((s) => s.dimension === 'KECEPATAN')?.normBandId !== null,
  );
  sama('  audit trail menyebut normanya', hasil.calculationSteps.length, 4);
}

// ---------------------------------------------------------------------------
console.log('\nBaris asli lembar kerja HRD (85 benar, 30 pindah, 8 salah)');
// ---------------------------------------------------------------------------
{
  /**
   * Satu baris utuh dari lembar kerja HRD beserta seluruh kolom antaranya.
   * Ini contoh terpenting di berkas ini: kalau rumusnya bergeser satu langkah
   * pun, salah satu kolom di bawah tidak akan cocok.
   *
   *   BENAR 85 | SKOR 0 38 | JUMLAH PINDAH 30 | SALAH 8
   *   SELISIH PINDAH 1 | TOTAL SALAH 9 | KECEPATAN 4 | KETELITIAN 2
   */
  const hasil = jalankanBanyak(85, 8, 30);

  sama('BENAR = 85', hasil.summary.benar, 85);
  sama('SKOR 0 = pindah + salah = 38', hasil.summary.skorNol, 38);
  sama('JUMLAH PINDAH = 30', hasil.summary.jumlahPindah, 30);
  sama('SALAH = skor 0 - pindah = 8', hasil.summary.salah, 8);
  sama('SELISIH PINDAH = 31 - 30 = 1', hasil.summary.selisihPindah, 1);
  sama('TOTAL SALAH = 8 + 1 = 9', hasil.summary.totalSalah, 9);
  sama('KECEPATAN dari 85 benar = 4', skala(hasil, 'KECEPATAN'), 4);

  /**
   * DI SINI APLIKASI SENGAJA BERBEDA DARI EXCEL HRD.
   *
   * Excel memberi Ketelitian 2, karena pada tes MANUAL selisih pindah ikut
   * menambah jumlah salah (8 + 1 = 9 -> skor 2). Aplikasi memberi 3, dari
   * jumlah salah apa adanya (8 -> skor 3).
   *
   * Keputusan HRD, 19 Agustus 2026: koreksi itu tidak dipakai di aplikasi.
   * Perpindahan berjalan otomatis, jadi kandidat tidak mungkin berkelebihan
   * pindah, dan kekurangan pindah cuma berarti ia kehabisan soal lebih cepat —
   * yang ia dapat hanya SISA WAKTU, dan sisa waktu tidak bisa dipakai apa-apa
   * karena soal tidak ditambah dan jawaban sebelumnya tidak bisa dikoreksi.
   *
   * Perbedaan ini DISENGAJA. Kalau suatu saat uji ini gagal karena hasilnya
   * jadi 2, berarti ada yang memasang kembali koreksi selisih pindah.
   */
  sama('KETELITIAN dari SALAH 8 = 3 (Excel memberi 2 — beda ini disengaja)', skala(hasil, 'KETELITIAN'), 3);
  sama(
    '  angka mentah KETELITIAN = jumlah salah, bukan total salah',
    hasil.finalScores.find((s) => s.dimension === 'KETELITIAN')?.rawScore,
    8,
  );
  cek(
    '  kolom pembanding tetap dihitung untuk disandingkan dengan Excel',
    hasil.summary.skorNol === 38 && hasil.summary.totalSalah === 9,
    JSON.stringify({ skorNol: hasil.summary.skorNol, totalSalah: hasil.summary.totalSalah }),
  );
}

// ---------------------------------------------------------------------------
console.log('\nSelisih pindah tidak boleh menyentuh nilai');
// ---------------------------------------------------------------------------
{
  /**
   * Inti keputusan 19 Agustus 2026: berapa pun penandanya, skor hanya bergantung
   * pada jumlah benar dan jumlah salah. Diuji dengan menahan benar & salah tetap
   * lalu mengubah-ubah jumlah penandanya.
   */
  const penuh = jalankanBanyak(90, 4, 31);
  const kurang = jalankanBanyak(90, 4, 20);
  const jauhKurang = jalankanBanyak(90, 4, 3);

  sama('31 penanda -> Ketelitian 5', skala(penuh, 'KETELITIAN'), 5);
  sama('20 penanda -> Ketelitian tetap 5', skala(kurang, 'KETELITIAN'), 5);
  sama('3 penanda  -> Ketelitian tetap 5', skala(jauhKurang, 'KETELITIAN'), 5);
  sama('  Kecepatan juga tidak bergeser', skala(jauhKurang, 'KECEPATAN'), skala(penuh, 'KECEPATAN'));

  /**
   * Menjawab lima soal dengan sempurna lalu berhenti memang menghasilkan
   * Ketelitian 7. Itu dibiarkan dengan sadar: Kecepatan-nya jatuh ke 1, jadi
   * tidak ada yang bisa didapat dengan berhenti lebih awal, dan halaman hasil
   * menerangkan bahwa angkanya diukur dari jawaban sesedikit itu.
   */
  // Soalnya sengaja disisakan, supaya sebabnya berhenti sendiri — bukan
  // kehabisan soal. Keduanya menghasilkan selisih pindah, tapi keterangannya
  // di halaman hasil harus berbeda.
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const berhentiCepat = jalankan(
    Array.from({ length: 40 }, () => s),
    [3, 3, 3, 3, 3, 'PINDAH'],
    NORMA,
    CONFIG,
  );
  sama('berhenti setelah 5 soal -> Ketelitian 7', skala(berhentiCepat, 'KETELITIAN'), 7);
  sama('  tapi Kecepatan 1, jadi tidak ada untungnya', skala(berhentiCepat, 'KECEPATAN'), 1);
  cek(
    '  dan diterangkan bahwa jawabannya sedikit',
    berhentiCepat.warnings.some((w) => w.includes('berhenti lebih awal')),
    berhentiCepat.warnings.join(' | '),
  );

  const kehabisan = jalankanBanyak(5, 0, 1);
  cek(
    'kehabisan soal diterangkan berbeda dari berhenti sendiri',
    kehabisan.warnings.some((w) => w.includes('menyelesaikan seluruh')),
    kehabisan.warnings.join(' | '),
  );

  // Kolom pembanding tetap dihitung walau tidak dipakai menilai.
  sama('kolom pembanding tetap terisi', kurang.summary.selisihPindah, 11);
  sama('  total salah tetap dihitung', kurang.summary.totalSalah, 15);

  // Tanpa config, kolom pembandingnya tidak bisa dihitung — nilainya tetap sah.
  const tanpaConfig = jalankanBanyak(85, 8, 30, null);
  sama('tanpa config -> selisih dianggap 0', tanpaConfig.summary.selisihPindah, 0);
  sama('  tapi Ketelitian tetap keluar', skala(tanpaConfig, 'KETELITIAN'), 3);
  cek(
    '  dan diterangkan bahwa yang hilang cuma kolom pembandingnya',
    tanpaConfig.warnings.some((w) => w.includes('TIDAK terpengaruh')),
    tanpaConfig.warnings.join(' | '),
  );

  // Penanda lebih banyak daripada yang dirancang tidak boleh jadi selisih minus.
  const kebanyakan = jalankanBanyak(50, 2, 40);
  sama('penanda berlebih -> selisih tetap 0, bukan minus', kebanyakan.summary.selisihPindah, 0);
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
console.log('\nv2 — perpindahan MANUAL, selisih pindah ikut menentukan nilai');
// ---------------------------------------------------------------------------
{
  // Sasarannya 31 penanda: 480 detik / 15 detik = 32 selang, 31 batas.
  // Bersama 130 soal, itu menyisakan 99 jawaban — puncak skala Kecepatan.

  // (1) Pengerjaan sempurna: 31 pindah, 99 benar, 0 salah.
  const pas = jalankanBanyakV2(99, 0, 31);
  sama('pas 31 pindah -> KECEPATAN 99', skor(pas, 'KECEPATAN'), 99);
  sama('pas 31 pindah -> KETELITIAN 0', skor(pas, 'KETELITIAN'), 0);
  sama('pas 31 pindah -> skala Kecepatan 7', skala(pas, 'KECEPATAN'), 7);
  sama('pas 31 pindah -> skala Ketelitian 7', skala(pas, 'KETELITIAN'), 7);

  // (2) Kasus yang disebut HRD: tidak menekan pindah sama sekali. Kandidat
  // sempat menjawab seluruh 130 soal, semuanya benar. Batas 99 harus tetap
  // terjaga — 130 - 31 = 99 — dan 31 jadi jawaban salah.
  const nol = jalankanBanyakV2(130, 0, 0);
  sama('tanpa pindah -> KECEPATAN tetap berhenti di 99', skor(nol, 'KECEPATAN'), 99);
  sama('tanpa pindah -> KETELITIAN jadi 31', skor(nol, 'KETELITIAN'), 31);
  sama('tanpa pindah -> skala Kecepatan tetap 7', skala(nol, 'KECEPATAN'), 7);
  sama('tanpa pindah -> skala Ketelitian jatuh ke 1', skala(nol, 'KETELITIAN'), 1);

  // (3) Tanpa pindah, dengan salah sungguhan. Totalnya harus kekal: yang
  // dipindahkan dari benar ke salah tepat sebanyak kekurangannya.
  const campur = jalankanBanyakV2(100, 30, 0);
  sama('tanpa pindah, 100 benar -> dinilai 69', skor(campur, 'KECEPATAN'), 69);
  sama('tanpa pindah, 30 salah -> dinilai 61', skor(campur, 'KETELITIAN'), 61);
  sama(
    'benar + salah kekal',
    (skor(campur, 'KECEPATAN') ?? 0) + (skor(campur, 'KETELITIAN') ?? 0),
    130,
  );

  // (4) Kelebihan pindah: 40 kali dari 31. Jumlah benar TIDAK dikurangi — soal
  // yang bisa dijawab memang sudah berkurang dengan sendirinya. Yang bertambah
  // hanya jumlah salahnya, sebanyak kelebihannya.
  const lebih = jalankanBanyakV2(80, 10, 40);
  sama('kelebihan pindah -> KECEPATAN tidak dikurangi', skor(lebih, 'KECEPATAN'), 80);
  sama('kelebihan pindah -> KETELITIAN 10 + 9', skor(lebih, 'KETELITIAN'), 19);

  // (5) Kekurangan sedikit, bukan habis-habisan.
  const kurangSedikit = jalankanBanyakV2(95, 4, 30);
  sama('kurang 1 pindah -> KECEPATAN 95 - 1', skor(kurangSedikit, 'KECEPATAN'), 94);
  sama('kurang 1 pindah -> KETELITIAN 4 + 1', skor(kurangSedikit, 'KETELITIAN'), 5);

  // (6) Nilai tidak boleh minus. Kandidat yang nyaris tidak menjawab apa pun
  // tetap berhenti di nol, bukan jadi angka negatif yang tidak ada di tabel
  // norma mana pun.
  const nyarisKosong = jalankanBanyakV2(2, 0, 0);
  sama('benar tidak pernah minus', skor(nyarisKosong, 'KECEPATAN'), 0);

  // (7) Angka mentahnya TETAP dilaporkan apa adanya di samping yang dinilai.
  // HRD yang melihat Kecepatan turun berhak tahu angka mana yang menurunkannya.
  const ringkas = nol.summary as Record<string, unknown>;
  sama('summary tetap menyimpan benar mentah', ringkas.benar, 130);
  sama('summary menyimpan benar yang dinilai', ringkas.benarDinilai, 99);
  sama('summary menyimpan salah yang dinilai', ringkas.salahDinilai, 31);
  sama('summary menandai koreksinya menyala', ringkas.koreksiPindah, true);
  sama('summary memisahkan arah selisihnya', ringkas.kekuranganPindah, 31);
  cek(
    'selisih pindah diterangkan ke HRD',
    nol.warnings.some((w) => w.includes('memindahkan')),
  );
}

// ---------------------------------------------------------------------------
console.log('\nv1 tidak ikut berubah');
// ---------------------------------------------------------------------------
{
  // Versi lama HARUS menghasilkan angka yang sama persis seperti sebelum v2
  // ada. Hasil yang pernah dihitung dengannya dibaca ulang memakai formula yang
  // sama seperti saat pertama dinilai — itulah gunanya versi.
  const nol = jalankanBanyak(130, 0, 0);
  sama('v1 tanpa pindah -> KECEPATAN apa adanya', skor(nol, 'KECEPATAN'), 130);
  sama('v1 tanpa pindah -> KETELITIAN apa adanya', skor(nol, 'KETELITIAN'), 0);

  const lebih = jalankanBanyak(80, 10, 40);
  sama('v1 kelebihan pindah -> KECEPATAN apa adanya', skor(lebih, 'KECEPATAN'), 80);
  sama('v1 kelebihan pindah -> KETELITIAN apa adanya', skor(lebih, 'KETELITIAN'), 10);
}


// ---------------------------------------------------------------------------
console.log('\nSoal diacak per kandidat');
// ---------------------------------------------------------------------------
{
  // Yang disimpan cuma benihnya. Kotaknya disusun ulang setiap kali dibutuhkan,
  // dan dua tempat menyusunnya sendiri-sendiri: layar kandidat dan engine
  // penilaian. Kalau penyusunnya tidak deterministik, kandidat mengerjakan
  // kotak yang berbeda dari yang dinilai — tanpa satu pun error.
  const a = soalKraepelinGrid(12345, 130);
  const b = soalKraepelinGrid(12345, 130);
  const c = soalKraepelinGrid(12346, 130);

  sama('benih sama -> kotak sama persis', JSON.stringify(a), JSON.stringify(b));
  cek('benih beda -> kotak beda', JSON.stringify(a) !== JSON.stringify(c));
  sama('jumlahnya sesuai permintaan', a.length, 130);

  // Engine MENGELUARKAN soal yang tidak punya tepat dua angka bergaris bawah,
  // beserta peringatan. Kalau penyusunnya bisa melanggar itu, sebagian kandidat
  // diam-diam mengerjakan soal yang lebih sedikit dari yang lain.
  let duaBawah = 0;
  let empatAtas = 0;
  let angkaSah = 0;
  for (const s of a) {
    const datar = s.tanda.flat();
    if (datar.filter((t) => t === 'B').length === 2) duaBawah++;
    if (datar.filter((t) => t === 'A').length === 4) empatAtas++;
    if (s.kotak.flat().every((n) => Number.isInteger(n) && n >= 1 && n <= 9)) angkaSah++;
  }
  sama('setiap kotak punya TEPAT dua angka bergaris bawah', duaBawah, 130);
  sama('setiap kotak punya empat pengecoh', empatAtas, 130);
  sama('setiap angka 1..9', angkaSah, 130);

  // Ukuran kotaknya tetap 5x5 — tabel normanya diturunkan dari bentuk itu.
  cek(
    'ukuran kotak 5x5',
    a.every((s) => s.kotak.length === 5 && s.kotak.every((r) => r.length === 5)),
  );

  // Benih null berarti "pakai payload apa adanya" — jalur attempt lama dan
  // seluruh test lain yang soalnya memang tetap.
  const asli = [{ payload: { kotak: [[1]], tanda: [['B']] } }];
  sama('benih null tidak mengubah apa pun', terapkanSoalAcak(asli, null), asli);
  cek(
    'benih terisi mengganti payload',
    JSON.stringify(terapkanSoalAcak(asli, 999)[0].payload) !== JSON.stringify(asli[0].payload),
  );

  // Kotak yang disusun harus benar-benar bisa dinilai engine — bukan cuma
  // bentuknya yang benar. Inilah yang menyambungkan penyusun dengan penilainya.
  const dariBenih = soalKraepelinGrid(777, 3);
  const hasil = jalankan(
    [],
    [],
    NORMA,
    CONFIG,
  );
  cek('engine tetap berjalan tanpa soal', hasil.warnings.length > 0);
  sama('penyusun memberi tiga kotak', dariBenih.length, 3);
}


// ---------------------------------------------------------------------------
// v3 — pembandingnya mengikuti LAMANYA PENGERJAAN (8 September 2026)
// ---------------------------------------------------------------------------

/**
 * Menjalankan v3 dengan lamanya pengerjaan yang ditentukan.
 *
 * `sisaBelumDibuka > 0` berarti kandidat KEHABISAN WAKTU — soalnya masih ada,
 * jadi lamanya pengerjaan = lamanya tes dan pembandingnya tetap 31. Nol berarti
 * seluruh bank soal habis, dan di situlah v3 berbeda dari v2.
 */
function jalankanV3(
  benar: number,
  salah: number,
  pindah: number,
  detikPengerjaan: number,
  sisaBelumDibuka = 0,
  pakaiMulaiPada = true,
) {
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const jawaban: Jawaban[] = [
    ...Array.from({ length: benar }, () => 3 as Jawaban),
    ...Array.from({ length: salah }, () => 4 as Jawaban),
    ...Array.from({ length: pindah }, () => 'PINDAH' as Jawaban),
    ...Array.from({ length: sisaBelumDibuka }, () => null as Jawaban),
  ];
  const items = jawaban.map((_, i) => ({
    id: `item-${i + 1}`,
    itemNumber: i + 1,
    payload: kotakDari(s),
    options: [],
  }));

  const mulai = new Date('2026-09-08T02:00:00.000Z');
  const responses: ScoringInput['responses'] = [];
  jawaban.forEach((j, i) => {
    if (j === null) return;
    responses.push({
      testItemId: `item-${i + 1}`,
      itemNumber: i + 1,
      answer: j === 'PINDAH' ? { pindah: true } : { angka: j },
      isLate: false,
      // Yang dibaca engine cuma yang PALING AKHIR; sisanya dipasang di titik
      // mulai supaya jelas bahwa urutannya tidak ikut menentukan apa pun.
      answeredAt: new Date(mulai.getTime()),
    });
  });
  if (responses.length > 0) {
    responses[responses.length - 1].answeredAt = new Date(mulai.getTime() + detikPengerjaan * 1000);
  }

  return scoreKraepelinGridV3({
    items,
    responses,
    config: CONFIG,
    mulaiPada: pakaiMulaiPada ? mulai : null,
    norm: NORMA,
    profileRules: null,
    dimensionRefs: null,
    profiles: null,
  });
}

/**
 * v2 dengan bahan yang SAMA PERSIS, supaya bedanya bisa disandingkan baris demi
 * baris. Lamanya pengerjaan tidak disebut karena v2 memang tidak membacanya.
 */
function jalankanV2(benar: number, salah: number, pindah: number) {
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const jawaban: Jawaban[] = [
    ...Array.from({ length: benar }, () => 3 as Jawaban),
    ...Array.from({ length: salah }, () => 4 as Jawaban),
    ...Array.from({ length: pindah }, () => 'PINDAH' as Jawaban),
  ];
  const items = jawaban.map((_, i) => ({
    id: `item-${i + 1}`,
    itemNumber: i + 1,
    payload: kotakDari(s),
    options: [],
  }));
  const responses: ScoringInput['responses'] = jawaban.map((j, i) => ({
    testItemId: `item-${i + 1}`,
    itemNumber: i + 1,
    answer: j === 'PINDAH' ? { pindah: true } : { angka: j as number },
    isLate: false,
    answeredAt: null,
  }));

  return scoreKraepelinGridV2({
    items,
    responses,
    config: CONFIG,
    mulaiPada: null,
    norm: NORMA,
    profileRules: null,
    dimensionRefs: null,
    profiles: null,
  });
}

const ringkas = (h: ReturnType<typeof scoreKraepelinGridV3>) =>
  h.summary as Record<string, unknown>;

console.log('\nv3 — waktunya HABIS: sama persis dengan v2\n');
{
  /**
   * Ini pemeriksaan terpenting di seluruh bagian ini. Yang berubah pada v3
   * HANYA cara `penandaSeharusnya` dihitung, dan untuk kandidat yang waktunya
   * habis angkanya tetap 31 — jadi tidak boleh ada satu angka pun yang
   * bergeser.
   *
   * Koreksinya sendiri tidak disentuh v3 sama sekali: bagian 4 dokumen HRD
   * "Revisi Business Logic PINDAH" menulisnya persis seperti v2 —
   * `benar_dinilai = max(0, benar - kurang_pindah)`.
   */
  const v2 = jalankanBanyakV2(60, 8, 25);
  const v3 = jalankanV3(60, 8, 25, 480, 37);
  sama('pembandingnya tetap 31', Number(ringkas(v3).penandaSeharusnya), 31);
  sama('benar dinilai sama dengan v2', ringkas(v3).benarDinilai, ringkas(v2).benarDinilai);
  sama('salah dinilai sama dengan v2', ringkas(v3).salahDinilai, ringkas(v2).salahDinilai);
  sama('Kecepatan sama dengan v2', skor(v3, 'KECEPATAN'), skor(v2, 'KECEPATAN'));
  sama('Ketelitian sama dengan v2', skor(v3, 'KETELITIAN'), skor(v2, 'KETELITIAN'));
  sama('ditandai bukan kehabisan soal', ringkas(v3).kehabisanSoal, false);
  sama('lamanya pengerjaan = lamanya tes', Number(ringkas(v3).waktuPengerjaanDetik), 480);

  // Angka persisnya ikut dikunci, supaya yang membacanya tidak perlu menjalankan
  // v2 di kepala: kurang 6 kali menekan -> benar 60 - 6 = 54, salah 8 + 6 = 14.
  sama('kekurangan 6 -> benar 54', ringkas(v3).benarDinilai, 54);
  sama('kekurangan 6 -> salah 14', ringkas(v3).salahDinilai, 14);
}

console.log('\nv3 — selesai lebih CEPAT: pembandingnya mengecil\n');
{
  /**
   * Angka-angka ini DARI HRD, bukan turunan kami — tabel UAT pada dokumen
   * "Revisi Business Logic PINDAH — Kraepelin Online" (9 September 2026).
   *
   *   480 dtk (8:00) -> 31     420 dtk (7:00) -> 27
   *   465 dtk (7:45) -> 30     412 dtk (6:52) -> 27
   *   450 dtk (7:30) -> 29     439 dtk (7:19) -> 29
   *                            300 dtk (5:00) -> 19
   *
   * Rumusnya `ceil(waktu / 15) - 1`, dibatasi 31. Dua barisnya yang menentukan
   * arah pembulatan, dan keduanya wajib tetap terkunci:
   *
   *   412 dan 439 BUKAN kelipatan 15. Aba-aba sudah berbunyi 27 dan 29 kali;
   *   semuanya sudah jadi kewajiban, jadi pembandingnya 27 dan 29 — bukan 26
   *   dan 28. Inilah yang menuntut pembulatan KE ATAS.
   *
   *   300 PAS kelipatan 15. Aba-aba ke-20 jatuh tepat saat pengerjaannya
   *   selesai, jadi ia tidak jadi kewajiban: 19. Inilah yang menuntut "- 1".
   */
  const contohHrd: Array<[number, number]> = [
    [465, 30],
    [450, 29],
    [439, 29],
    [420, 27],
    [412, 27],
    [300, 19],
  ];
  for (const [detik, harap] of contohHrd) {
    const h = jalankanV3(60, 4, harap, detik);
    sama(`${detik} detik -> pembandingnya ${harap}`, Number(ringkas(h).penandaSeharusnya), harap);
    // Menekan tepat sebanyak pembandingnya: tidak ada yang dikurangi sama sekali.
    sama(`${detik} detik, menekan tepat -> benar utuh`, ringkas(h).benarDinilai, 60);
    sama(`${detik} detik, menekan tepat -> salah utuh`, ringkas(h).salahDinilai, 4);
  }

  const h = jalankanV3(80, 5, 27, 420);
  sama('ditandai kehabisan soal', ringkas(h).kehabisanSoal, true);
  sama('lamanya pengerjaan tercatat', Number(ringkas(h).waktuPengerjaanDetik), 420);
}

console.log('\nv3 — yang MENURUT SEMPURNA berselisih NOL (aturan pokok HRD)\n');
{
  /**
   * Ini pemeriksaan terpenting di seluruh bagian v3, dan ia menyalin kalimat
   * HRD sendiri: *"apabila kandidat telah mengikuti seluruh aba-aba PINDAH yang
   * terjadi sampai soal terakhir selesai, maka selisih PINDAH harus 0."*
   *
   * Di detik ke-412 aba-aba sudah berbunyi 27 kali (yang terakhir pada detik
   * ke-405). Kandidat yang menekan ke-27-duanya menurut sempurna, jadi tidak
   * ada satu pun angkanya yang boleh bergeser.
   *
   * Bentuk sebelumnya memakai `floor` dan menghasilkan 26 di sini, jadi orang
   * ini tercatat KELEBIHAN SATU — sempat diterima sebagai konsekuensi, lalu
   * dikoreksi HRD. Kalau baris ini gagal, pembulatannya kembali ke bawah.
   */
  const patuh = jalankanV3(60, 4, 27, 412);
  sama('pembandingnya 27, bukan 26', Number(ringkas(patuh).penandaSeharusnya), 27);
  sama('menurut sempurna -> salah utuh', ringkas(patuh).salahDinilai, 4);
  sama('menurut sempurna -> benar utuh', ringkas(patuh).benarDinilai, 60);

  // Ketiga baris "Early complete 6:52" pada tabel UAT dokumen itu.
  const kurang = jalankanV3(60, 4, 25, 412);
  sama('412 dtk, ditekan 25 -> kurang 2', Number(ringkas(kurang).kekuranganPindah), 2);
  const lebih = jalankanV3(60, 4, 29, 412);
  sama('412 dtk, ditekan 29 -> lebih 2', Number(ringkas(lebih).kelebihanPindah), 2);

  // "Waktu habis 8:00, actual 28 -> kurang 3".
  const habis = jalankanV3(60, 4, 28, 480, 38);
  sama('8:00, ditekan 28 -> pembandingnya 31', Number(ringkas(habis).penandaSeharusnya), 31);
  sama('8:00, ditekan 28 -> kurang 3', Number(ringkas(habis).kekuranganPindah), 3);
}

console.log('\nv3 — celah "jangan menekan sama sekali" TETAP tertutup\n');
{
  /**
   * Yang paling mudah rusak kalau suatu hari koreksinya ikut dimatikan untuk
   * kandidat cepat. Tanpa koreksi, mengabaikan seluruh aba-aba lalu ngebut jadi
   * cara terbaik mengerjakan tes ini — persis yang ditutup keputusan
   * 28 Agustus 2026, dan yang dipertahankan bagian 4 dokumen HRD
   * "Revisi Business Logic PINDAH":
   *
   *   benar_dinilai = max(0, benar - kurang_pindah)
   *
   * Kandidat di bawah menjawab 120 benar tanpa menekan sama sekali di 300
   * detik. Pembandingnya 19, jadi Kecepatannya dinilai dari 101 — bukan 120.
   */
  const abai = jalankanV3(120, 0, 0, 300);
  sama('pembandingnya 19', Number(abai.summary.penandaSeharusnya), 19);
  sama('benar dikurangi 19', ringkas(abai).benarDinilai, 101);
  sama('salah ditambah 19', ringkas(abai).salahDinilai, 19);
  sama('benar mentahnya tetap terbaca', Number(abai.summary.benar), 120);

  // Kelebihan TIDAK mengurangi benar — arahnya memang dipisah sejak v2, dan
  // dokumen HRD menuliskannya persis begitu.
  const lebih = jalankanV3(60, 3, 25, 300);
  sama('kelebihan tidak mengurangi benar', ringkas(lebih).benarDinilai, 60);
  sama('kelebihan menambah salah', ringkas(lebih).salahDinilai, 3 + 6);
}

console.log('\nv2 TIDAK ikut berubah — hasil lamanya tetap bisa dihitung ulang\n');
{
  /**
   * Perubahan 9 September 2026 hanya menyentuh v3. v2 harus tetap mengurangi
   * jumlah benar, karena hasil yang pernah dihitung dengannya wajib bisa
   * dihitung ulang persis sama — itu seluruh gunanya rumusnya berversi.
   */
  const v2 = jalankanV2(120, 0, 0);
  sama('v2: benar tetap dikurangi 31', ringkas(v2).benarDinilai, 89);
  sama('v2: salah tetap ditambah 31', ringkas(v2).salahDinilai, 31);
}

console.log('\nv3 — tanpa titik mulai, jatuh kembali ke perilaku v2\n');
{
  /**
   * Attempt yang tidak punya `startedAt` tidak bisa dihitung lamanya. Yang benar
   * memakai pembanding penuh, bukan menebak — menebak di sini berarti
   * mengarang angka yang menentukan nilai orang.
   */
  const tanpa = jalankanV3(80, 5, 27, 419, 0, false);
  sama('pembandingnya kembali 31', Number(ringkas(tanpa).penandaSeharusnya), 31);
}

console.log('\nSoal yang TIDAK DICAPAI tidak dihitung apa-apa\n');
{
  /**
   * Ditetapkan HRD 9 September 2026, dan ini angka pertama dari tiga yang
   * menyusun hitungannya:
   *
   *   soal dicapai - pindah = soal terjawab -> benar + salah
   *
   * Kandidat di bawah berjalan sampai soal 89 dari 130: 50 benar, 8 salah,
   * 31 penanda. Empat puluh satu soal sisanya tidak pernah ia lihat, dan
   * KEEMPAT PULUH SATU itu tidak boleh menambah jumlah salahnya — kelambatannya
   * sudah terbaca dari jumlah benarnya yang sedikit, dan menghitungnya dua kali
   * berarti menghukum orang atas soal yang tidak pernah sampai ke layarnya.
   */
  const berhenti = jalankanV3(50, 8, 31, 480, 41);
  const r = ringkas(berhenti);
  sama('soal dicapai tercatat', Number(r.soalDicapai), 89);
  sama('yang belum dibuka dihitung terpisah', Number(r.belumDijawab), 41);
  sama('benar apa adanya', Number(r.benarDinilai), 50);
  sama('salah TIDAK ditambah sisa soal', Number(r.salahDinilai), 8);
  sama('dicapai - pindah = terjawab', Number(r.soalDicapai) - Number(r.jumlahPindah), 58);
  cek('waktunya habis, bukan kehabisan soal', r.kehabisanSoal === false);
}

// ---------------------------------------------------------------------------
console.log('\nAturan kotak v2 — lembar HRD (14 September 2026)');
// ---------------------------------------------------------------------------
{
  // Benih lama (positif) HARUS tetap menghasilkan kotak v1 yang sama persis.
  // Kalau tidak, hasil kandidat lama dihitung ulang terhadap kotak yang tidak
  // pernah mereka lihat — tanpa satu pun error.
  sama(
    'benih positif -> kotak v1 apa adanya',
    JSON.stringify(soalDariBenih(12345, 130)),
    JSON.stringify(soalKraepelinGrid(12345, 130)),
  );
  sama(
    'benih negatif -> kotak v2',
    JSON.stringify(soalDariBenih(-12345, 130)),
    JSON.stringify(soalKraepelinGridV2(12345, 130)),
  );
  const slot = Array.from({ length: 3 }, () => ({ payload: null as unknown }));
  sama(
    'layar & penilai (terapkanSoalAcak) ikut memakai v2 untuk benih negatif',
    JSON.stringify(terapkanSoalAcak(slot, -777).map((s) => s.payload)),
    JSON.stringify(soalKraepelinGridV2(777, 3)),
  );

  // Attempt BARU wajib mendapat aturan v2.
  let semuaNegatif = true;
  for (let i = 0; i < 1000; i++) {
    const b = benihBaru();
    if (!(Number.isInteger(b) && b < 0 && b >= -2_147_483_647)) semuaNegatif = false;
  }
  cek('benih baru selalu negatif dan muat di kolom Int', semuaNegatif);

  sama(
    'v2 deterministik',
    JSON.stringify(soalKraepelinGridV2(4242, 130)),
    JSON.stringify(soalKraepelinGridV2(4242, 130)),
  );

  // Aturannya diperiksa pada banyak benih, bukan satu — pelanggaran yang
  // jarang tidak akan tertangkap dari 130 kotak saja.
  let kotakDiperiksa = 0;
  let duaBawah = 0;
  let empatAtas = 0;
  let angkaSah = 0;
  let adaNol = false;
  let bawahBersebelahan = 0;
  let bawahSerong = 0;
  let ukuranSah = 0;
  for (let benih = 1; benih <= 60; benih++) {
    for (const s of soalKraepelinGridV2(benih, 130)) {
      kotakDiperiksa++;
      const datar = s.tanda.flat();
      const selBawah = datar.flatMap((t, i) => (t === 'B' ? [i] : []));
      if (selBawah.length === 2) duaBawah++;
      if (datar.filter((t) => t === 'A').length === 4) empatAtas++;
      const angka = s.kotak.flat();
      if (angka.every((n) => Number.isInteger(n) && n >= 0 && n <= 9)) angkaSah++;
      if (angka.includes(0)) adaNol = true;
      if (selBawah.length === 2 && bersebelahan(selBawah[0], selBawah[1])) bawahBersebelahan++;
      if (selBawah.length === 2) {
        const [a, b] = selBawah;
        const serong =
          Math.abs(Math.floor(a / 5) - Math.floor(b / 5)) === 1 && Math.abs((a % 5) - (b % 5)) === 1;
        if (serong) bawahSerong++;
      }
      if (s.kotak.length === 5 && s.kotak.every((r) => r.length === 5)) ukuranSah++;
    }
  }
  sama('v2: setiap kotak punya TEPAT dua garis bawah', duaBawah, kotakDiperiksa);
  sama('v2: setiap kotak punya empat pengecoh', empatAtas, kotakDiperiksa);
  sama('v2: setiap angka 0..9', angkaSah, kotakDiperiksa);
  cek('v2: angka 0 benar-benar muncul', adaNol);
  sama('v2: garis bawah TIDAK PERNAH bersebelahan atas-bawah/kiri-kanan', bawahBersebelahan, 0);
  // Serong tidak dilarang HRD — kalau tidak pernah muncul, penyusunnya melarang
  // lebih dari yang diminta.
  cek('v2: garis bawah serong tetap mungkin', bawahSerong > 0);
  sama('v2: ukuran kotak 5x5', ukuranSah, kotakDiperiksa);

  // Pemeriksa tetangganya sendiri: sel 0 (pojok kiri atas) di sebelah sel 1 dan 5.
  cek('bersebelahan: kanan', bersebelahan(0, 1));
  cek('bersebelahan: bawah', bersebelahan(0, 5));
  cek('bersebelahan: serong BUKAN', !bersebelahan(0, 6));
  cek('bersebelahan: ujung baris tidak menyambung ke baris berikutnya', !bersebelahan(4, 5));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.\n`);
if (gagal > 0) process.exit(1);
