import './_sasaran-db';
import { jalankanImportNorma, selesai } from './norma-cli';

/**
 * Import tabel norma PAPI Kostick: rentang skor -> deskripsi hasil.
 *
 *   npm run import:papi-norms -- --alasan "…"
 *
 * Sumber: prisma/data/papi-norms.csv
 *   faktor,skor_min,skor_max,deskripsi
 *
 * Berbeda dari DISC, PAPI tidak punya konversi skala — skor mentah 0..9 langsung
 * dicocokkan ke rentangnya. Karena itu semua baris di sini bertipe CATEGORY
 * dengan basis RAW.
 *
 * **Tidak ada kolom Rendah/Sedang/Tinggi.** Lembar tafsir PAPI dari HRD memberi
 * jumlah rentang yang berbeda-beda tiap faktor — dari tiga sampai enam (L dan
 * P) — jadi tiga kategori tetap tidak bisa memuatnya. (Keputusan HRD,
 * 11 Agustus 2026.)
 *
 * Untuk memeriksa berkasnya tanpa menyentuh database: npm run cek:papi-norms
 *
 * Import ditolak kalau rentang satu faktor bertumpang tindih atau menyisakan
 * lubang di antara 0..9 — `periksaNorma()` di src/lib/norma.ts, pemeriksa yang
 * sama dengan layar Psikotes → Norma. Setiap import membuat versi baru dan
 * menonaktifkan yang lama.
 */
selesai(
  jalankanImportNorma(
    'PAPI',
    {
      source: 'Import dari prisma/data/papi-norms.csv',
      populationDesc:
        'Rentang skor per faktor sesuai lembar tafsir PAPI Kostick dari HRD Infarm. ' +
        'Jumlah rentang berbeda-beda tiap faktor; tanpa pengelompokan Rendah/Sedang/Tinggi.',
    },
    (isi) => {
      if (isi.bentuk !== 'RENTANG') return;
      const kosong = isi.baris.filter((b) => !b.deskripsi).length;
      console.log(`Deskripsi hasil terisi: ${isi.baris.length - kosong} dari ${isi.baris.length}.`);
    },
  ),
);
