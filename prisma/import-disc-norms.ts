import './_sasaran-db';
import { jalankanImportNorma, selesai } from './norma-cli';

/**
 * Import tabel konversi norma DISC: tally mentah -> skor standar.
 * Ketiga graph punya tabelnya sendiri dan semuanya masuk ke SATU versi norma.
 *
 *   npm run import:disc-norms -- --alasan "…"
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
 * Baris paling atas dan paling bawah tiap tabel dibuat TERBUKA (-99 / 99):
 * tally di luar cakupan tabel tetap mendapat skor standar dari band terdekat.
 *
 * Sel kosong DIIZINKAN tapi dilaporkan: tidak ada baris norma yang dibuat untuk
 * sel itu, sehingga skor standarnya tampil kosong di dashboard beserta
 * peringatan — bukan diisi angka hasil interpolasi.
 *
 * Pembaca & pemeriksa (kunci urut satu-satu, kolom monoton) di
 * src/lib/norma.ts — sama dengan layar Psikotes → Norma (Tahap H5).
 */
selesai(
  jalankanImportNorma(
    'DISC',
    {
      source: 'Import dari prisma/data/disc-norms-conversion.csv + prisma/data/disc-norms-line3.csv',
      populationDesc: 'Tabel konversi yang diberikan HRD Infarm.',
    },
    (isi) => {
      if (isi.bentuk !== 'KISI') return;
      for (const t of isi.tabel) {
        const terisi = t.sel.flat().filter((v) => v !== null).length;
        console.log(`  ${t.id}: ${t.kunci.length} baris kunci, ${terisi} sel terisi`);
      }
      console.log('\nBatas kategori (tinggi/sedang/rendah) BELUM ada — kolom kategori akan kosong.');
    },
  ),
);
