import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FAKTOR_PAPI, SPEK_NORMA, bacaBerkasNorma, periksaNorma } from '../src/lib/norma';

/**
 * Memeriksa papi-norms.csv TANPA menyentuh database.
 *
 *   npm run cek:papi-norms
 *
 * Dipakai psikolog/HRD saat merapikan rentang skor: jalankan, betulkan yang
 * dilaporkan, jalankan lagi, sampai bersih. Baru setelah itu import.
 *
 * Yang diperiksa cuma hal yang bisa dipastikan mesin — bentuk tabel dan cakupan
 * skor 0..9. **Isi kalimat dan letak batasnya tetap keputusan psikolog**; program
 * tidak pernah menebak atau membetulkannya sendiri.
 *
 * Sejak Tahap H5 pemeriksanya `periksaNorma()` di src/lib/norma.ts — yang SAMA
 * dengan importer dan layar Psikotes → Norma. Pemeriksa sendiri di sini berarti
 * berkas yang dinyatakan "siap" bisa ditolak importer, atau sebaliknya.
 */

const NORMS_PATH = SPEK_NORMA.PAPI.berkas[0].path;

const hasil = bacaBerkasNorma('PAPI', { UTAMA: readFileSync(resolve(NORMS_PATH), 'utf8') });
const periksa = hasil.isi ? periksaNorma('PAPI', hasil.isi) : { masalah: [], peringatan: [] };
const masalah = [...hasil.masalah, ...periksa.masalah];
const jumlah = hasil.isi?.bentuk === 'RENTANG' ? hasil.isi.baris.length : 0;

console.log(`Memeriksa ${NORMS_PATH}`);
console.log(`${jumlah} baris rentang terbaca dari ${FAKTOR_PAPI.length} faktor.\n`);

if (masalah.length > 0) {
  console.log(`${masalah.length} hal yang harus dibetulkan:\n`);
  for (const m of masalah) console.log(`  - ${m}\n`);
}

if (periksa.peringatan.length > 0) {
  console.log(`${periksa.peringatan.length} catatan (tidak menghalangi import):\n`);
  for (const c of periksa.peringatan) console.log(`  - ${c}`);
  console.log('');
}

if (masalah.length === 0) {
  console.log('Bentuk tabel dan cakupan skor sudah benar — siap di-import.');
  console.log('Jalankan: npm run import:papi-norms -- --alasan "…"');
  console.log('\nCatatan: yang diperiksa hanya bentuk tabelnya. Ketepatan batas dan');
  console.log('isi kalimatnya tetap tanggung jawab psikolog — program tidak menilainya.');
} else {
  process.exit(1);
}
