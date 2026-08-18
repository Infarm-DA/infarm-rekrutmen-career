/**
 * Membangkitkan berkas soal Kraepelin bentuk kotak.
 *
 *   npm run buat:soal-kraepelin-grid
 *   npm run buat:soal-kraepelin-grid -- --jumlah 80 --benih 12345
 *
 * INI BUKAN LEMBAR SOAL RESMI INFARM. Isinya angka acak yang memenuhi aturan
 * bentuknya saja. Gunanya supaya modulnya bisa diuji dari ujung ke ujung
 * sebelum lembar asli HRD tersedia — begitu lembar aslinya ada, timpa
 * prisma/data/kraepelin-grid.txt dengan isi sebenarnya lalu import ulang.
 *
 * Benihnya tetap, jadi perintah yang sama selalu menghasilkan berkas yang sama.
 * Kalau tidak, tiap kali dijalankan kandidat akan mendapat soal berbeda tanpa
 * ada yang menyadari, dan hasil antar kandidat berhenti bisa dibandingkan.
 */

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const TUJUAN = 'prisma/data/kraepelin-grid.txt';

const BARIS = 5;
const KOLOM = 5;
/** Angka yang dijumlahkan. Aturannya: tepat dua, tidak kurang tidak lebih. */
const GARIS_BAWAH = 2;
/** Pengecoh. Justru inilah yang membuat soal ini menguji ketelitian. */
const GARIS_ATAS = 4;

function argumen(nama: string): string | null {
  const i = process.argv.indexOf(`--${nama}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : null;
}

/** xorshift32 — pendek, tanpa dependensi, dan hasilnya sama di mesin mana pun. */
function acak(benih: number) {
  let s = benih >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x1_0000_0000;
  };
}

function main() {
  // 130 soal: jumlah pada form yang dipakai HRD. Bersama 8 menit dan tempo 15
  // detik, 130 - 31 penanda menyisakan 99 jawaban — puncak skala Kecepatan.
  const jumlah = Number(argumen('jumlah') ?? 130);
  const benih = Number(argumen('benih') ?? 20260818);
  if (!Number.isInteger(jumlah) || jumlah < 5) throw new Error('--jumlah minimal 5.');

  const rnd = acak(benih);
  const potongan: string[] = [];

  for (let n = 1; n <= jumlah; n++) {
    const angka: number[][] = [];
    for (let b = 0; b < BARIS; b++) {
      angka.push(Array.from({ length: KOLOM }, () => 1 + Math.floor(rnd() * 9)));
    }

    // Posisi tanda diacak tanpa pengulangan supaya tidak ada sel yang mendapat
    // dua tanda sekaligus — sel seperti itu tidak punya arti yang jelas.
    const semuaSel = Array.from({ length: BARIS * KOLOM }, (_, i) => i);
    for (let i = semuaSel.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [semuaSel[i], semuaSel[j]] = [semuaSel[j], semuaSel[i]];
    }

    const tanda: string[][] = Array.from({ length: BARIS }, () => Array(KOLOM).fill('.'));
    semuaSel.slice(0, GARIS_BAWAH).forEach((sel) => {
      tanda[Math.floor(sel / KOLOM)][sel % KOLOM] = 'B';
    });
    semuaSel.slice(GARIS_BAWAH, GARIS_BAWAH + GARIS_ATAS).forEach((sel) => {
      tanda[Math.floor(sel / KOLOM)][sel % KOLOM] = 'A';
    });

    const baris = angka.map((r, b) =>
      r
        .map((a, k) => `${a}${tanda[b][k] === 'B' ? '_' : tanda[b][k] === 'A' ? '^' : ' '}`)
        .join(' ')
        .trimEnd(),
    );

    potongan.push(`# soal ${n}\n${baris.join('\n')}`);
  }

  const kepala = [
    '# Soal Kraepelin bentuk kotak.',
    '#',
    '# CARA MEMBACANYA',
    '#   Satu soal = satu blok baris angka, dipisah baris kosong.',
    '#   Tiap sel ditulis angkanya, lalu tandanya kalau ada:',
    '#     _   garis bawah  -> ikut dijumlahkan (WAJIB tepat 2 per soal)',
    '#     ^   garis atas   -> pengecoh, tidak ikut dijumlahkan',
    '#     (kosong)         -> polos',
    '#   Jawaban benar TIDAK ditulis di sini. Sistem menghitungnya sendiri dari',
    '#   kedua angka bergaris bawah, lalu mengambil angka terakhirnya:',
    '#     9 + 5 = 14  ->  jawabannya 4',
    '#   Kalau kunci ikut ditulis, suatu saat kotak dan kuncinya akan berbeda,',
    '#   dan yang berbeda itu tidak memunculkan error — hanya skor yang salah.',
    '#',
    '# PERHATIAN',
    '#   BERKAS INI BUKAN LEMBAR SOAL RESMI INFARM. Isinya angka acak yang hanya',
    '#   memenuhi aturan bentuknya, dibangkitkan oleh:',
    `#     npm run buat:soal-kraepelin-grid -- --jumlah ${jumlah} --benih ${benih}`,
    '#   Begitu lembar asli HRD tersedia, timpa berkas ini dengan isi sebenarnya',
    '#   lalu jalankan npm run import:kraepelin-grid.',
    '#',
    `# Ukuran kotak : ${BARIS} x ${KOLOM}`,
    `# Jumlah soal  : ${jumlah}`,
    `# Pengecoh     : ${GARIS_ATAS} angka bergaris atas per soal`,
    '',
  ].join('\n');

  writeFileSync(resolve(TUJUAN), `${kepala}\n${potongan.join('\n\n')}\n`, 'utf8');
  console.log(`${jumlah} soal ditulis ke ${TUJUAN} (benih ${benih}).`);
  console.log('Ingat: ini soal contoh, bukan lembar resmi. Ganti begitu lembar HRD tersedia.');
}

main();
