import './_sasaran-db';
import { jalankanImportNorma, selesai } from './norma-cli';

/**
 * Import tabel norma Kraepelin bentuk kotak.
 *
 *   npm run import:kraepelin-norma -- --alasan "…"
 *
 * Sumber: prisma/data/kraepelin-norma.csv
 *   dimensi,nilai_min,nilai_max,skor
 *
 * Dua skala, keduanya 1..7 dan keduanya "7 = terbaik":
 *   KECEPATAN  dicocokkan dari jumlah jawaban BENAR
 *   KETELITIAN dicocokkan dari jumlah jawaban SALAH (makin sedikit makin tinggi)
 *
 * Semua baris bertipe SCALE_CONVERSION dengan basis RAW: angka mentahnya
 * langsung dikonversi ke skor 1..7, tanpa tahap kategori. Kategori
 * tinggi/sedang/rendah TIDAK dibuat — lembar HRD memberi skala 1..7, dan
 * memetakannya lagi ke tiga tingkatan berarti mengarang batas yang tidak ada di
 * sumbernya.
 *
 * Pembaca, pemeriksa (tiap dimensi tertutup rapat 0..999, diperiksa angka per
 * angka), dan penyimpannya ada di `src/lib/norma.ts` + `norma-simpan.ts` —
 * yang sama dengan layar Psikotes → Norma (Tahap H5). Setiap import membuat
 * versi baru dan menonaktifkan yang lama; versi lama tidak dihapus karena
 * test_results.norm_table_id merujuknya.
 */
selesai(
  jalankanImportNorma(
    'KRAEPELIN',
    {
      source: 'Lembar norma HRD Infarm, dikonfirmasi 18 Agustus 2026',
      populationDesc:
        'Diturunkan dari pengerjaan lewat Google Form (mengeklik di layar), ' +
        'bukan tulis tangan di kertas — karena itu boleh dipakai untuk versi aplikasi ini.',
    },
    (isi) => {
      if (isi.bentuk !== 'RENTANG') return;
      for (const dimensi of ['KECEPATAN', 'KETELITIAN']) {
        const milik = isi.baris.filter((b) => b.dimensi === dimensi).sort((a, b) => (b.skor ?? 0) - (a.skor ?? 0));
        console.log(`\n  ${dimensi}`);
        for (const b of milik) {
          const rentang = b.max >= 999 ? `${b.min} ke atas` : b.min === b.max ? `${b.min}` : `${b.min}-${b.max}`;
          console.log(`    ${rentang.padStart(12)}  ->  skor ${b.skor}`);
        }
      }
    },
  ),
);
