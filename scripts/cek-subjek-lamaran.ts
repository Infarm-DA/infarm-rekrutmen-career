import { bacaSubjekLamaran } from '../src/lib/mailbox';

/**
 * Menguji pembacaan subjek `Lamaran - Posisi - Nama`.
 *
 *   npm run cek:subjek
 *
 * TIDAK menyentuh database maupun mailbox — murni memeriksa aturan pembacaannya.
 * Dijalankan setiap kali pola di bacaSubjekLamaran() disentuh: salah baca di
 * sini berarti posisi yang salah tersimpan, dan posisi itulah yang nanti
 * menentukan test apa yang diberikan ke pelamar berikutnya.
 */

const kasus: [string, string | null, string | null][] = [
  // [subjek, posisi yang diharapkan, nama yang diharapkan]
  ['Lamaran - Data Analyst - Ainur Risma', 'Data Analyst', 'Ainur Risma'],
  ['Lamaran-Data Analyst-Ainur Risma', 'Data Analyst', 'Ainur Risma'],
  ['lamaran - data analyst - ainur', 'data analyst', 'ainur'],
  ['LAMARAN - AI Specialist - Budi', 'AI Specialist', 'Budi'],
  ['Lamaran – Data Analyst – Ainur', 'Data Analyst', 'Ainur'],
  ['  Lamaran  -  Data Analyst  -  Ainur Risma  ', 'Data Analyst', 'Ainur Risma'],
  ['Lamaran - Front-End Developer - Ainur', 'Front-End Developer', 'Ainur'],
  ['Lamaran - Staff HR - Ainur Risma M-M', 'Staff HR', 'Ainur Risma M-M'],

  // GARIS BAWAH (8 September 2026). Sebagian papan ketik ponsel menaruh `_` dan
  // `-` di tombol yang sama, jadi pelamar yang menyalin format dari iklan
  // lowongan sering mendapat yang ini.
  ['Lamaran_Data Analyst_Ainur Risma', 'Data Analyst', 'Ainur Risma'],
  ['Lamaran _ Data Analyst _ Ainur Risma', 'Data Analyst', 'Ainur Risma'],
  ['lamaran_data analyst_ainur', 'data analyst', 'ainur'],
  ['  Lamaran _ Data Analyst _ Ainur Risma  ', 'Data Analyst', 'Ainur Risma'],
  // Tanda hubung di dalam posisi tetap utuh kalau pemisahnya garis bawah.
  ['Lamaran_Front-End Developer_Ainur', 'Front-End Developer', 'Ainur'],
  ['Lamaran _ Front-End Developer _ Ainur', 'Front-End Developer', 'Ainur'],

  /**
   * Yang BERSPASI menang atas yang rapat — ini yang paling mudah rusak kalau
   * urutan pengujian polanya ditukar.
   *
   * Kalau bentuk rapat diuji lebih dulu, subjek pertama terbaca sebagai posisi
   * "Data" dan subjek kedua "Front", tanpa satu pun error.
   */
  ['Lamaran - Data_Analyst - Ainur', 'Data_Analyst', 'Ainur'],
  ['Lamaran _ Front-End Developer _ Ainur Risma', 'Front-End Developer', 'Ainur Risma'],

  // Harus DITOLAK
  // Pemisah CAMPUR tidak ditebak: yang mencampurnya hampir pasti mengetik
  // bebas, dan tidak ada satu bacaan pun yang lebih benar dari yang lain.
  ['Lamaran_Data Analyst - Ainur', null, null],
  ['Lamaran - Data Analyst_Ainur', null, null],
  ['Re: Lamaran_Data Analyst_Ainur', null, null],
  ['Lamaran_Data Analyst', null, null],
  ['Re: Lamaran - Data Analyst - Ainur', null, null],
  ['RE: Lamaran-Data Analyst-Ainur', null, null],
  ['Fwd: Lamaran - Data Analyst - Ainur', null, null],
  ['Balasan: Lamaran - Data Analyst - Ainur', null, null],
  ['Lamaran Pekerjaan', null, null],
  ['Lamaran Data Analyst', null, null],
  ['Lamaran - Data Analyst', null, null],
  ['Data Analyst - Ainur Risma', null, null],
  ['CV Ainur', null, null],
  ['', null, null],
];

let gagal = 0;
for (const [subjek, posisi, nama] of kasus) {
  const hasil = bacaSubjekLamaran(subjek);
  const cocok = posisi === null ? hasil === null : hasil?.posisi === posisi && hasil?.nama === nama;
  if (!cocok) {
    gagal += 1;
    console.log(`GAGAL  "${subjek}"`);
    console.log(`       diharapkan: ${posisi === null ? 'ditolak' : `${posisi} | ${nama}`}`);
    console.log(`       hasilnya  : ${hasil ? `${hasil.posisi} | ${hasil.nama}` : 'ditolak'}`);
  } else {
    console.log(`ok     "${subjek}" -> ${hasil ? `${hasil.posisi} | ${hasil.nama}` : 'ditolak'}`);
  }
}

console.log(`\n${kasus.length - gagal}/${kasus.length} benar`);
process.exit(gagal > 0 ? 1 : 0);
