/**
 * Membangkitkan deret angka Kraepelin dan menulisnya ke
 * `prisma/data/kraepelin-kolom.txt`.
 *
 *   npm run buat:kolom-kraepelin
 *
 * KENAPA DIBANGKITKAN, BUKAN DIKETIK
 * ----------------------------------
 * Lembar Kraepelin berisi ribuan angka. Mengetiknya manual bukan hanya lama —
 * salah ketik satu angka tidak akan pernah ketahuan, karena tidak ada yang
 * kelihatan salah: kandidat tetap bisa menjumlahkan, dan skornya tetap keluar.
 * Yang berubah cuma kebenarannya.
 *
 * PERINGATAN PENTING
 * ------------------
 * Angka di sini **bukan** salinan lembar Kraepelin resmi. Ia dibangkitkan
 * program dengan benih tetap. Untuk mengukur kecepatan dan kestabilan hitung,
 * deret acak dengan syarat di bawah sudah memadai — tapi kalau Infarm memakai
 * lembar tertentu dan normanya diturunkan dari lembar itu, **ganti isi
 * berkasnya dengan deret yang asli**. Importer membaca berkas, bukan skrip ini.
 *
 * Benihnya tetap supaya berkasnya bisa dibangkitkan ulang sama persis. Deret
 * yang berubah tiap kali dijalankan akan membuat hasil dua kandidat tidak bisa
 * dibandingkan, dan tidak ada gejala apa pun yang menunjukkannya.
 *
 * Syarat yang dijaga:
 *   - angka 1..9 saja, tanpa 0 (0 membuat sebagian penjumlahan tidak menguji apa-apa)
 *   - tidak ada dua angka sama berdampingan (hasilnya jadi pola yang gampang ditebak)
 *   - tidak ada tiga langkah berurutan naik/turun satu (mis. 3-4-5-6)
 */

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const TUJUAN = 'prisma/data/kraepelin-kolom.txt';

/** Sengaja tetap — lihat catatan di atas. */
const BENIH = 20260814;
const JUMLAH_KOLOM = 50;
/**
 * Panjang kolom dibuat berlebih dengan sengaja.
 *
 * Dalam 15 detik, orang tercepat mengerjakan sekitar 30 penjumlahan. Kalau
 * kolomnya bisa habis, yang terukur berubah dari "seberapa cepat" jadi
 * "seberapa panjang kolomnya" — dan kandidat tercepat justru jadi tidak
 * terbedakan satu sama lain.
 */
const PANJANG_KOLOM = 60;

/** Xorshift32 — kecil, cukup acak untuk keperluan ini, dan hasilnya sama di mana pun. */
function pengacak(benih: number): () => number {
  let s = benih >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x100000000;
  };
}

function buatKolom(acak: () => number): number[] {
  const kolom: number[] = [];
  while (kolom.length < PANJANG_KOLOM) {
    const angka = 1 + Math.floor(acak() * 9);
    const a = kolom[kolom.length - 1];
    const b = kolom[kolom.length - 2];

    if (angka === a) continue;
    // Tiga langkah berurutan naik/turun satu — 3-4-5 atau 7-6-5 — membuat
    // hasil penjumlahannya bisa diantisipasi tanpa benar-benar menghitung.
    if (a !== undefined && b !== undefined && angka - a === a - b && Math.abs(angka - a) === 1) {
      continue;
    }
    kolom.push(angka);
  }
  return kolom;
}

const acak = pengacak(BENIH);
const kolom = Array.from({ length: JUMLAH_KOLOM }, () => buatKolom(acak));

const isi = [
  '# Kraepelin — deret angka per kolom',
  '#',
  '# Satu baris = satu kolom, ditulis SESUAI URUTAN KERJA kandidat.',
  '# Artinya baris ini dibaca dari kiri ke kanan mengikuti arah pengerjaan,',
  '# bukan mengikuti tampilan di layar. Runner yang membalik tampilannya kalau',
  '# arah pengerjaannya dari bawah ke atas.',
  '#',
  '# Jawaban yang benar untuk pasangan ke-i = (angka[i] + angka[i+1]) mod 10.',
  `# Jadi kolom sepanjang ${PANJANG_KOLOM} angka menyediakan ${PANJANG_KOLOM - 1} penjumlahan.`,
  '#',
  '# DIBANGKITKAN OTOMATIS oleh scripts/buat-kolom-kraepelin.ts.',
  '# BUKAN salinan lembar Kraepelin resmi. Kalau Infarm memakai lembar tertentu',
  '# dan normanya diturunkan dari lembar itu, ganti isi berkas ini dengan deret',
  '# yang asli — importer membaca berkas ini, bukan skripnya.',
  '#',
  '# Baris yang diawali # dan baris kosong diabaikan importer.',
  '',
  ...kolom.map((k) => k.join('')),
  '',
].join('\n');

writeFileSync(resolve(TUJUAN), isi, 'utf8');

console.log(`${JUMLAH_KOLOM} kolom x ${PANJANG_KOLOM} angka ditulis ke ${TUJUAN}.`);
console.log(`Tiap kolom menyediakan ${PANJANG_KOLOM - 1} penjumlahan.`);
console.log(`Benih ${BENIH} — menjalankan ulang menghasilkan berkas yang sama persis.`);
