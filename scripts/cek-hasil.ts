/**
 * Memeriksa pembacaan intisari hasil test — TANPA database, tanpa .env.
 *
 *   npm run cek:hasil
 *
 * Kenapa ini perlu: jendela keputusan setelah tes menampilkan angka yang
 * dipakai menggugurkan orang. Angka yang salah dibaca di sana tidak memunculkan
 * error — ia cuma tampil, dan yang membacanya tidak punya cara tahu bahwa
 * summary-nya sebenarnya berkata lain.
 *
 * Yang diuji terutama SATU HAL: kalau fieldnya tidak ada, barisnya tidak muncul
 * — bukan diisi nol atau tanda hubung yang terbaca seperti hasil sungguhan.
 */

import { polaKraepelin, polaYangMemuat } from '../src/lib/kraepelin-pola';
import { bolehDibandingkan, ringkasHasil } from '../src/lib/hasil-ringkas';
import {
  AMBANG_CFIT,
  CATATAN_CFIT,
  KATEGORI_CFIT,
  bacaKategoriCfit,
  kategoriCfit,
} from '../src/lib/cfit-kategori';
import {
  CATATAN_KRAEPELIN,
  HAL_DIHINDARI_KRAEPELIN,
  POLA_KRAEPELIN,
  KOMBINASI_KRAEPELIN,
  interpretasiKraepelin,
} from '../src/lib/kraepelin-interpretasi';

let lolos = 0;
let gagal = 0;

function sama(judul: string, dapat: unknown, harusnya: unknown) {
  const a = JSON.stringify(dapat);
  const b = JSON.stringify(harusnya);
  if (a === b) {
    lolos++;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal++;
    console.log(`  ✗ ${judul}\n      dapat    : ${a}\n      harusnya : ${b}`);
  }
}

console.log('CFIT:');
sama(
  'IQ berupa angka',
  ringkasHasil('CFIT', { iq: 112, iqTeks: 'IQ 112', benar: 31, jumlahSoal: 50 }),
  [
    // Ambang & kategori HRD sejak 14 September 2026.
    { label: 'IQ', nilai: '112/90 (High Average / Di atas Rata-Rata)' },
    { label: 'Benar', nilai: '31 dari 50' },
  ],
);

// Batas ditulis apa adanya. Kalau ditampilkan sebagai 55, ia akan ikut
// terhitung begitu ada yang merata-ratakan IQ sekelompok kandidat.
sama(
  'IQ berupa batas ditulis apa adanya',
  ringkasHasil('CFIT', { iq: null, iqTeks: 'di bawah IQ 55', benar: 4, jumlahSoal: 50 }),
  [
    { label: 'IQ', nilai: 'di bawah IQ 55/90 (Mentally Defective (Sangat Rendah))' },
    { label: 'Benar', nilai: '4 dari 50' },
  ],
);

sama(
  'tabel tanpa baris: "—", bukan angka',
  ringkasHasil('CFIT', { iq: null, iqTeks: null, benar: 7, jumlahSoal: 50 }),
  [
    { label: 'IQ', nilai: '—' },
    { label: 'Benar', nilai: '7 dari 50' },
  ],
);

sama('summary kosong tidak mengarang apa pun', ringkasHasil('CFIT', {}), [
  { label: 'IQ', nilai: '—' },
]);

console.log('\nCFIT — kategori & ambang HRD (14 September 2026):');
{
  // Berkas datanya sendiri. Kalau salah satu ini gagal, yang keliru berkasnya —
  // bukan pemeriksaannya.
  sama('ambangnya 90', AMBANG_CFIT, 90);
  sama('delapan kategori', KATEGORI_CFIT.length, 8);
  sama('empat catatan penting', CATATAN_CFIT.length, 4);
  sama(
    'hanya kategori TERAKHIR yang tanpa batas bawah',
    KATEGORI_CFIT.map((k) => k.batasBawah === null),
    [false, false, false, false, false, false, false, true],
  );
  const batas = KATEGORI_CFIT.flatMap((k) => (k.batasBawah === null ? [] : [k.batasBawah]));
  sama(
    'batas bawah urut dari tertinggi, tanpa kembar',
    batas,
    [...new Set(batas)].sort((a, b) => b - a),
  );
  sama(
    'setiap kategori punya label, rentang, dan interpretasi',
    KATEGORI_CFIT.every((k) => k.label.trim() && k.rentang.trim() && k.interpretasi.trim()),
    true,
  );

  // Batas tiap kategori, dari kedua sisinya. 170 dikonfirmasi HRD masuk Genius —
  // naskahnya menulis ">170" dan "140–169", dan celah itu yang dikunci di sini.
  const label = (iq: number) => kategoriCfit(iq)?.label ?? null;
  sama('183 → Genius', label(183), 'Genius / Jenius');
  sama('170 → Genius (celah naskah HRD)', label(170), 'Genius / Jenius');
  sama('169 → Very Superior', label(169), 'Very Superior / Sangat Cerdas');
  sama('140 → Very Superior', label(140), 'Very Superior / Sangat Cerdas');
  sama('139 → Superior', label(139), 'Superior / Cerdas');
  sama('120 → Superior', label(120), 'Superior / Cerdas');
  sama('119 → High Average', label(119), 'High Average / Di atas Rata-Rata');
  sama('110 → High Average', label(110), 'High Average / Di atas Rata-Rata');
  sama('109 → Average', label(109), 'Average / Rata-Rata');
  sama('90 → Average (tepat di ambang)', label(90), 'Average / Rata-Rata');
  sama('89 → Low Average', label(89), 'Low Average / Di bawah Rata-Rata');
  sama('80 → Low Average', label(80), 'Low Average / Di bawah Rata-Rata');
  sama('79 → Borderline', label(79), 'Borderline (Ambang Batas)');
  sama('70 → Borderline', label(70), 'Borderline (Ambang Batas)');
  sama('69 → Mentally Defective', label(69), 'Mentally Defective (Sangat Rendah)');
  sama('55 → Mentally Defective', label(55), 'Mentally Defective (Sangat Rendah)');

  // Contoh yang disebut HRD sendiri.
  sama('contoh HRD: 80 ditulis 80/90', bacaKategoriCfit({ iq: 80, iqTeks: 'IQ 80' })?.skor, '80/90');

  // Batas ikut kategori ujungnya; bunyi yang tidak dikenal TIDAK ditebak.
  sama(
    'di atas IQ 183 → Genius',
    bacaKategoriCfit({ iq: null, iqTeks: 'di atas IQ 183' })?.kategori?.label,
    'Genius / Jenius',
  );
  sama(
    'batas berbunyi asing → skor tetap, kategori kosong',
    bacaKategoriCfit({ iq: null, iqTeks: 'entah apa' }),
    { skor: 'entah apa/90', kategori: null },
  );
  sama('tanpa angka & tanpa batas → tidak ada bacaan', bacaKategoriCfit({ iq: null, iqTeks: null }), null);
}

console.log('\nKraepelin — dua bentuk, tidak boleh tertukar:');

// Bercabang pada `summary.bentuk`, BUKAN pada TestType: kedua bentuk memakai
// TestType yang sama, dan bentuk kolom tidak punya skala 1-7 sama sekali.
sama(
  'bentuk KOTAK: dua skala 1-7',
  ringkasHasil('KRAEPELIN', {
    bentuk: 'KOTAK',
    skorKecepatan: 5,
    skorKetelitian: 3,
    benar: 85,
    salah: 8,
  }),
  [
    { label: 'Kecepatan', nilai: '5 dari 7' },
    { label: 'Ketelitian', nilai: '3 dari 7' },
    { label: 'Jawaban', nilai: '85 benar · 8 salah' },
  ],
);

// Norma bentuk kolom diturunkan dari pengerjaan tulis tangan, jadi tidak boleh
// dipakai untuk versi layar. Karena itu tidak ada skala apa pun di sini.
sama(
  'bentuk KOLOM: angka mentah saja, tanpa skala',
  ringkasHasil('KRAEPELIN', { totalBenar: 240, totalSalah: 12, rataRataPerKolom: 41.3 }),
  [
    { label: 'Jawaban', nilai: '240 benar · 12 salah' },
    { label: 'Rata-rata per kolom', nilai: '41.3' },
  ],
);

sama(
  'bentuk KOTAK tanpa skor: barisnya tidak muncul',
  ringkasHasil('KRAEPELIN', { bentuk: 'KOTAK', benar: 85, salah: 8 }),
  [{ label: 'Jawaban', nilai: '85 benar · 8 salah' }],
);

console.log('\nKraepelin kotak — interpretasi 49 kombinasi HRD (17 September 2026):');
{
  // Berkas datanya sendiri. Kalau salah satu ini gagal, yang keliru berkasnya.
  sama('49 kombinasi', KOMBINASI_KRAEPELIN.length, 49);
  const pasangan = new Set(KOMBINASI_KRAEPELIN.map((k) => `${k.ketelitian}-${k.kecepatan}`));
  const semua: string[] = [];
  for (let t = 1; t <= 7; t++) for (let c = 1; c <= 7; c++) semua.push(`${t}-${c}`);
  sama('setiap pasangan 1–7 × 1–7 ada tepat sekali', semua.every((p) => pasangan.has(p)) && pasangan.size === 49, true);
  sama(
    'setiap kombinasi punya judul & keempat bagian',
    KOMBINASI_KRAEPELIN.every(
      (k) => k.judul.trim() && k.profilUmum.trim() && k.polaKerja.trim() && k.implikasi.trim() && k.rekomendasi.trim(),
    ),
    true,
  );
  // Profil umum dokumen HRD menyebut skornya sendiri — pengunci bahwa baris
  // yang dipilih memang baris kombinasi itu, bukan tetangganya.
  sama(
    'profil umum menyebut kedua skornya sendiri',
    KOMBINASI_KRAEPELIN.every((k) =>
      k.profilUmum.includes(`skor Ketelitian ${k.ketelitian} `) && k.profilUmum.includes(`skor Kecepatan ${k.kecepatan} `),
    ),
    true,
  );
  sama('catatan penting ada', CATATAN_KRAEPELIN.trim().length > 0, true);

  sama('7 & 7', interpretasiKraepelin(7, 7)?.judul, 'Sangat Cepat, Sangat Teliti — Profil Unggul');
  sama('4 & 4', interpretasiKraepelin(4, 4)?.judul, 'Kecepatan Rata-rata, Ketelitian Rata-rata — Performa Standar');
  // Urutan argumen: KETELITIAN dulu. Tertukar → 3 & 7 terbaca 7 & 3.
  sama('ketelitian 3 & kecepatan 7', interpretasiKraepelin(3, 7)?.judul, 'Sangat Cepat, Kurang Teliti — Cepat namun Rawan Salah');
  sama('ketelitian 7 & kecepatan 3', interpretasiKraepelin(7, 3)?.judul, 'Agak Lambat, Sangat Teliti — Teliti namun Kurang Produktif');

  /*
   * Versi 17 September 2026. Tiga pengunci di bawah menjaga dua kejanggalan
   * versi 15 September supaya tidak kembali lewat naskah yang tertukar, dan
   * menjaga dua bagian dokumen yang sama tidak saling membantah.
   */
  sama('sembilan pola ringkasan', POLA_KRAEPELIN.length, 9);
  sama('empat hal yang perlu dihindari', HAL_DIHINDARI_KRAEPELIN.length, 4);

  // Bagian 3 dan bagian 4 dokumen harus sepakat: tiap kombinasi jatuh ke tepat
  // satu pola, dan judulnya berekor sebutan pola itu.
  // Pencocoknya SATU — `polaYangMemuat()` (kraepelin-pola.ts), sama dengan
  // kartu hasil dan pemeriksa versi tafsir (M3b, 24 Oktober 2026).
  sama(
    'judul setiap kombinasi sesuai pola ringkasannya',
    KOMBINASI_KRAEPELIN.every((k) => {
      const cocok = polaYangMemuat(k.ketelitian, k.kecepatan, POLA_KRAEPELIN);
      return cocok.length === 1 && k.judul.endsWith(`— ${POLA_KRAEPELIN[cocok[0]].sebutan}`);
    }),
    true,
  );
  sama('pola 7 & 7 terbaca', polaKraepelin(7, 7, POLA_KRAEPELIN) !== null, true);
  sama('skor kosong → tanpa pola', polaKraepelin(null, 7, POLA_KRAEPELIN), null);
  sama('teks rentang tak terbaca → tidak memuat apa pun', polaYangMemuat(4, 4, [{ kombinasi: 'Ketelitian ? + Kecepatan ?' }]), []);

  // Kejanggalan 1 versi lama: "lemah di/pada kedua sisi/aspek" di luar kelompok
  // yang memang lemah di keduanya (11 kombinasi, termasuk "Profil Unggul").
  sama(
    '"lemah di kedua sisi" hanya di Ketelitian 1–3 × Kecepatan 1–3',
    KOMBINASI_KRAEPELIN.filter(
      (k) => /lemah (di|pada) kedua (sisi|aspek)/i.test(k.rekomendasi) && !(k.ketelitian <= 3 && k.kecepatan <= 3),
    ).map((k) => `${k.ketelitian}x${k.kecepatan}`),
    [],
  );

  // Kejanggalan 2 versi lama: rentang tabel norma naskah yang berbeda dari norma
  // aplikasi. Yang benar ≥ 98, ≤ 59, ≥ 11 — sama dengan kraepelin-norma.csv.
  sama(
    'tidak ada rentang ≥ 99 / < 59 / lebih dari 11',
    KOMBINASI_KRAEPELIN.filter((k) => /≥ 99|< 59|lebih dari 11/.test(k.profilUmum)).length,
    0,
  );
  sama(
    'Kecepatan 7 disebut 98 soal benar atau lebih',
    KOMBINASI_KRAEPELIN.filter((k) => k.kecepatan === 7).every((k) => k.profilUmum.includes('98 soal benar atau lebih')),
    true,
  );
  sama('salah satu skor kosong → tanpa interpretasi', interpretasiKraepelin(5, null), null);
  sama('skor di luar 1–7 → tanpa interpretasi', interpretasiKraepelin(8, 4), null);
}

console.log('\nDISC, Belbin, PAPI:');
sama(
  'DISC: kode profil + kepribadian',
  ringkasHasil('DISC', { code: 'D-3', deskripsiKepribadian: 'Pendorong' }),
  [
    { label: 'Profil', nilai: 'D-3' },
    { label: 'Kepribadian', nilai: 'Pendorong' },
  ],
);
sama('DISC tanpa profil: kosong, bukan tanda hubung', ringkasHasil('DISC', { code: null }), []);

sama(
  'Belbin: tiga peran teratas',
  ringkasHasil('BELBIN', {
    topRoles: [{ name: 'Plant' }, { name: 'Shaper' }, { name: 'Completer' }, { name: 'Ke-4' }],
  }),
  [{ label: 'Peran teratas', nilai: 'Plant, Shaper, Completer' }],
);

sama(
  'PAPI: tertinggi & terendah',
  ringkasHasil('PAPI_KOSTICK', {
    tertinggi: [{ name: 'N — Kebutuhan menyelesaikan' }, { name: 'G — Peran pekerja keras' }],
    terendah: [{ name: 'X — Kebutuhan diperhatikan' }],
  }),
  [
    { label: 'Tertinggi', nilai: 'N — Kebutuhan menyelesaikan, G — Peran pekerja keras' },
    { label: 'Terendah', nilai: 'X — Kebutuhan diperhatikan' },
  ],
);

console.log('\nBentuk summary yang tidak terduga tidak menggagalkan layar:');
sama('summary null', ringkasHasil('CFIT', null), []);
sama('summary berupa teks', ringkasHasil('DISC', 'rusak'), []);
sama('summary berupa daftar', ringkasHasil('BELBIN', [1, 2, 3]), []);
sama('jenis test yang tidak dikenal', ringkasHasil('ENTAH_APA', { iq: 100 }), []);
sama('topRoles bukan daftar', ringkasHasil('BELBIN', { topRoles: 'Plant' }), []);
sama('topRoles berisi sampah', ringkasHasil('BELBIN', { topRoles: [1, null, {}] }), []);

console.log('\nHanya CFIT yang boleh dibandingkan antar kandidat:');
sama('CFIT boleh', bolehDibandingkan('CFIT'), true);
sama('DISC tidak', bolehDibandingkan('DISC'), false);
sama('Belbin tidak', bolehDibandingkan('BELBIN'), false);
sama('PAPI tidak', bolehDibandingkan('PAPI_KOSTICK'), false);
sama('Kraepelin tidak', bolehDibandingkan('KRAEPELIN'), false);

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
