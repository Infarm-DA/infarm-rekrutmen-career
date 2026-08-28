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
import {
  BARIS_KOTAK as BARIS,
  GARIS_ATAS,
  KOLOM_KOTAK as KOLOM,
  soalKraepelinGrid,
} from '../src/lib/kraepelin-soal';

const TUJUAN = 'prisma/data/kraepelin-grid.txt';

function argumen(nama: string): string | null {
  const i = process.argv.indexOf(`--${nama}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : null;
}

function main() {
  // 130 soal: jumlah pada form yang dipakai HRD. Bersama 8 menit dan tempo 15
  // detik, 130 - 31 penanda menyisakan 99 jawaban — puncak skala Kecepatan.
  const jumlah = Number(argumen('jumlah') ?? 130);
  const benih = Number(argumen('benih') ?? 20260818);
  if (!Number.isInteger(jumlah) || jumlah < 5) throw new Error('--jumlah minimal 5.');

  // Penyusunnya SATU, dipakai bersama layar kandidat dan engine penilaian.
  // Menyalinnya ke sini berarti dua penyusun untuk bentuk soal yang sama, dan
  // yang menyimpang tidak memunculkan error — hanya kunci yang berbeda dari
  // kotaknya.
  const potongan: string[] = [];
  const soal = soalKraepelinGrid(benih, jumlah);

  for (let n = 1; n <= jumlah; n++) {
    const { kotak: angka, tanda } = soal[n - 1];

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
