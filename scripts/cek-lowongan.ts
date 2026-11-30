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

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { KETERANGAN_LINK_PERTAMA, labelVersiPaket, periksaUbahPaket, pesanKunciPaket, samaUrutan } from '../src/lib/kunci-paket';
import { join } from 'node:path';
import { periksaNamaDepartemen, slugDepartemen } from '../src/lib/departemen';
import { KUERI_LOWONGAN_DIBUKA, lowonganDitutup, opsiLowongan, pisahLowongan } from '../src/lib/lowongan-pilihan';
import {
  bentrokTautan,
  kunciEmail,
  pesanBentrok,
  rencanaGabungUser,
  rencanaTemplate,
  type UserGabung,
} from '../src/lib/gabung-lowongan';
import {
  bacaAnggaran,
  sebutanAnggaran,
  BATAS_ANGGARAN,
  JENJANG_JABATAN,
  menerimaLamaran,
  namaLowongan,
  periksaRentang,
  rapikanJabatan,
  sebutanPosisi,
  statusLowongan,
  tandaLowonganTutup,
  tolakTesMati,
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
console.log('\nLencana di baris kandidat (21 Oktober 2026):');

sama('ditutup HRD -> "lowongan ditutup", netral', tandaLowonganTutup('DITUTUP'), {
  teks: 'lowongan ditutup',
  nada: 'netral',
});
sama('lewat tanggal tutup -> amber, belum diputuskan siapa pun', tandaLowonganTutup('LEWAT_TANGGAL'), {
  teks: 'lewat tanggal tutup',
  nada: 'amber',
});
sama('dibuka -> tanpa lencana', tandaLowonganTutup('BUKA'), null);
sama('belum dibuka -> tanpa lencana', tandaLowonganTutup('BELUM_BUKA'), null);

// ------------------------------------------------------------
console.log('\nTes yang dimatikan di paket lowongan (H7b, P3):');

sama('semua aktif -> tidak ditolak', tolakTesMati('Staff Gudang', [
  { nama: 'Tes DISC', aktif: true },
  { nama: 'Tes CFIT', aktif: true },
]), null);
{
  const tolak = tolakTesMati('Staff Gudang', [
    { nama: 'Tes DISC', aktif: true },
    { nama: 'Tes CFIT', aktif: false },
    { nama: 'Tes PAPI Kostick', aktif: false },
  ]);
  benar('ada yang mati -> DITOLAK, bukan dibuang diam-diam', tolak !== null);
  benar('penolakan menyebut lowongannya', Boolean(tolak?.includes('Staff Gudang')));
  benar('penolakan menyebut SETIAP tes yang mati', Boolean(tolak?.includes('Tes CFIT') && tolak.includes('Tes PAPI Kostick')));
  benar('penolakan tidak menyebut tes yang aktif', !tolak?.includes('Tes DISC'));
}
sama('paket kosong bukan urusan aturan ini', tolakTesMati('Staff Gudang', []), null);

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

// ------------------------------------------------------------
console.log('\nAnggaran gaji (Tahap H2) — hanya HRD:');

sama('kosong keduanya boleh', bacaAnggaran('', ''), { ok: true, min: null, max: null });
sama('salah satu saja boleh', bacaAnggaran('', 'Rp5.000.000'), { ok: true, min: null, max: 5_000_000 });
sama('titik ribuan & awalan Rp terbaca', bacaAnggaran('Rp 3.000.000', '3500000'), {
  ok: true,
  min: 3_000_000,
  max: 3_500_000,
});
// Ditolak, BUKAN ditukar diam-diam — yang keliru mengisi tidak akan tahu angkanya berubah.
benar('min > maks ditolak', !bacaAnggaran('5000000', '3000000').ok);
benar('singkatan "3jt" tidak ditebak', !bacaAnggaran('3jt', '').ok);
// Kolomnya INTEGER Postgres: angka yang lolos pemeriksaan lalu ditolak database
// muncul sebagai "gagal menyimpan" tanpa keterangan.
benar('di atas batas kolom ditolak', !bacaAnggaran(String(BATAS_ANGGARAN + 1), '').ok);
benar('batas kolom muat di INTEGER Postgres', BATAS_ANGGARAN <= 2_147_483_647);
sama('sebutan rentang juta', sebutanAnggaran(3_000_000, 3_500_000), 'Rp3–3,5 jt');
sama('sebutan batas atas saja', sebutanAnggaran(null, 5_000_000), '≤ Rp5 jt');
sama('sebutan kosong', sebutanAnggaran(null, null), null);

// ------------------------------------------------------------
console.log('\nDepartemen:');

sama('slug menyamakan besar-kecil & spasi', slugDepartemen('  Data   &  Teknologi '), 'data & teknologi');
sama('nama baru boleh', periksaNamaDepartemen('Gudang', ['Keuangan']), []);
benar('kembar beda huruf besar ditolak', periksaNamaDepartemen('gudang', ['Gudang']).length > 0);
benar('kosong ditolak', periksaNamaDepartemen('   ', []).length > 0);

// ------------------------------------------------------------
// Anggaran gaji TIDAK BOLEH termuat di jalur kandidat, user, maupun surat.
//
// Penjaganya kueri yang sempit, bukan tampilan: angka yang ikut terserialisasi
// ke halaman tidak terlihat di layar tapi terbaca oleh siapa pun yang membuka
// sumbernya. Pemindaian ini menjaga dua hal di berkas-berkas itu — tidak ada
// yang menyebut kolom anggaran, dan tidak ada yang memuat lowongan utuh
// (`position: true` tanpa select membawa SEMUA kolomnya, termasuk anggaran).
console.log('\nAnggaran tidak termuat di jalur kandidat / user / surat:');
{
  const AKAR = join(__dirname, '..');
  const berkas: string[] = [];
  const telusuri = (dir: string) => {
    for (const nama of readdirSync(dir)) {
      const p = join(dir, nama);
      if (statSync(p).isDirectory()) telusuri(p);
      else if (/\.(ts|tsx)$/.test(nama)) berkas.push(p);
    }
  };
  for (const dir of ['src/app/t', 'src/app/s', 'src/app/u', 'src/app/api/candidate', 'src/app/api/screening', 'src/app/api/u']) {
    telusuri(join(AKAR, dir));
  }
  for (const f of [
    'src/lib/mailer.ts',
    'src/lib/hasil-link.ts',
    'src/lib/screening-link.ts',
    'src/lib/kiriman.ts',
    'src/lib/pengiriman.ts',
    'src/lib/prescreening-wa.ts',
    'src/lib/candidate-session.ts',
    'src/lib/tes-teknis-kandidat.ts',
    'src/lib/undangan-interview.ts',
    // Lembar Kandidat (Oktober 2026): dibaca halaman /u tanpa login.
    'src/lib/lembar-kandidat.ts',
  ]) {
    berkas.push(join(AKAR, f));
  }

  const melanggar = berkas.filter((p) => {
    const isi = readFileSync(p, 'utf8');
    return /anggaran(Min|Max)|anggaran_(min|max)/.test(isi) || /position:\s*true/.test(isi);
  });
  sama(`${berkas.length} berkas diperiksa, yang menyebut anggaran / memuat lowongan utuh`, melanggar.map((p) => p.slice(AKAR.length + 1)), []);
}

console.log('\nGabungkan lowongan — user peminta, tautan hasil, template (temuan audit 1 / N3)');
{
  const u = (id: string, email: string, b: Partial<UserGabung> = {}): UserGabung => ({
    id,
    nama: `User ${id}`,
    email,
    isActive: true,
    ikutInterview: false,
    terimaPrescreening: false,
    terimaPsikotes: false,
    terimaUjian: false,
    ...b,
  });
  const asal = [
    u('a1', 'Budi@Infarm.co.id ', { ikutInterview: true, terimaPsikotes: true, isActive: false }),
    u('a2', 'sari@infarm.co.id', { terimaUjian: true }),
  ];
  const tujuan = [u('t1', 'budi@infarm.co.id', { terimaPrescreening: true, isActive: true })];
  const r = rencanaGabungUser(asal, tujuan);
  sama('alamat beda huruf/spasi = orang yang sama → digabung; yang lain dipindah', r.map((l) => l.jenis), ['GABUNG', 'PINDAH']);
  const g = r[0];
  sama(
    'bendera digabung OR — yang paling luas, tidak mencabut izin mana pun',
    g.jenis === 'GABUNG' ? g.bendera : null,
    { isActive: true, ikutInterview: true, terimaPrescreening: true, terimaPsikotes: true, terimaUjian: false },
  );
  sama('baris tujuan yang dipakai (nama & jabatan tujuan dipertahankan)', g.jenis === 'GABUNG' ? g.tujuan.id : null, 't1');
  sama('tanpa user di tujuan → semua dipindah', rencanaGabungUser(asal, []).map((l) => l.jenis), ['PINDAH', 'PINDAH']);

  sama(
    'tautan hasil ke sesi BERBEDA tidak bentrok',
    bentrokTautan(r, [
      { positionUserId: 'a1', testSessionId: 's1', kandidat: 'Ani' },
      { positionUserId: 't1', testSessionId: 's2', kandidat: 'Beni' },
    ]),
    [],
  );
  const bentrok = bentrokTautan(r, [
    { positionUserId: 'a1', testSessionId: 's1', kandidat: 'Ani' },
    { positionUserId: 't1', testSessionId: 's1', kandidat: 'Ani' },
  ]);
  sama('user yang sama punya tautan kandidat yang sama di KEDUA lowongan → bentrok, disebut namanya', bentrok.length, 1);
  benar('pesan bentrok menyebut kandidat & alamatnya', /Ani/.test(pesanBentrok(bentrok)) && /budi@infarm/.test(pesanBentrok(bentrok)));
  sama(
    'user yang dipindah (bukan digabung) tidak pernah bentrok',
    bentrokTautan(r, [
      { positionUserId: 'a2', testSessionId: 's1', kandidat: 'Ani' },
      { positionUserId: 't1', testSessionId: 's1', kandidat: 'Ani' },
    ]),
    [],
  );

  const tpl = rencanaTemplate(
    [
      { id: 'x1', jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP' },
      { id: 'x2', jenis: 'PRESCREENING', saluran: 'EMAIL' },
    ],
    [{ id: 'y1', jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP' }],
  );
  sama('template: tujuan sudah punya → asal dibuang; belum punya → dipindah', tpl.map((l) => l.jenis), ['BUANG', 'PINDAH']);
  sama('kunciEmail', kunciEmail('  A@B.C '), 'a@b.c');
}

// ------------------------------------------------------------
// Lowongan DITUTUP tidak ditawarkan sebagai pilihan (M1, 23 Oktober 2026).
// ------------------------------------------------------------
console.log('\nLowongan ditutup disembunyikan dari daftar pilihan (M1)');
{
  const kini = wib('2026-10-23', 10);
  const l = (id: string, aktif: boolean, closeAt: Date | null = null) => ({
    id,
    status: statusLowongan({ aktif, openAt: null, closeAt }, kini),
  });
  const daftar = [l('buka', true), l('tutup', false), l('lewat', true, tgl('2026-10-01'))];

  sama('ditutup = saklar dimatikan', daftar.map((x) => lowonganDitutup(x)), [false, true, false]);
  sama('opsi: yang ditutup dibuang, "lewat tanggal" TETAP ditawarkan', opsiLowongan(daftar).map((x) => x.id), ['buka', 'lewat']);
  sama('opsi: yang ditutup tapi sedang terpasang tetap muncul', opsiLowongan(daftar, ['tutup']).map((x) => x.id), ['buka', 'tutup', 'lewat']);
  sama('opsi: null/kosong di "tetap" tidak membuka apa pun', opsiLowongan(daftar, [null, undefined, '']).map((x) => x.id), ['buka', 'lewat']);
  sama('pisah: dibuka / ditutup', ((p) => [p.dibuka.map((x) => x.id), p.ditutup.map((x) => x.id)])(pisahLowongan(daftar)), [['buka', 'lewat'], ['tutup']]);
  // KUERI_LOWONGAN_DIBUKA = { isActive: true } hanya setara selama DITUTUP
  // ditentukan saklar saja, berapa pun tanggalnya.
  sama(
    'KUERI_LOWONGAN_DIBUKA setara statusLowongan() !== DITUTUP untuk semua tanggal',
    [true, false].every((aktif) =>
      [null, tgl('2020-01-01'), tgl('2099-01-01')].every((d) =>
        (statusLowongan({ aktif, openAt: d, closeAt: d }, kini) !== 'DITUTUP') ===
        (aktif === KUERI_LOWONGAN_DIBUKA.isActive),
      ),
    ),
    true,
  );

  // Setiap tempat yang menawarkan PILIHAN lowongan wajib memakai penyaring
  // bersama — bukan saringan sendiri yang suatu hari menyimpang.
  const AKAR = join(__dirname, '..');
  const pemilih: [string, RegExp][] = [
    ['src/app/hrd/lowongan/LowonganManager.tsx', /pisahLowongan\(/],
    // Gabungkan pindah ke Rincian lowongan (M1b, K-L).
    ['src/app/hrd/pengaturan-lowongan/[id]/page.tsx', /daftarLain=\{opsiLowongan\(/],
    ['src/app/hrd/lamaran/BagianKepala.tsx', /opsiLowongan\(lowonganTerurut, \[posisiDipilih\]\)/],
    ['src/app/hrd/lamaran/JendelaTindakan.tsx', /lowongan=\{opsiLowongan\(\s*lowonganTerurut,/],
    ['src/app/hrd/lamaran/SuntingLamaran.tsx', /opsiLowongan\(lowongan, \[lamaran\.positionId\]\)/],
    ['src/app/hrd/lamaran/TambahManual.tsx', /opsiLowongan\(lowongan\)/],
    ['src/app/hrd/template-pesan/page.tsx', /opsiLowongan\(berstatus/],
    ['src/app/hrd/screening/pustaka-dokumen.ts', /if \(lowonganDitutup\(\{ status \}\)\) continue;/],
    ['src/lib/screening-link.ts', /where: KUERI_LOWONGAN_DIBUKA/],
    ['src/app/hrd/pengaturan-lowongan/page.tsx', /count\(\{ where: KUERI_LOWONGAN_DIBUKA \}\)/],
  ];
  const tidakMemakai = pemilih.filter(([f, pola]) => !pola.test(readFileSync(join(AKAR, f), 'utf8'))).map(([f, p]) => `${f} ${p}`);
  sama(`${pemilih.length} pemilih memakai penyaring bersama`, tidakMemakai, []);

  // Pemilih lama yang menyusun sendiri: "(ditutup)" dari isActive di daftar
  // yang tidak disaring. Kalau baris ini gagal, ada pemilih yang kembali
  // menawarkan lowongan ditutup.
  const pemilihMentah = ['src/app/hrd/lamaran/TambahManual.tsx', 'src/app/hrd/lamaran/SuntingLamaran.tsx'].filter((f) =>
    /\[\.\.\.lowongan\]\.sort/.test(readFileSync(join(AKAR, f), 'utf8')),
  );
  sama('tidak ada pemilih yang mengurutkan daftar lowongan mentah', pemilihMentah, []);
}

// --- Kunci paket psikotes & tes teknis (9i keputusan C, 31 Oktober 2026) ---
{
  const AKAR = join(__dirname, '..');
  const ALASAN = 'lowongan salah dipetakan tes';
  sama('kunci: belum ada penerima → boleh diubah', periksaUbahPaket({ jumlahPenerima: 0, berubah: true, darurat: null }), null);
  sama('kunci: tidak berubah → boleh (simpanan biasa)', periksaUbahPaket({ jumlahPenerima: 4, berubah: false, darurat: null }), null);
  benar('kunci: berubah tanpa darurat → ditolak, menyebut jumlah', (periksaUbahPaket({ jumlahPenerima: 4, berubah: true, darurat: null }) ?? '').startsWith(pesanKunciPaket(4)));
  sama('kunci: kalimat kunci', pesanKunciPaket(4), 'Dikunci karena 4 kandidat sudah menerima link.');
  benar('kunci: darurat oleh HRD biasa → ditolak', periksaUbahPaket({ jumlahPenerima: 4, berubah: true, darurat: { admin: false, alasan: ALASAN } }) !== null);
  benar('kunci: darurat admin tanpa alasan → ditolak', periksaUbahPaket({ jumlahPenerima: 4, berubah: true, darurat: { admin: true, alasan: ' ' } }) !== null);
  sama('kunci: darurat admin beralasan → boleh', periksaUbahPaket({ jumlahPenerima: 4, berubah: true, darurat: { admin: true, alasan: ALASAN } }), null);
  benar('kunci: urutan dihitung', !samaUrutan(['PAPI', 'DISC'], ['DISC', 'PAPI']) && samaUrutan(['PAPI'], ['PAPI']));
  const rL = readFileSync(join(AKAR, 'src/app/api/hrd/lowongan/[id]/route.ts'), 'utf8');
  benar('route lowongan: PAKET & SCREENING memeriksa kunci dengan peran dari guard', rL.includes('periksaUbahPaket({') && rL.includes("admin: user.role === 'ADMIN'"));
  benar('route lowongan: kunci diperiksa SEBELUM klaim', rL.indexOf('periksaUbahPaket({') > 0 && rL.indexOf('periksaUbahPaket({') < rL.indexOf('await klaimLowongan('));
  benar('route lowongan: jalan darurat dicatat BUKA_KUNCI_PAKET', rL.includes("jenis: 'BUKA_KUNCI_PAKET'"));
  const rR = readFileSync(join(AKAR, 'src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx'), 'utf8');
  benar('Rincian lowongan: paket terkunci di layar', rR.includes('<fieldset disabled={terkunci}') && rR.includes('Buka kunci (darurat)'));
  // 6a: ringkasan paket di jendela kirim link PERTAMA lowongan.
  sama('kunci: keterangan link pertama', KETERANGAN_LINK_PERTAMA, 'Setelah link pertama terkirim, isian ini dikunci.');
  const rK = readFileSync(join(AKAR, 'src/app/api/hrd/kiriman/route.ts'), 'utf8');
  benar('kiriman SIAPKAN: linkPertama hanya kalau belum ada penerima & bukan link baru', rK.includes('jumlahPenerima = await jumlahPenerimaLink(pid);') && rK.includes('if (!ulang && jumlahPenerima === 0) {'));
  const rJ = readFileSync(join(AKAR, 'src/app/hrd/_ui/JendelaKirim.tsx'), 'utf8');
  benar('jendela kirim menampilkan keterangan link pertama', rJ.includes('{KETERANGAN_LINK_PERTAMA}') && rJ.includes('l.linkPertama &&'));
  // C4: label versi paket dari isi beku.
  sama('label paket: tes + tes teknis', labelVersiPaket({ tes: ['Tes PAPI Kostick', 'Tes DISC', 'Tes CFIT'], ujian: [{ judul: 'Excel dasar', versi: 2 }] }), 'PAPI Kostick · DISC · CFIT + Tes teknis ‘Excel dasar’ v2');
  sama('label paket: tes saja', labelVersiPaket({ tes: ['Tes DISC'], ujian: [] }), 'DISC');
  sama('label paket: tes teknis saja', labelVersiPaket({ tes: [], ujian: [{ judul: 'Excel', versi: 1 }] }), 'Tes teknis ‘Excel’ v1');
  sama('label paket: kosong', labelVersiPaket({ tes: [], ujian: [] }), null);
  const rH = readFileSync(join(AKAR, 'src/app/api/hrd/sessions/[sessionId]/hasil/route.ts'), 'utf8');
  benar('Tinjau hasil: label dari attempt & form beku tautan', rH.includes('labelPaket: labelVersiPaket({') && rH.includes('forms: { orderBy'));
  const kd = readFileSync(join(AKAR, 'src/lib/kunci-paket-db.ts'), 'utf8');
  benar('kunci paket: sesi gabung tanpa psikotes (tes teknis saja) ikut dihitung', kd.includes("{ alur: 'GABUNG' }"));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
