/**
 * Menguji engine CFIT terhadap berkas data yang asli.
 *
 *   npm run verify:cfit
 *
 * Tanpa database dan tanpa .env — engine-nya fungsi murni. Ini pengganti unit
 * test di repo yang belum punya test runner.
 *
 * KEDUA berkas datanya dibaca apa adanya, tidak diketik ulang di sini: kunci
 * jawaban dari `cfit-kunci.csv`, tabel IQ dari `cfit-norma.csv`. Kalau angkanya
 * diketik ulang, uji ini akan tetap lolos walau berkasnya salah — yang diuji
 * cuma salinan di dalam berkas uji.
 *
 * Yang paling penting dikunci di sini ada dua:
 *
 *   1. Soal berkunci ganda benar hanya kalau SELURUH kuncinya dijawab.
 *      Ditetapkan HRD 2 September 2026, menggantikan aturan sebelumnya
 *      ("menjawab salah satunya sudah dihitung benar") yang berlaku selama
 *      layar kandidat cuma bisa menerima satu pilihan. Menjawab satu huruf pada
 *      soal berkunci dua dihitung SALAH, bukan setengah benar.
 *   2. Kedua ujung tabel HRD (0-6 dan 50 benar) berupa BATAS, bukan angka.
 *      Keduanya harus menghasilkan iq === null beserta keterangan "di bawah IQ
 *      55" / "di atas IQ 183" — bukan angka terdekat, bukan hasil garis lurus,
 *      dan bukan pula angka batasnya sendiri.
 *   3. Bagian TIDAK berpindah sendiri. Tiap bagian punya video instruksinya, dan
 *      waktunya baru berjalan setelah kandidat menekan "Mulai bagian ini" —
 *      menonton videonya tidak dihitung waktu. Yang diuji: pembacaan keadaan
 *      bagian, dan aturan bagian mana yang boleh dimulai.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { scoreCfit } from '../src/lib/scoring/cfit';
import {
  bacaBagianCfit,
  bolehAmbilGambarCfit,
  bolehMulaiBagianCfit,
  durasiTesCfit,
  hurufOpsi,
  keadaanBagianCfit,
  type BagianCfitConfig,
  type SesiBagianCfit,
} from '../src/lib/cfit';
import type { NormLookup, ScoringInput } from '../src/lib/scoring/types';

type SoalBerkas = { nomor: number; bagian: number; jumlahOpsi: number; kunci: string[] };

/** Label & lamanya bagian, dibaca dari berkasnya — bukan diketik ulang di sini. */
function bacaBagianBerkas(): BagianCfitConfig[] {
  const teks = readFileSync(resolve('prisma/data/cfit-bagian.csv'), 'utf8').replace(/^﻿/, '');
  const bagian: BagianCfitConfig[] = [];
  for (const baris of teks.split(/\r?\n/)) {
    const isi = baris.trim();
    if (isi === '' || isi.startsWith('#') || isi.startsWith('bagian')) continue;
    const [nomor, label, detik, video] = isi.split(',').map((k) => k.trim());
    bagian.push({
      nomor: Number(nomor),
      label,
      jumlahSoal: 0,
      detik: Number(detik),
      video: video === '' || video === undefined ? null : video,
      /**
       * Diisi belakangan dari kunci soalnya — persis seperti importer. Berkas
       * bagian tidak menyimpannya, dan memang tidak boleh: angka yang berdiri
       * sendiri bisa berselisih dengan kuncinya.
       */
      jumlahJawaban: 1,
    });
  }
  return bagian.sort((a, b) => a.nomor - b.nomor);
}

function bacaKunci(): SoalBerkas[] {
  const teks = readFileSync(resolve('prisma/data/cfit-kunci.csv'), 'utf8').replace(/^﻿/, '');
  const soal: SoalBerkas[] = [];
  for (const baris of teks.split(/\r?\n/)) {
    const isi = baris.trim();
    if (isi === '' || isi.startsWith('#') || isi.startsWith('nomor')) continue;
    const [nomor, bagian, opsi, kunci] = isi.split(',').map((k) => k.trim());
    soal.push({
      nomor: Number(nomor),
      bagian: Number(bagian),
      jumlahOpsi: Number(opsi),
      kunci: kunci.split('|').map((k) => k.trim().toUpperCase()),
    });
  }
  return soal.sort((a, b) => a.nomor - b.nomor);
}

/**
 * Norma tiruan yang meniru importer PERSIS, termasuk perlakuan baris batas:
 * DI_BAWAH/DI_ATAS tidak menghasilkan angka, hanya label. Kalau tiruan ini
 * menyederhanakannya jadi angka, seluruh uji tentang batas jadi tidak menguji
 * apa pun.
 */
function bacaNorma(): NormLookup {
  const teks = readFileSync(resolve('prisma/data/cfit-norma.csv'), 'utf8').replace(/^﻿/, '');
  const bands: Array<{ min: number; max: number; iq: number; arah: string }> = [];
  for (const baris of teks.split(/\r?\n/)) {
    const isi = baris.trim();
    if (isi === '' || isi.startsWith('#') || isi.startsWith('benar_min')) continue;
    const [min, max, iq, arah] = isi.split(',').map((k) => k.trim());
    bands.push({ min: Number(min), max: Number(max), iq: Number(iq), arah: arah.toUpperCase() });
  }

  return {
    normTableId: 'uji',
    code: 'CFIT_IQ',
    name: 'Tabel uji dari berkas',
    version: 1,
    resolveScale(dimension, _scoreSet, rawScore) {
      if (dimension !== 'IQ') return null;
      const b = bands.find((x) => rawScore >= x.min && rawScore <= x.max);
      if (!b) return null;
      const label =
        b.arah === 'DI_BAWAH'
          ? `di bawah IQ ${b.iq}`
          : b.arah === 'DI_ATAS'
            ? `di atas IQ ${b.iq}`
            : `IQ ${b.iq}`;
      return {
        id: `iq-${b.min}-${b.max}`,
        normedScore: b.arah === 'TEPAT' ? b.iq : null,
        percentile: null,
        label,
      };
    },
    resolveCategory() {
      return null;
    },
  };
}

const SOAL = bacaKunci();
const BAGIAN = bacaBagianBerkas();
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
  cek(
    nama,
    dapat === harusnya,
    `dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harusnya)}`,
  );
}

/**
 * Menyusun `items` persis seperti yang dibuat importer: pilihan a..f dengan
 * `weight = 1` pada kunci. Sengaja dibangun dari berkasnya, bukan diketik.
 */
function bangunItems(): ScoringInput['items'] {
  return SOAL.map((s) => ({
    id: `item-${s.nomor}`,
    itemNumber: s.nomor,
    payload: {
      bagian: s.bagian,
      nomorDiBagian: SOAL.filter((x) => x.bagian === s.bagian && x.nomor <= s.nomor).length,
      gambar: `${String(s.nomor).padStart(2, '0')}.jpg`,
    },
    options: Array.from({ length: s.jumlahOpsi }, (_, k) => {
      const huruf = hurufOpsi(k);
      return {
        id: `opt-${s.nomor}-${huruf}`,
        optionKey: huruf,
        dimension: 'IQ',
        statement: `Pilihan ${huruf}`,
        weight: s.kunci.includes(huruf) ? 1 : 0,
        scoreSets: [],
      };
    }),
  }));
}

const ITEMS = bangunItems();

/** `jawaban[nomor]` = huruf yang dipilih, atau `null`/tidak ada = tidak dijawab. */
/**
 * Boleh berupa DAFTAR huruf: sejak 2 September 2026 soal berkunci ganda harus
 * dijawab seluruh kuncinya. Bentuk satu huruf tetap diuji juga — itu bentuk
 * jawaban yang tersimpan pada attempt lama, dan menghitungnya ulang tidak boleh
 * gagal.
 */
function jalankan(
  jawaban: Record<number, string | string[] | null>,
  norm: NormLookup | null = NORMA,
  items: ScoringInput['items'] = ITEMS,
) {
  const responses: ScoringInput['responses'] = [];
  for (const item of items) {
    if (!(item.itemNumber in jawaban)) continue;
    responses.push({
      testItemId: item.id,
      itemNumber: item.itemNumber,
      answer: { pilihan: jawaban[item.itemNumber] },
      isLate: false,
    });
  }
  return scoreCfit({
    items,
    responses,
    /**
     * Config disusun seperti yang ditulis importer, termasuk label dan lamanya
     * bagian. Engine membaca label bagian dari sini — bukan dari daftar di dalam
     * kode — jadi kalau tiruan ini tidak memuatnya, uji per bagian akan
     * memeriksa label bawaan "Bagian N", bukan label yang sebenarnya dipakai.
     */
    config: {
      jumlahSoal: items.length,
      durasiTesDetik: durasiTesCfit(BAGIAN),
      bagian: BAGIAN.map((b) => ({
        ...b,
        jumlahSoal: SOAL.filter((s) => s.bagian === b.nomor).length,
        jumlahJawaban: SOAL.find((s) => s.bagian === b.nomor)?.kunci.length ?? 1,
      })),
    },
    norm,
  });
}

/**
 * Menjawab N soal pertama dengan SELURUH kuncinya; sisanya dibiarkan kosong.
 *
 * Seluruh kuncinya, bukan yang pertama saja: sejak 2 September 2026 soal
 * berkunci ganda yang dijawab satu huruf dihitung SALAH, jadi "benar sebanyak N"
 * baru benar kalau semua hurufnya ikut.
 */
function benarSebanyak(n: number): Record<number, string | string[] | null> {
  const jawaban: Record<number, string | string[] | null> = {};
  for (const s of SOAL.slice(0, n)) jawaban[s.nomor] = s.kunci.length > 1 ? s.kunci : s.kunci[0];
  return jawaban;
}

/** Huruf yang PASTI bukan kunci soal itu. */
function salahUntuk(s: SoalBerkas): string {
  for (let k = 0; k < s.jumlahOpsi; k++) {
    const huruf = hurufOpsi(k);
    if (!s.kunci.includes(huruf)) return huruf;
  }
  throw new Error(`Soal ${s.nomor} tidak punya pilihan yang salah — periksa berkas kuncinya.`);
}

console.log('\n== Berkas kunci jawaban ==');
sama('jumlah soal', SOAL.length, 50);
cek(
  'nomor soal 1..50 tanpa lubang',
  SOAL.every((s, i) => s.nomor === i + 1),
);
sama('soal berkunci ganda', SOAL.filter((s) => s.kunci.length > 1).length, 14);
cek(
  'yang berkunci ganda semuanya bagian 2',
  SOAL.filter((s) => s.kunci.length > 1).every((s) => s.bagian === 2),
);
cek(
  'seluruh bagian 2 berkunci ganda',
  SOAL.filter((s) => s.bagian === 2).every((s) => s.kunci.length === 2),
);
sama('jumlah soal bagian 1', SOAL.filter((s) => s.bagian === 1).length, 13);
sama('jumlah soal bagian 2', SOAL.filter((s) => s.bagian === 2).length, 14);
sama('jumlah soal bagian 3', SOAL.filter((s) => s.bagian === 3).length, 13);
sama('jumlah soal bagian 4', SOAL.filter((s) => s.bagian === 4).length, 10);
cek(
  'bagian 1 & 3 enam pilihan, bagian 2 & 4 lima',
  SOAL.every((s) => s.jumlahOpsi === ([1, 3].includes(s.bagian) ? 6 : 5)),
);
cek(
  'setiap kunci ada di dalam jumlah pilihannya',
  SOAL.every((s) =>
    s.kunci.every((k) => k.charCodeAt(0) - 'A'.charCodeAt(0) < s.jumlahOpsi),
  ),
);

console.log('\n== Lamanya bagian ==');
{
  sama('empat bagian', BAGIAN.length, 4);
  sama('bagian 1 = 180 detik (3 menit)', BAGIAN[0].detik, 180);
  sama('bagian 2 = 240 detik (4 menit)', BAGIAN[1].detik, 240);
  sama('bagian 3 = 180 detik (3 menit)', BAGIAN[2].detik, 180);
  sama('bagian 4 = 150 detik (2,5 menit)', BAGIAN[3].detik, 150);
  sama('lama mengerjakan seluruhnya 750 detik (12,5 menit)', durasiTesCfit(BAGIAN), 750);

  cek(
    'tiap bagian punya soalnya',
    BAGIAN.every((b) => SOAL.some((s) => s.bagian === b.nomor)),
  );
  cek(
    'tiap soal punya bagian yang ada waktunya',
    SOAL.every((s) => BAGIAN.some((b) => b.nomor === s.bagian)),
  );

  // Pembacaan config yang tidak dipercaya: bentuk yang salah harus dibuang,
  // bukan diberi waktu bawaan yang dikarang program.
  sama('config kosong -> tanpa bagian', bacaBagianCfit(null).length, 0);
  sama('config bukan array -> tanpa bagian', bacaBagianCfit({ bagian: 'dua' }).length, 0);
  sama(
    'baris tanpa detik dibuang',
    bacaBagianCfit({ bagian: [{ nomor: 1, label: 'X' }] }).length,
    0,
  );
  sama(
    'detik nol dibuang',
    bacaBagianCfit({ bagian: [{ nomor: 1, label: 'X', detik: 0 }] }).length,
    0,
  );
  sama(
    'baris utuh diterima',
    bacaBagianCfit({ bagian: [{ nomor: 1, label: 'X', detik: 60 }] })[0]?.detik,
    60,
  );
  // Video boleh kosong, dan yang kosong harus terbaca null — bukan string kosong,
  // yang akan membuat runner menggambar pemutar video tanpa sumber.
  sama(
    'video kosong terbaca null',
    bacaBagianCfit({ bagian: [{ nomor: 1, label: 'X', detik: 60, video: '' }] })[0]?.video,
    null,
  );
  sama(
    'video terisi terbaca apa adanya',
    bacaBagianCfit({ bagian: [{ nomor: 1, label: 'X', detik: 60, video: 'a.mp4' }] })[0]?.video,
    'a.mp4',
  );
  cek('videonya belum ada di berkas datanya', BAGIAN.every((b) => b.video === null));
}

console.log('\n== Keadaan bagian: tidak ada perpindahan otomatis ==');
{
  /**
   * Bagian TIDAK berjalan pada jendela tetap. Tiap bagian punya video
   * instruksinya sendiri, ditonton tanpa dihitung waktu, dan waktunya baru
   * berjalan setelah kandidat menekan "Mulai bagian ini". Jadi yang diuji di sini
   * pembacaan baris `attempt_sections` — bukan hitungan detik dari waktu mulai.
   */
  const jam = (detik: number) => new Date(Date.UTC(2026, 7, 21, 9, 0, detik));
  const mulai = (bagian: number, pada: number, lama: number): SesiBagianCfit => ({
    bagian,
    startedAt: jam(pada),
    deadlineAt: jam(pada + lama),
  });

  // Belum ada yang dimulai: tidak ada yang berjalan, dan yang boleh dimulai
  // bagian 1.
  {
    const b = keadaanBagianCfit(BAGIAN, [], jam(0));
    sama('belum mulai: tidak ada yang berjalan', b.berjalan, null);
    sama('belum mulai: berikutnya bagian 1', b.berikutnya?.nomor, 1);
    sama('belum mulai: belum selesai semua', b.selesaiSemua, false);
    cek('belum mulai: keempatnya BELUM', b.daftar.every((x) => x.keadaan === 'BELUM'));
  }

  // Bagian 1 baru dimulai.
  {
    const b = keadaanBagianCfit(BAGIAN, [mulai(1, 0, 180)], jam(10));
    sama('bagian 1 berjalan', b.berjalan?.nomor, 1);
    sama('sisa waktunya 170 detik', b.berjalan?.sisaDetik, 170);
    /**
     * Selagi ada yang berjalan, TIDAK ada yang boleh dimulai. Tanpa syarat itu,
     * kandidat bisa membuka dua bagian di dua tab dan mengerjakan keduanya dengan
     * satu waktu.
     */
    sama('tidak ada yang boleh dimulai selagi ada yang berjalan', b.berikutnya, null);
    sama('bagian 2 masih BELUM', b.daftar[1].keadaan, 'BELUM');
  }

  // Tepat di batasnya: sudah SELESAI, bukan masih berjalan dengan sisa nol.
  {
    const b = keadaanBagianCfit(BAGIAN, [mulai(1, 0, 180)], jam(180));
    sama('tepat di batas: bagian 1 SELESAI', b.daftar[0].keadaan, 'SELESAI');
    sama('tepat di batas: tidak ada yang berjalan', b.berjalan, null);
    sama('tepat di batas: berikutnya bagian 2', b.berikutnya?.nomor, 2);
  }

  /**
   * INI YANG PALING PENTING DI BAGIAN INI: waktu bagian 1 habis pada detik 180,
   * tapi bagian 2 TIDAK ikut mulai. Ia menunggu — kandidat sedang menonton
   * videonya, dan menonton tidak dihitung waktu.
   */
  {
    const b = keadaanBagianCfit(BAGIAN, [mulai(1, 0, 180)], jam(600));
    sama('tujuh menit kemudian, bagian 2 masih BELUM', b.daftar[1].keadaan, 'BELUM');
    sama('tidak ada yang berjalan', b.berjalan, null);
    sama('dan bagian 2 masih boleh dimulai', b.berikutnya?.nomor, 2);
    sama('sisa waktunya belum berkurang', b.daftar[1].sisaDetik, null);
  }

  // Jeda panjang antar bagian tidak mengubah lamanya bagian itu sendiri.
  {
    const b = keadaanBagianCfit(BAGIAN, [mulai(1, 0, 180), mulai(2, 900, 240)], jam(1000));
    sama('bagian 2 berjalan', b.berjalan?.nomor, 2);
    sama('sisa waktunya tetap dihitung dari saat DIMULAI', b.berjalan?.sisaDetik, 140);
    sama('bagian 1 tetap SELESAI', b.daftar[0].keadaan, 'SELESAI');
  }

  // Keempatnya habis: tes boleh ditutup.
  {
    const b = keadaanBagianCfit(
      BAGIAN,
      [mulai(1, 0, 180), mulai(2, 200, 240), mulai(3, 500, 180), mulai(4, 700, 150)],
      jam(1000),
    );
    sama('selesai semua', b.selesaiSemua, true);
    sama('tidak ada yang berjalan', b.berjalan, null);
    sama('tidak ada yang boleh dimulai lagi', b.berikutnya, null);
  }

  sama('tanpa bagian sama sekali: belum selesai', keadaanBagianCfit([], [], jam(0)).selesaiSemua, false);
}

console.log('\n== Boleh tidak satu bagian dimulai ==');
{
  const jam = (detik: number) => new Date(Date.UTC(2026, 7, 21, 9, 0, detik));
  const mulai = (bagian: number, pada: number, lama: number): SesiBagianCfit => ({
    bagian,
    startedAt: jam(pada),
    deadlineAt: jam(pada + lama),
  });
  const daftar = (sesi: SesiBagianCfit[], pada: number) =>
    keadaanBagianCfit(BAGIAN, sesi, jam(pada)).daftar;

  // Awal: hanya bagian 1.
  const awal = daftar([], 0);
  sama('bagian 1 boleh dimulai', bolehMulaiBagianCfit(awal, 1).boleh, true);
  sama('bagian 2 belum boleh — melompat', bolehMulaiBagianCfit(awal, 2).boleh, false);
  sama('bagian 4 belum boleh', bolehMulaiBagianCfit(awal, 4).boleh, false);
  sama('bagian 9 tidak ada', bolehMulaiBagianCfit(awal, 9).boleh, false);
  cek(
    'alasan melompat menyebut bagian yang belum dikerjakan',
    (bolehMulaiBagianCfit(awal, 3) as { alasan: string }).alasan.includes('Bagian 1'),
  );

  // Selagi bagian 1 berjalan.
  const berjalan = daftar([mulai(1, 0, 180)], 10);
  sama('memulai ulang yang sedang berjalan ditolak', bolehMulaiBagianCfit(berjalan, 1).boleh, false);
  sama('memulai bagian 2 selagi 1 berjalan ditolak', bolehMulaiBagianCfit(berjalan, 2).boleh, false);
  cek(
    'alasannya menyebut bagian yang masih berjalan',
    (bolehMulaiBagianCfit(berjalan, 2) as { alasan: string }).alasan.includes('Bagian 1 masih'),
  );

  // Setelah bagian 1 habis.
  const sesudah = daftar([mulai(1, 0, 180)], 200);
  sama('bagian 2 boleh dimulai', bolehMulaiBagianCfit(sesudah, 2).boleh, true);
  /**
   * Yang sudah habis tidak bisa dibuka lagi — ini yang membuat "tertutup
   * selamanya" bukan cuma soal tampilan. Kalau boleh, memuat ulang halaman
   * mengembalikan seluruh waktunya.
   */
  sama('bagian 1 tidak bisa dibuka lagi', bolehMulaiBagianCfit(sesudah, 1).boleh, false);
  cek(
    'alasannya mengatakan waktunya sudah habis',
    (bolehMulaiBagianCfit(sesudah, 1) as { alasan: string }).alasan.includes('sudah habis'),
  );
  sama('bagian 3 masih melompat', bolehMulaiBagianCfit(sesudah, 3).boleh, false);
}

console.log('\n== Tabel konversi IQ ==');
sama('7 benar -> IQ 55', NORMA.resolveScale('IQ', 'MAIN', 7)?.normedScore, 55);
sama('22 benar -> IQ 100', NORMA.resolveScale('IQ', 'MAIN', 22)?.normedScore, 100);
sama('27 benar -> IQ 116', NORMA.resolveScale('IQ', 'MAIN', 27)?.normedScore, 116);
// Kenaikan yang cuma 1 poin ini yang membuat tabelnya tidak boleh ditebak dari
// polanya. Diuji supaya tidak ada yang "merapikannya" jadi deret yang rata.
sama('28 benar -> IQ 117 (naik cuma 1 dari 27)', NORMA.resolveScale('IQ', 'MAIN', 28)?.normedScore, 117);
sama('49 benar -> IQ 183', NORMA.resolveScale('IQ', 'MAIN', 49)?.normedScore, 183);
// Kedua ujung: ADA barisnya, tapi tanpa angka. Bedanya dengan baris yang tidak
// ada sama sekali dijaga di sini — keduanya `iq === null`, tapi yang satu punya
// keterangan yang boleh ditampilkan dan yang lain tidak.
sama('0 benar: tanpa angka', NORMA.resolveScale('IQ', 'MAIN', 0)?.normedScore, null);
sama('0 benar: berlabel batas', NORMA.resolveScale('IQ', 'MAIN', 0)?.label, 'di bawah IQ 55');
sama('6 benar: tanpa angka', NORMA.resolveScale('IQ', 'MAIN', 6)?.normedScore, null);
sama('6 benar: berlabel batas', NORMA.resolveScale('IQ', 'MAIN', 6)?.label, 'di bawah IQ 55');
sama('50 benar: tanpa angka', NORMA.resolveScale('IQ', 'MAIN', 50)?.normedScore, null);
sama('50 benar: berlabel batas', NORMA.resolveScale('IQ', 'MAIN', 50)?.label, 'di atas IQ 183');
cek(
  'seluruh 0..50 punya barisnya',
  Array.from({ length: 51 }, (_, n) => NORMA.resolveScale('IQ', 'MAIN', n)).every(
    (h) => h !== null,
  ),
);
sama('51 benar tidak mungkin, tidak ada barisnya', NORMA.resolveScale('IQ', 'MAIN', 51), null);

console.log('\n== Menghitung: seluruhnya benar (batas atas) ==');
{
  const hasil = jalankan(benarSebanyak(50));
  sama('benar', hasil.summary.benar, 50);
  sama('salah', hasil.summary.salah, 0);
  sama('kosong', hasil.summary.kosong, 0);
  /**
   * HRD menyatakan 50 benar sebagai "di atas skor 49 benar", tanpa angka. Jadi
   * yang harus keluar adalah keterangannya — dan kolom angkanya HARUS tetap
   * kosong, supaya "di atas 183" tidak pernah ikut terhitung sebagai 183.
   */
  sama('IQ tanpa angka', hasil.summary.iq, null);
  sama('IQ berupa batas', hasil.summary.iqBerupaBatas, true);
  sama('keterangannya', hasil.summary.iqTeks, 'di atas IQ 183');
  sama(
    'normedScore pada skor IQ tetap kosong',
    hasil.finalScores.find((s) => s.dimension === 'IQ')?.normedScore,
    null,
  );
  sama(
    'categoryLabel memuat keterangannya',
    hasil.finalScores.find((s) => s.dimension === 'IQ')?.categoryLabel,
    'di atas IQ 183',
  );
  cek(
    'peringatannya menyebut ini bukan kekurangan aplikasi',
    hasil.warnings.some((w) => w.includes('bukan kekurangan aplikasi')),
    hasil.warnings.join(' | '),
  );
  cek(
    'peringatannya melarang menyandingkannya sebagai angka',
    hasil.warnings.some((w) => w.includes('tidak bisa disandingkan sebagai angka')),
  );
}

console.log('\n== Menghitung: batas bawah ==');
{
  // 6 benar dan 0 benar, keduanya "di bawah IQ 55".
  const enam = jalankan(benarSebanyak(6));
  sama('6 benar: tanpa angka', enam.summary.iq, null);
  sama('6 benar: keterangannya', enam.summary.iqTeks, 'di bawah IQ 55');
  sama('6 benar: ditandai sebagai batas', enam.summary.iqBerupaBatas, true);

  // 7 benar tepat di ambangnya — di sini angkanya sudah ada.
  const tujuh = jalankan(benarSebanyak(7));
  sama('7 benar: IQ 55, bukan batas', tujuh.summary.iq, 55);
  sama('7 benar: bukan batas', tujuh.summary.iqBerupaBatas, false);
  sama('7 benar: keterangannya', tujuh.summary.iqTeks, 'IQ 55');
}

console.log('\n== Menghitung: 22 benar -> IQ 100 ==');
{
  const hasil = jalankan(benarSebanyak(22));
  sama('benar', hasil.summary.benar, 22);
  sama('IQ', hasil.summary.iq, 100);
  sama('kosong', hasil.summary.kosong, 28);
  sama('salah', hasil.summary.salah, 0);
  const skorIq = hasil.finalScores.find((s) => s.dimension === 'IQ');
  sama('rawScore IQ = jumlah benar', skorIq?.rawScore, 22);
  sama('normedScore IQ', skorIq?.normedScore, 100);
  sama('categoryLabel', skorIq?.categoryLabel, 'IQ 100');
  cek(
    'ada peringatan bahwa 28 soal tidak dijawab',
    hasil.warnings.some((w) => w.includes('28 soal tidak dijawab')),
    hasil.warnings.join(' | '),
  );
}

console.log('\n== Kunci ganda: KEDUANYA harus dijawab (2 September 2026) ==');
{
  const ganda = SOAL.filter((s) => s.kunci.length > 1);

  // Seluruh kuncinya dijawab -> benar. Urutan huruf tidak boleh berpengaruh:
  // kandidat menekan tombolnya sesuka dia.
  const lengkap = jalankan(Object.fromEntries(ganda.map((s) => [s.nomor, s.kunci])));
  const terbalik = jalankan(Object.fromEntries(ganda.map((s) => [s.nomor, [...s.kunci].reverse()])));
  sama('menjawab kedua kuncinya: semua benar', lengkap.summary.benar, ganda.length);
  sama('urutan huruf tidak berpengaruh', terbalik.summary.benar, ganda.length);
  sama('yang lengkap tidak ada yang salah', lengkap.summary.salah, 0);

  // Satu kunci saja -> SALAH. Inilah perubahan aturannya, dan ia diuji dari
  // kedua arah supaya bukan cuma kunci pertama yang terjaga.
  const pertama = jalankan(Object.fromEntries(ganda.map((s) => [s.nomor, s.kunci[0]])));
  const kedua = jalankan(Object.fromEntries(ganda.map((s) => [s.nomor, s.kunci[1]])));
  sama('kunci pertama saja: tidak ada yang benar', pertama.summary.benar, 0);
  sama('kunci kedua saja: tidak ada yang benar', kedua.summary.benar, 0);
  sama('kunci pertama saja: semuanya salah', pertama.summary.salah, ganda.length);
  sama(
    'yang kurang lengkap dihitung dan disebut',
    pertama.summary.jawabanKurangLengkap,
    ganda.length,
  );
  cek(
    'ada peringatan tentang jawaban yang kurang lengkap',
    pertama.warnings.some((w) => w.includes('kurang dari yang diminta')),
    pertama.warnings.join(' | '),
  );

  // Satu contoh yang disebut namanya, supaya kegagalannya bisa dibaca tanpa
  // menebak: soal 14 berkunci B dan E.
  const soal14 = SOAL.find((s) => s.nomor === 14)!;
  sama('soal 14 berkunci dua', soal14.kunci.length, 2);
  sama('soal 14 dijawab B+E -> benar', jalankan({ 14: ['B', 'E'] }).summary.benar, 1);
  sama('soal 14 dijawab E+B -> benar', jalankan({ 14: ['E', 'B'] }).summary.benar, 1);
  sama('soal 14 dijawab B saja -> salah', jalankan({ 14: 'B' }).summary.salah, 1);
  sama('soal 14 dijawab B saja -> tidak benar', jalankan({ 14: 'B' }).summary.benar, 0);
  sama('soal 14 dijawab B+A -> salah', jalankan({ 14: ['B', 'A'] }).summary.salah, 1);
  sama('soal 14 dijawab A saja -> salah', jalankan({ 14: 'A' }).summary.salah, 1);

  /**
   * Daftar KOSONG bukan jawaban. Kandidat yang melepas kedua hurufnya kembali ke
   * keadaan "belum dijawab", dan itu tidak boleh dihitung salah — sama seperti
   * pilihan yang dibatalkan pada soal berkunci satu.
   */
  sama('soal 14 dijawab daftar kosong -> kosong', jalankan({ 14: [] }).summary.kosong, 50);
  sama('soal 14 dijawab daftar kosong -> tidak salah', jalankan({ 14: [] }).summary.salah, 0);
}

console.log('\n== Salah, kosong, dan pilihan yang tidak ada ==');
{
  const semuaSalah = jalankan(Object.fromEntries(SOAL.map((s) => [s.nomor, salahUntuk(s)])));
  sama('semuanya salah: benar 0', semuaSalah.summary.benar, 0);
  sama('semuanya salah: salah 50', semuaSalah.summary.salah, 50);
  sama('semuanya salah: tanpa angka IQ', semuaSalah.summary.iq, null);
  sama('semuanya salah: "di bawah IQ 55"', semuaSalah.summary.iqTeks, 'di bawah IQ 55');

  const kosongSemua = jalankan({});
  sama('tidak menjawab apa pun: kosong 50', kosongSemua.summary.kosong, 50);
  sama('tidak menjawab apa pun: benar 0', kosongSemua.summary.benar, 0);
  cek(
    'ada peringatan bahwa tidak ada yang dijawab',
    kosongSemua.warnings.some((w) => w.includes('Tidak ada satu pun soal yang dijawab')),
  );

  /**
   * `null` = kandidat membatalkan pilihannya. Harus dihitung KOSONG, bukan
   * salah. Soal 2 dijawab dengan kuncinya sendiri supaya yang diuji benar-benar
   * perlakuan terhadap `null`, bukan huruf yang kebetulan salah.
   */
  const dibatalkan = jalankan({ 1: null, 2: SOAL[1].kunci[0] });
  sama('pilihan dibatalkan dihitung kosong', dibatalkan.summary.kosong, 49);
  sama('pilihan dibatalkan tidak dihitung salah', dibatalkan.summary.salah, 0);
  sama('soal lain tetap terhitung benar', dibatalkan.summary.benar, 1);

  // Huruf yang tidak ada pada soal itu: dihitung SALAH, dan ditandai.
  const asing = jalankan({ 14: 'F' });
  sama('pilihan asing dihitung salah', asing.summary.salah, 1);
  cek(
    'pilihan asing ditandai peringatan',
    asing.warnings.some((w) => w.includes('tidak ada pada soal itu')),
    asing.warnings.join(' | '),
  );
}

console.log('\n== Per bagian ==');
{
  // Menjawab benar HANYA bagian 2, sisanya dibiarkan kosong. Seluruh kuncinya
  // ikut: bagian 2 berkunci dua, dan satu huruf saja dihitung salah.
  const hanyaBagian2 = SOAL.filter((s) => s.bagian === 2);
  const hasil = jalankan(Object.fromEntries(hanyaBagian2.map((s) => [s.nomor, s.kunci])));
  const bagian = hasil.summary.bagian as Array<{
    nomor: number;
    label: string;
    detik: number | null;
    benar: number;
    jumlahSoal: number;
  }>;
  sama('empat bagian terbaca', bagian.length, 4);
  sama('bagian 1 benar 0', bagian.find((b) => b.nomor === 1)?.benar, 0);
  sama('bagian 2 benar 14', bagian.find((b) => b.nomor === 2)?.benar, 14);
  sama('bagian 4 jumlah soal 10', bagian.find((b) => b.nomor === 4)?.jumlahSoal, 10);
  // Label dan lamanya bagian datang dari config, bukan dari daftar di kode.
  sama('label bagian 2 dari config', bagian.find((b) => b.nomor === 2)?.label, 'Klasifikasi');
  sama('lama bagian 2 dari config', bagian.find((b) => b.nomor === 2)?.detik, 240);
  sama(
    'skor pendukung BAGIAN_2',
    hasil.finalScores.find((s) => s.dimension === 'BAGIAN_2')?.rawScore,
    14,
  );
  cek(
    'skor per bagian tidak punya norma',
    hasil.finalScores
      .filter((s) => s.dimension.startsWith('BAGIAN_'))
      .every((s) => s.normedScore === null),
  );
}

console.log('\n== Tanpa tabel norma ==');
{
  const hasil = jalankan(benarSebanyak(22), null);
  sama('jumlah benar tetap dihitung', hasil.summary.benar, 22);
  sama('IQ kosong', hasil.summary.iq, null);
  // Tanpa tabel, tidak ada keterangan apa pun — beda dari baris batas, yang
  // punya keterangan walau tanpa angka.
  sama('tanpa keterangan sama sekali', hasil.summary.iqTeks, null);
  sama('bukan batas', hasil.summary.iqBerupaBatas, false);
  cek(
    'peringatannya menyuruh import norma',
    hasil.warnings.some((w) => w.includes('import:cfit-norma')),
    hasil.warnings.join(' | '),
  );
}

console.log('\n== Soal tanpa kunci: dikeluarkan, bukan dianggap salah ==');
{
  /**
   * Keadaan ini semestinya tidak bisa terjadi — importer menolak berkas yang
   * kuncinya kosong. Yang diuji di sini perilaku engine kalau seseorang menyunting
   * database langsung: soalnya harus DIKELUARKAN dari hitungan, bukan menghukum
   * kandidat atas kesalahan data.
   */
  const rusak: ScoringInput['items'] = ITEMS.map((it, i) =>
    i === 0 ? { ...it, options: it.options.map((o) => ({ ...o, weight: 0 })) } : it,
  );
  const hasil = jalankan(benarSebanyak(23), NORMA, rusak);
  sama('soal tanpa kunci dicatat', hasil.summary.soalTanpaKunci, 1);
  sama('yang dapat dinilai berkurang satu', hasil.summary.dapatDinilai, 49);
  // Soal 1 tidak ikut dihitung, jadi 23 jawaban benar menyisakan 22.
  sama('benar 22, bukan 23', hasil.summary.benar, 22);
  sama('tidak ada yang dihitung salah', hasil.summary.salah, 0);
  cek(
    'ada peringatan bahwa IQ jadi lebih rendah',
    hasil.warnings.some((w) => w.includes('lebih rendah daripada semestinya')),
    hasil.warnings.join(' | '),
  );
}

console.log('\n== Audit trail ==');
{
  const hasil = jalankan(benarSebanyak(22));
  sama('empat langkah', hasil.calculationSteps.length, 4);
  cek(
    'setiap langkah punya penjelasan berbahasa manusia',
    hasil.calculationSteps.every((s) => s.description.length > 40),
  );
  cek(
    'langkah terakhir menyebut nama tabel normanya',
    hasil.calculationSteps[3].description.includes('Tabel uji dari berkas'),
  );
  sama('kontribusi = jumlah soal yang dijawab', hasil.contributions.length, 22);
  cek(
    'kontribusi menyebut kunci soalnya',
    hasil.contributions.every((c) => (c.statementSnapshot ?? '').includes('kunci')),
  );
}

// ── Gambar soal hanya untuk bagian yang SEDANG berjalan (temuan I9) ───────────
console.log('\nGambar soal CFIT untuk kandidat:');
{
  const t = (d: number) => new Date(Date.UTC(2026, 9, 21, 3, 0, d));
  const bagian1: SesiBagianCfit = { bagian: 1, startedAt: t(0), deadlineAt: t(180) };
  const dasar = { berjalan: true, batasAttempt: t(2700), punyaBagian: true, sesi: [bagian1] };
  const boleh = (ubah: Partial<Parameters<typeof bolehAmbilGambarCfit>[0]>) =>
    bolehAmbilGambarCfit({ ...dasar, bagianSoal: 1, sekarang: t(60), ...ubah });
  sama('bagian 1 berjalan → gambar bagian 1 dilayani', boleh({}), true);
  sama('bagian 4 belum dimulai → DITOLAK', boleh({ bagianSoal: 4 }), false);
  sama('sebelum bagian mana pun dimulai → ditolak', boleh({ sesi: [], sekarang: t(0) }), false);
  sama('tetangga dimuat 8 detik setelah batas → masih dilayani (kelonggaran)', boleh({ sekarang: t(188) }), true);
  sama('bagian yang sudah lewat → ditolak', boleh({ sekarang: t(200) }), false);
  sama('attempt tidak berjalan → ditolak', boleh({ berjalan: false }), false);
  sama('batas luar attempt lewat → ditolak', boleh({ batasAttempt: t(30) }), false);
  sama('soal tanpa nomor bagian → ditolak', boleh({ bagianSoal: null }), false);
  sama('config tanpa bagian → ditolak', boleh({ punyaBagian: false }), false);
  const sebulan = 30 * 24 * 3600;
  sama(
    'simulasi rekam video (batas 30 hari) → dilayani',
    boleh({
      batasAttempt: t(sebulan),
      sesi: [{ bagian: 2, startedAt: t(0), deadlineAt: t(sebulan) }],
      bagianSoal: 2,
      sekarang: t(5000),
    }),
    true,
  );
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exit(1);
