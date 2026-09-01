/**
 * Memeriksa aturan masa buka lowongan & paket tes — TANPA database, tanpa .env.
 *
 *   npm run cek:lowongan
 *
 * Kenapa ini perlu padahal tidak ada test runner: aturan tanggal termasuk jenis
 * kesalahan yang paling sulit ketahuan. Kalau batas harinya meleset, tidak ada
 * yang error dan tidak ada layar yang berubah warna — hanya lamaran yang
 * tertolak pada hari yang keliru, dan orang yang mengirimnya tidak pernah tahu.
 *
 * Yang paling dijaga di sini adalah ZONA WAKTU. Aplikasi berjalan di Vercel yang
 * jamnya UTC; HRD dan kandidat hidup di UTC+7. Selisih tujuh jam itu persis
 * cukup untuk membuat lowongan berhenti menerima lamaran sejak pukul 07.00 pagi
 * di hari terakhirnya.
 */

import {
  JENJANG_JABATAN,
  menerimaLamaran,
  namaLowongan,
  periksaRentang,
  rapikanJabatan,
  sebutanPosisi,
  statusLowongan,
  susunPaket,
  tanggalWib,
  type StatusLowongan,
} from '../src/lib/lowongan';

let lolos = 0;
let gagal = 0;

function sama(judul: string, dapat: unknown, harusnya: unknown) {
  const cocok = JSON.stringify(dapat) === JSON.stringify(harusnya);
  if (cocok) {
    lolos += 1;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal += 1;
    console.log(
      `  ✗ ${judul}\n      harusnya ${JSON.stringify(harusnya)}, dapat ${JSON.stringify(dapat)}`,
    );
  }
}

function benar(judul: string, nilai: boolean) {
  sama(judul, nilai, true);
}

/** Tanggal murni, seperti yang dikembalikan kolom DATE Postgres (tengah malam UTC). */
function tgl(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/**
 * Saat tertentu di jam WIB.
 *
 * Dihitung dengan pengurangan, bukan dengan menyusun teks jam UTC — jam WIB di
 * bawah pukul 07.00 jatuh ke HARI SEBELUMNYA dalam UTC, dan menyusun teksnya
 * menghasilkan jam negatif. Justru jam-jam itulah yang paling perlu diuji.
 */
function wib(iso: string, jamWib: number): Date {
  return new Date(Date.parse(`${iso}T00:00:00.000Z`) + (jamWib - 7) * 60 * 60 * 1000);
}

function periksaStatus(
  judul: string,
  lowongan: { aktif: boolean; openAt: Date | null; closeAt: Date | null },
  sekarang: Date,
  harusnya: StatusLowongan,
) {
  sama(judul, statusLowongan(lowongan, sekarang), harusnya);
}

console.log('=== Rincian lowongan ===\n');

// ------------------------------------------------------------
console.log('Zona waktu — inilah yang paling mudah meleset:');

sama('tengah malam UTC pada 20 Agu tetap terbaca 20 Agu di WIB', tanggalWib(tgl('2026-08-20')), '2026-08-20');
sama('pukul 06.00 WIB tanggal 20 masih tanggal 20', tanggalWib(wib('2026-08-20', 6)), '2026-08-20');
sama('pukul 23.00 WIB tanggal 20 masih tanggal 20', tanggalWib(wib('2026-08-20', 23)), '2026-08-20');

// Inilah kesalahan yang dijaga: pukul 08.00 WIB tanggal 20 = pukul 01.00 UTC
// tanggal 20 — sama saja. Tapi pukul 05.00 WIB tanggal 20 = pukul 22.00 UTC
// tanggal 19. Membaca jam UTC apa adanya menggeser harinya mundur satu.
sama('pukul 05.00 WIB tanggal 20 BUKAN tanggal 19', tanggalWib(wib('2026-08-20', 5)), '2026-08-20');

// ------------------------------------------------------------
console.log('\nMasa buka:');

const rentang = { aktif: true, openAt: tgl('2026-08-10'), closeAt: tgl('2026-08-20') };

periksaStatus('sebelum tanggal buka', rentang, wib('2026-08-09', 23), 'BELUM_BUKA');
periksaStatus('tepat pada tanggal buka, pagi sekali', rentang, wib('2026-08-10', 1), 'BUKA');
periksaStatus('di tengah rentang', rentang, wib('2026-08-15', 12), 'BUKA');
periksaStatus('hari terakhir, pukul 06.00 WIB', rentang, wib('2026-08-20', 6), 'BUKA');
periksaStatus('hari terakhir, hampir tengah malam', rentang, wib('2026-08-20', 23), 'BUKA');
periksaStatus('sehari sesudah tutup', rentang, wib('2026-08-21', 1), 'LEWAT_TANGGAL');

periksaStatus(
  'tanpa tanggal sama sekali dianggap dibuka',
  { aktif: true, openAt: null, closeAt: null },
  wib('2026-08-19', 10),
  'BUKA',
);
periksaStatus(
  'hanya tanggal tutup, belum lewat',
  { aktif: true, openAt: null, closeAt: tgl('2026-08-25') },
  wib('2026-08-19', 10),
  'BUKA',
);
periksaStatus(
  'hanya tanggal buka, sudah lewat',
  { aktif: true, openAt: tgl('2026-08-01'), closeAt: null },
  wib('2026-08-19', 10),
  'BUKA',
);

// ------------------------------------------------------------
console.log('\nSaklar HRD menang atas tanggal:');

periksaStatus(
  'ditutup manual walau tanggalnya masih berlaku',
  { aktif: false, openAt: tgl('2026-08-10'), closeAt: tgl('2026-08-30') },
  wib('2026-08-19', 10),
  'DITUTUP',
);
periksaStatus(
  'ditutup manual dan tanggalnya juga sudah lewat',
  { aktif: false, openAt: null, closeAt: tgl('2026-08-01') },
  wib('2026-08-19', 10),
  'DITUTUP',
);

// ------------------------------------------------------------
console.log('\nHanya yang benar-benar dibuka menerima lamaran:');

sama('BUKA menerima', menerimaLamaran('BUKA'), true);
sama('BELUM_BUKA tidak menerima', menerimaLamaran('BELUM_BUKA'), false);
sama('LEWAT_TANGGAL tidak menerima', menerimaLamaran('LEWAT_TANGGAL'), false);
sama('DITUTUP tidak menerima', menerimaLamaran('DITUTUP'), false);

// ------------------------------------------------------------
console.log('\nRentang terbalik ditolak sebelum tersimpan:');

sama('tutup sebelum buka', periksaRentang(tgl('2026-08-20'), tgl('2026-08-10')) !== null, true);
sama('buka dan tutup pada hari yang sama boleh', periksaRentang(tgl('2026-08-20'), tgl('2026-08-20')), null);
sama('urutan benar', periksaRentang(tgl('2026-08-10'), tgl('2026-08-20')), null);
sama('salah satu kosong', periksaRentang(null, tgl('2026-08-20')), null);
sama('dua-duanya kosong', periksaRentang(null, null), null);

// ------------------------------------------------------------
console.log('\nEjaan jenjang jabatan:');

sama('"spv" jadi ejaan bakunya', rapikanJabatan('spv'), 'SPV');
sama('"  Staff  " dirapikan', rapikanJabatan('  Staff  '), 'Staff');
sama('"MANAJER" jadi ejaan bakunya', rapikanJabatan('MANAJER'), 'Manajer');
sama('ketikan di luar daftar diterima apa adanya', rapikanJabatan('Asisten Manajer'), 'Asisten Manajer');
sama('spasi ganda dirapatkan', rapikanJabatan('Kepala   Divisi'), 'Kepala Divisi');
sama('kosong jadi null', rapikanJabatan('   '), null);
sama('tidak diisi jadi null', rapikanJabatan(null), null);
sama('tiap usulan tetap terbaca sebagai dirinya sendiri', JENJANG_JABATAN.map((j) => rapikanJabatan(j)), [...JENJANG_JABATAN]);
// Dua yang ditambahkan 29 Agustus 2026. Diperiksa terpisah karena keduanya
// paling mudah diketik dengan huruf kecil semua — dan tanpa perapian ejaan,
// "internship" dan "Internship" jadi dua jenjang berbeda di daftar pilihan.
sama('"freelance" jadi ejaan bakunya', rapikanJabatan('freelance'), 'Freelance');
// Dua sebutan untuk satu jenjang. Keduanya PASTI diketik — tidak ada yang
// mengetik 'Internship / Magang' utuh — dan tanpa padanan, keduanya jadi
// jenjang baru di daftar pilihan form screening.
sama('"magang" jadi ejaan bakunya', rapikanJabatan('magang'), 'Internship / Magang');
sama('"INTERNSHIP" jadi ejaan bakunya', rapikanJabatan('INTERNSHIP'), 'Internship / Magang');

// ------------------------------------------------------------
console.log('\nPaket tes:');

sama('urutan layar dipertahankan', susunPaket(['DISC', 'PAPI', 'KRAEPELIN_KOTAK']), [
  { testCode: 'DISC', sequence: 1 },
  { testCode: 'PAPI', sequence: 2 },
  { testCode: 'KRAEPELIN_KOTAK', sequence: 3 },
]);
sama('kode ganda dibuang, yang pertama menang', susunPaket(['DISC', 'PAPI', 'DISC']), [
  { testCode: 'DISC', sequence: 1 },
  { testCode: 'PAPI', sequence: 2 },
]);
sama('nomor urut ditulis ulang rapat dari 1', susunPaket(['  BELBIN  ', '', 'DISC']), [
  { testCode: 'BELBIN', sequence: 1 },
  { testCode: 'DISC', sequence: 2 },
]);
sama('paket kosong boleh', susunPaket([]), []);

// ------------------------------------------------------------
// NAMA LOWONGAN — dihitung dari jenjang + posisi (31 Agustus 2026)
//
// Bukan cuma tulisan di kartu: nama inilah yang dicocokkan dengan ketikan posisi
// di subjek email lamaran. Nama yang berubah bentuk membuat email yang subjeknya
// masih menulis nama lama berhenti cocok — tanpa error, hanya lamaran yang
// tiba-tiba tidak terpetakan.
// ------------------------------------------------------------
console.log('\nNama lowongan:');

sama('jenjang + posisi digabung', namaLowongan('Staff', 'IT Support'), 'Staff IT Support');
// `JENJANG_JABATAN` memuat "Internship / Magang" — dua kata untuk satu hal.
// Menyalinnya apa adanya menghasilkan nama yang tidak akan ditulis siapa pun di
// iklan lowongan, lalu tidak pernah cocok dengan subjek email mana pun.
sama(
  'jenjang bergaris miring dipendekkan sampai sebelum garisnya',
  namaLowongan('Internship / Magang', 'Data Analyst'),
  'Internship Data Analyst',
);
sama('spasi berlebih dirapikan', namaLowongan('  Staff  ', '  IT   Support '), 'Staff IT Support');

// Nama separuh ("Staff" saja) lebih buruk daripada nama lama yang utuh: ia
// terbaca seperti nama sungguhan lalu ikut jadi kunci pencocokan email.
sama('tanpa posisi -> null', namaLowongan('Staff', null), null);
sama('tanpa jenjang -> null', namaLowongan(null, 'Data Analyst'), null);
sama('keduanya kosong -> null', namaLowongan('', ''), null);
sama('spasi saja -> null', namaLowongan('   ', 'Data Analyst'), null);

benar(
  'setiap jenjang bawaan menghasilkan nama',
  JENJANG_JABATAN.every((j) => namaLowongan(j, 'Data Analyst') !== null),
);
benar(
  'tidak ada nama bawaan yang menyisakan garis miring',
  JENJANG_JABATAN.every((j) => !(namaLowongan(j, 'X') ?? '').includes('/')),
);

// ------------------------------------------------------------
// SEBUTAN POSISI di kolom tabel
//
// Yang ditampilkan PEMETAAN HRD, bukan ketikan pelamarnya. Ketikan tetap punya
// tempat selama belum ada pemetaan — dan di sana ia ditandai, supaya kolomnya
// tidak kadang berisi keputusan orang dan kadang berisi tulisan pelamar tanpa
// cara membedakan keduanya.
// ------------------------------------------------------------
console.log('\nSebutan posisi:');

const LOW_LENGKAP = { name: 'Staff IT Support', jabatan: 'Staff', posisi: 'IT Support' };
const LOW_BELUM_DIRINCI = { name: 'Staff IT', jabatan: null, posisi: null };

sama('terpetakan -> jenjang + posisi', sebutanPosisi(LOW_LENGKAP, 'apa pun'), {
  teks: 'Staff IT Support',
  dipetakan: true,
});
// Lowongan lama boleh saja belum dirinci; namanya yang tersimpan tetap sebutan
// yang sah, dan menggantinya dengan "—" menghilangkan keterangan yang sudah ada.
sama('terpetakan tapi belum dirinci -> nama apa adanya', sebutanPosisi(LOW_BELUM_DIRINCI, null), {
  teks: 'Staff IT',
  dipetakan: true,
});
sama('belum dipetakan -> ketikan pelamarnya, ditandai', sebutanPosisi(null, 'Data Analyst'), {
  teks: 'Data Analyst',
  dipetakan: false,
});
sama('belum dipetakan & tanpa ketikan -> kosong', sebutanPosisi(null, null), {
  teks: null,
  dipetakan: false,
});
sama('ketikan berisi spasi saja dianggap kosong', sebutanPosisi(null, '   '), {
  teks: null,
  dipetakan: false,
});
// Pemetaan HRD MENANG atas ketikan pelamarnya — itu keputusan orang, sedangkan
// ketikannya cuma ejaan yang kebetulan ada di subjek email.
benar(
  'pemetaan menang atas ketikan yang berbeda',
  sebutanPosisi(LOW_LENGKAP, 'Staf IT').teks === 'Staff IT Support',
);

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
