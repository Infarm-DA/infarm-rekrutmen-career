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

  // Harus DITOLAK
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
