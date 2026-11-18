import { alasanCekNama, perluCekNama } from '../src/lib/cek-nama';
import { TANPA_SUBJEK, bacaSubjekLamaran, isiDariSubjek, subjekLamaranDikenali } from '../src/lib/subjek-lamaran';

/**
 * Menguji pembacaan subjek `Lamaran - Posisi - Nama`.
 *
 *   npm run cek:subjek
 *
 * TIDAK menyentuh database maupun mailbox — murni memeriksa aturan pembacaannya.
 * Dijalankan setiap kali `src/lib/subjek-lamaran.ts` disentuh: salah baca di
 * sini berarti posisi yang salah tersimpan, dan posisi itulah yang nanti
 * menentukan test apa yang diberikan ke pelamar berikutnya.
 *
 * Tiga hal diperiksa per subjek (26 Oktober 2026):
 *  - SESUAI (tiga bagian) → posisi & nama dari subjek;
 *  - DIKENALI → ikut ditarik walau tidak bertanda (aturan lama, tidak berubah);
 *  - isi kolom lamaran: nama pengirim + subjek utuh kalau tidak sesuai.
 */

const PENGIRIM = 'Nama Akun Email';

type Kasus = {
  subjek: string;
  /** null = tidak sesuai aturan. */
  sesuai: { posisi: string; nama: string } | null;
  dikenali: boolean;
};

const s = (posisi: string, nama: string) => ({ posisi, nama });

const kasus: Kasus[] = [
  // Contoh HRD (26 Oktober 2026).
  { subjek: 'Lamaran_Koordinator Warehouse Jakarta_Dani Pranayudha', sesuai: s('Koordinator Warehouse Jakarta', 'Dani Pranayudha'), dikenali: true },

  // Tiga bagian, tanda hubung.
  { subjek: 'Lamaran - Data Analyst - Ainur Risma', sesuai: s('Data Analyst', 'Ainur Risma'), dikenali: true },
  { subjek: 'Lamaran-Data Analyst-Ainur Risma', sesuai: s('Data Analyst', 'Ainur Risma'), dikenali: true },
  { subjek: 'lamaran - data analyst - ainur', sesuai: s('data analyst', 'ainur'), dikenali: true },
  { subjek: 'LAMARAN - AI Specialist - Budi', sesuai: s('AI Specialist', 'Budi'), dikenali: true },
  { subjek: 'Lamaran – Data Analyst – Ainur', sesuai: s('Data Analyst', 'Ainur'), dikenali: true },
  { subjek: '  Lamaran  -  Data   Analyst  -  Ainur   Risma  ', sesuai: s('Data Analyst', 'Ainur Risma'), dikenali: true },
  { subjek: 'Lamaran - Front-End Developer - Ainur', sesuai: s('Front-End Developer', 'Ainur'), dikenali: true },
  { subjek: 'Lamaran - Staff HR - Ainur Risma M-M', sesuai: s('Staff HR', 'Ainur Risma M-M'), dikenali: true },
  // Spasi tidak rata — dikenali sejak dulu, dan memang tiga bagian.
  { subjek: 'Lamaran - Data Analyst-Ainur', sesuai: s('Data Analyst', 'Ainur'), dikenali: true },

  // Tiga bagian, garis bawah.
  { subjek: 'Lamaran_Data Analyst_Ainur Risma', sesuai: s('Data Analyst', 'Ainur Risma'), dikenali: true },
  { subjek: 'Lamaran _ Data Analyst _ Ainur Risma', sesuai: s('Data Analyst', 'Ainur Risma'), dikenali: true },
  { subjek: 'lamaran_data analyst_ainur', sesuai: s('data analyst', 'ainur'), dikenali: true },
  { subjek: '  Lamaran _  Data Analyst _ Ainur  Risma  ', sesuai: s('Data Analyst', 'Ainur Risma'), dikenali: true },
  { subjek: 'Lamaran_Front-End Developer_Ainur', sesuai: s('Front-End Developer', 'Ainur'), dikenali: true },
  { subjek: 'Lamaran _ Front-End Developer _ Ainur', sesuai: s('Front-End Developer', 'Ainur'), dikenali: true },

  /**
   * Yang BERSPASI menang atas yang rapat — ini yang paling mudah rusak kalau
   * urutan pemisahnya ditukar.
   */
  { subjek: 'Lamaran - Data_Analyst - Ainur', sesuai: s('Data_Analyst', 'Ainur'), dikenali: true },
  { subjek: 'Lamaran _ Front-End Developer _ Ainur Risma', sesuai: s('Front-End Developer', 'Ainur Risma'), dikenali: true },

  /**
   * EMPAT bagian atau lebih: TIDAK sesuai — tidak ditebak, bagiannya tidak
   * digabung (26 Oktober 2026). Tetap DIKENALI: email ini ditarik seperti
   * sebelumnya, hanya posisi & namanya tidak diambil dari subjek.
   */
  { subjek: 'Lamaran_Data_Analyst_Ainur', sesuai: null, dikenali: true },
  { subjek: 'Lamaran-Front-End Developer-Ainur', sesuai: null, dikenali: true },
  { subjek: 'Lamaran - Data Analyst - Ainur - Jakarta', sesuai: null, dikenali: true },

  // Nama kosong.
  { subjek: 'Lamaran_Data Analyst_', sesuai: null, dikenali: false },
  { subjek: 'Lamaran - Data Analyst - ', sesuai: null, dikenali: false },
  { subjek: 'Lamaran_Data Analyst_ ', sesuai: null, dikenali: false },

  // Pemisah CAMPUR tidak ditebak.
  { subjek: 'Lamaran_Data Analyst - Ainur', sesuai: null, dikenali: false },
  { subjek: 'Lamaran - Data Analyst_Ainur', sesuai: null, dikenali: false },

  // Balasan, penerusan, dan subjek format lain.
  { subjek: 'Re: Lamaran_Data Analyst_Ainur', sesuai: null, dikenali: false },
  { subjek: 'Re: Lamaran - Data Analyst - Ainur', sesuai: null, dikenali: false },
  { subjek: 'RE: Lamaran-Data Analyst-Ainur', sesuai: null, dikenali: false },
  { subjek: 'Fwd: Lamaran - Data Analyst - Ainur', sesuai: null, dikenali: false },
  { subjek: 'Balasan: Lamaran - Data Analyst - Ainur', sesuai: null, dikenali: false },
  { subjek: 'Lamaran_Data Analyst', sesuai: null, dikenali: false },
  { subjek: 'Lamaran Pekerjaan', sesuai: null, dikenali: false },
  { subjek: 'Lamaran Data Analyst', sesuai: null, dikenali: false },
  { subjek: 'Lamaran - Data Analyst', sesuai: null, dikenali: false },
  { subjek: 'Data Analyst - Ainur Risma', sesuai: null, dikenali: false },
  { subjek: 'CV Ainur', sesuai: null, dikenali: false },
  { subjek: '', sesuai: null, dikenali: false },
  // Subjek KOSONG / hanya spasi → ketikan posisi "(tanpa subjek)" (keputusan HRD).
  { subjek: '   ', sesuai: null, dikenali: false },
];

let gagal = 0;
const tulis = (h: { posisi: string; nama: string } | null) => (h ? `${h.posisi} | ${h.nama}` : 'tidak sesuai');

for (const k of kasus) {
  const hasil = bacaSubjekLamaran(k.subjek);
  const dikenali = subjekLamaranDikenali(k.subjek);
  const isi = isiDariSubjek(k.subjek, PENGIRIM);
  const harapIsi = k.sesuai
    ? { applicantName: k.sesuai.nama, positionApplied: k.sesuai.posisi, posisiDicocokkan: k.sesuai.posisi }
    : {
        applicantName: PENGIRIM,
        positionApplied: k.subjek.replace(/\s+/g, ' ').trim() || TANPA_SUBJEK,
        posisiDicocokkan: null,
      };

  const masalah: string[] = [];
  if (tulis(hasil) !== tulis(k.sesuai)) masalah.push(`sesuai: diharapkan ${tulis(k.sesuai)}, hasilnya ${tulis(hasil)}`);
  if (dikenali !== k.dikenali) masalah.push(`dikenali: diharapkan ${k.dikenali}, hasilnya ${dikenali}`);
  if (JSON.stringify(isi) !== JSON.stringify(harapIsi)) {
    masalah.push(`isi: diharapkan ${JSON.stringify(harapIsi)}, hasilnya ${JSON.stringify(isi)}`);
  }

  if (masalah.length > 0) {
    gagal += 1;
    console.log(`GAGAL  "${k.subjek}"`);
    for (const m of masalah) console.log(`       ${m}`);
  } else {
    console.log(`ok     "${k.subjek}" -> ${tulis(hasil)}${k.dikenali ? '' : ' · tidak ditarik tanpa tanda'}`);
  }
}

// Besar-kecil huruf nama tidak pernah diubah.
const hurufTiga = bacaSubjekLamaran('Lamaran_Staff IT_dAnI pRaNa');
if (hurufTiga?.nama !== 'dAnI pRaNa') {
  gagal += 1;
  console.log(`GAGAL  huruf nama diubah: ${hurufTiga?.nama}`);
}

// Tanpa subjek sama sekali (null): nama pengirim, ketikan "(tanpa subjek)".
const kosong = isiDariSubjek(null, null);
if (kosong.applicantName !== null || kosong.positionApplied !== TANPA_SUBJEK || kosong.posisiDicocokkan !== null) {
  gagal += 1;
  console.log(`GAGAL  subjek kosong: ${JSON.stringify(kosong)}`);
}

// "Cek nama" (26 Oktober 2026): nama yang tampak seperti nama akun email.
const KASUS_NAMA: { nama: string; email: string | null; tanda: boolean }[] = [
  { nama: 'dani.p99', email: null, tanda: true },
  { nama: 'Dani Pranayudha', email: null, tanda: false },
  { nama: 'dani pranayudha', email: null, tanda: true },
  { nama: 'Dani_Pranayudha', email: null, tanda: true },
  { nama: 'Dani', email: null, tanda: true },
  // T058 (18 November 2026): nama berbentuk nama orang (dua kata, tidak huruf
  // kecil semua) tidak ditandai walau sama dengan bagian depan email.
  { nama: 'Dani Pranayudha', email: 'danipranayudha@gmail.com', tanda: false },
  { nama: 'Budi Santoso', email: 'budi.santoso@contoh.test', tanda: false },
  { nama: 'danipranayudha', email: 'danipranayudha@gmail.com', tanda: true },
  { nama: 'Dani Pranayudha', email: 'dani.p@gmail.com', tanda: false },
  { nama: "Siti Nur'aini", email: null, tanda: false },
  { nama: '   ', email: null, tanda: true },
];
for (const k of KASUS_NAMA) {
  const hasil = perluCekNama({ nama: k.nama, email: k.email, namaDicek: false });
  const alasan = alasanCekNama(k.nama, k.email).join(', ');
  if (hasil !== k.tanda) {
    gagal += 1;
    console.log(`GAGAL  cek nama "${k.nama}" (${k.email ?? '-'}): diharapkan ${k.tanda}, alasan ${alasan}`);
  } else {
    console.log(`ok     cek nama "${k.nama}" -> ${hasil ? alasan : 'tanpa tanda'}`);
  }
}
// Setelah HRD menyimpan lewat Ubah data, tanda hilang walau aturannya masih kena.
if (perluCekNama({ nama: 'dani.p99', email: null, namaDicek: true })) {
  gagal += 1;
  console.log('GAGAL  cek nama: tanda tidak hilang setelah Ubah data');
}

const jumlah = kasus.length + KASUS_NAMA.length;
console.log(`\n${jumlah - gagal}/${jumlah} benar`);
process.exit(gagal > 0 ? 1 : 0);
