import './_sasaran-db';
import { labelCfit } from '../src/lib/norma';
import { jalankanImportNorma, selesai } from './norma-cli';

/**
 * Import tabel konversi CFIT: jumlah jawaban benar -> IQ.
 *
 *   npm run import:cfit-norma -- --alasan "…"
 *
 * Sumber: prisma/data/cfit-norma.csv
 *   benar_min,benar_max,iq,arah
 *
 * Semua baris bertipe SCALE_CONVERSION dengan basis RAW: jumlah benar langsung
 * jadi IQ, tanpa tahap kategori (kategori IQ dibaca dari
 * prisma/data/cfit-kategori.json saat ditampilkan).
 *
 * TIGA ARAH, dan yang dua tidak menghasilkan angka:
 *
 *   TEPAT      normedScore = IQ,  label "IQ 100"
 *   DI_BAWAH   normedScore = NULL, label "di bawah IQ 55"
 *   DI_ATAS    normedScore = NULL, label "di atas IQ 183"
 *
 * Kedua ujung tabel HRD memang dinyatakan sebagai batas, bukan angka.
 * Menyimpannya sebagai angka berarti "di bawah 55" tersimpan sebagai 55 — dan
 * angka itu akan ikut terhitung begitu ada yang merata-ratakan IQ sekelompok
 * kandidat. Yang dibaca engine dari baris seperti ini adalah `label`-nya.
 *
 * Yang diperiksa (`periksaNorma()` di src/lib/norma.ts — pemeriksa yang sama
 * dengan layar Psikotes → Norma), dan semuanya membatalkan import:
 *   - dua baris yang saling menelan (satu jumlah benar punya dua IQ)
 *   - jumlah benar 0..50 yang tidak punya baris sama sekali
 *   - jumlah benar di luar 0..jumlah soal
 *   - lebih dari satu baris DI_BAWAH atau DI_ATAS
 *   - DI_BAWAH yang tidak di ujung bawah, DI_ATAS yang tidak di ujung atas
 *
 * Norma tidak pernah ditimpa: tiap import membuat versi baru dan menonaktifkan
 * yang lama. Definisinya dicari lewat metode scoring, DI LUAR bank soal contoh.
 */
selesai(
  jalankanImportNorma(
    'CFIT',
    {
      source: 'Tabel konversi HRD Infarm, diterima 21 Agustus 2026',
      populationDesc:
        'Diturunkan dari pengerjaan dengan waktu per bagian 3 / 4 / 3 / 2,5 menit. ' +
        'Kedua ujungnya dinyatakan HRD sebagai BATAS, bukan angka: 0-6 benar "di bawah ' +
        'IQ 55", 50 benar "di atas IQ 183". Keduanya tersimpan tanpa angka dengan sengaja.',
    },
    (isi) => {
      if (isi.bentuk !== 'RENTANG') return;
      for (const b of [...isi.baris].sort((a, c) => a.min - c.min)) {
        const rentang = b.min === b.max ? `${b.min}` : `${b.min}-${b.max}`;
        const tanda = b.arah === 'TEPAT' ? ' ' : '*';
        console.log(`  ${tanda} ${rentang.padStart(6)} benar  ->  ${labelCfit(b.arah, b.skor ?? 0)}`);
      }
      console.log(
        '\n* = baris batas: tidak menghasilkan angka IQ, hanya keterangannya. Itu memang yang\n' +
          '  dinyatakan HRD, dan angkanya tidak boleh dikarang.',
      );
    },
  ),
);
