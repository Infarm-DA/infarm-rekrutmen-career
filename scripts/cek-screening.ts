/**
 * Memeriksa aturan penyusunan form screening — TANPA database, tanpa .env.
 *
 *   npm run cek:screening
 *
 * Kenapa ini perlu padahal tidak ada test runner: form yang cacat tersimpan
 * tanpa keluhan apa pun. Yang menemukan cacatnya adalah kandidat, saat membuka
 * tautan dan menemukan pertanyaan pilihan tanpa satu pun pilihan — dan pada saat
 * itu orang yang sedang dinilai sudah kehilangan kepercayaan pada prosesnya.
 */

import { bacaTata, isiBarisRingkas, isiTemplat, kodeGanda, kodeHilang, POLA_KODE, rentangKolom, teksMunculKarena, type Tata } from '../src/lib/tata-isian';
import { KODE_ALASAN_TIDAK_LOLOS, LABEL_ALASAN_TIDAK_LOLOS } from '../src/lib/alasan-tidak-lolos';
import { AWALAN_GAGAL_KIRIM_ULANG, AWALAN_KIRIM_ULANG, teksKejadianLink } from '../src/lib/riwayat-sesi';
import { pembacaRingkas } from '../src/lib/ringkas-jawaban';
import { keutuhanJawaban, sidikJawaban } from '../src/lib/sidik-jawaban';
import { bacaPilihanJawaban, ringkasJawaban, tautanAman } from '../src/lib/screening-tampil';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { bacaSyarat, bersihkanTersembunyi, cocokSyarat, syaratPerId, tampilDatar } from '../src/lib/syarat-tampil';
import { isiDariFormulirTes } from '../src/lib/isi-dari-tes';
import { isiFormulirDataDiri, JUDUL_FORMULIR, PERNYATAAN } from './_formulir-data-diri-isi';
import { judulSalinan, periksaUbahDokumen, pesanKunciDokumen } from '../src/lib/kunci-paket';
import {
  ISIAN_BAKU,
  LABEL_BENTUK,
  periksaNamaJenisForm,
  SEMUA_BENTUK,
  BENTUK_UJIAN,
  bentukTersedia,
  slugJenisForm,
  bacaTautan,
  butuhPilihan,
  periksaFormTerbit,
  periksaNaskahTerbit,
  rapikanDraf,
  nilaiPilihanGanda,
  teksPertanyaanWa,
  rapikanNaskah,
  tulisRupiahFormulir,
  titikRibuan,
  peringatanRupiahKecil,
  BATAS_RUPIAH_KECIL,
  type FormDraf,
  type NaskahDraf,
  type PertanyaanDraf,
  BATAS_TEKS_SINGKAT,
  periksaIsianKandidat,
  rapikanIsianKandidat,
  type IsianKandidat,
  type PertanyaanTerbit,
  type PilihanLowongan,
  LABEL_KEADAAN_SCREENING,
  keadaanScreening,
  menungguKandidat,
  type TautanUntukKeadaan,
  bacaRupiah,
  tulisRupiah,
  bacaRentangRupiah,
  nomorPertanyaan,
  bulanTahunSah,
  tulisBulanTahun,
  BENTUK_UTAMA,
  sebutanBentuk,
  isianBakuUntuk,
  kelompokBerulang,
  langkahForm,
  MAKS_BARIS_BAWAAN,
} from '../src/lib/screening';
import {
  periksaBukaTautan,
  sebutanTautan,
  tautanKedaluwarsa,
  type TautanUntukBuka,
} from '../src/lib/tautan-buka';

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

function tanya(over: Partial<PertanyaanDraf> = {}): PertanyaanDraf {
  return {
    label: 'Berapa gaji yang Anda harapkan?',
    bentuk: 'ANGKA',
    hint: null,
    pilihan: [],
    kunci: [],
    wajib: true,
    ...over,
  };
}

/**
 * Naskah perjanjian — sejak 22 Agustus 2026 terpisah dari formnya.
 *
 * Pemisahannya diuji tersendiri di bawah, karena keduanya sekarang bisa
 * diterbitkan sendiri-sendiri: naskah tanpa form itu sah, dan form tanpa
 * pertanyaan tidak.
 */
function naskah(over: Partial<NaskahDraf> = {}): NaskahDraf {
  return {
    judul: 'Perjanjian Awal Kerja — Staff',
    naskah: 'Dengan mengisi form ini Anda menyatakan bersedia mengikuti proses seleksi.',
    labelSetuju: 'Saya setuju dan bersedia lanjut',
    labelTolak: 'Saya tidak bersedia',
    pesanSelesai: null,
    ...over,
  };
}

function form(over: Partial<FormDraf> = {}): FormDraf {
  return {
    judul: 'Kesediaan & ekspektasi',
    jenisId: 'jft_lanjutan',
    peran: 'FORM',
    pertanyaan: [tanya()],
    ...over,
  };
}

/** Ujian tulis: tanpa jenis, dan bentuk jawabannya dibatasi. */
function ujian(over: Partial<FormDraf> = {}): FormDraf {
  return form({
    judul: 'Ujian tulis — Data Analyst',
    jenisId: null,
    peran: 'UJIAN',
    pertanyaan: [tanya({ label: 'Ceritakan satu masalah data yang pernah Anda selesaikan.', bentuk: 'TEKS_PANJANG' })],
    ...over,
  });
}

/** Jumlah masalah, dan nomor pertanyaan tempat masalahnya ditemukan. */
function ringkas(f: FormDraf) {
  return periksaFormTerbit(f).map((m) => m.pertanyaan);
}

/** Sama, untuk naskah — masalah naskah tidak pernah menunjuk pertanyaan. */
function ringkasNaskah(n: NaskahDraf) {
  return periksaNaskahTerbit(n).map((m) => m.pertanyaan);
}

console.log('=== Form screening ===\n');

// ------------------------------------------------------------
console.log('Isian baku tidak boleh hilang:');

sama('ada empat isian baku', ISIAN_BAKU.length, 4);
sama(
  'keempatnya sesuai yang ditetapkan HRD',
  ISIAN_BAKU.map((i) => i.kunci),
  ['nama', 'jabatan', 'posisi', 'email'],
);

// ------------------------------------------------------------
console.log('\nForm yang benar lolos tanpa keluhan:');

sama('form lengkap', ringkas(form()), []);
sama('naskah lengkap', ringkasNaskah(naskah()), []);
sama('pesan selesai boleh kosong', ringkasNaskah(naskah({ pesanSelesai: '   ' })), []);

// ------------------------------------------------------------
console.log('\nYang menyangkut naskah perjanjian:');

sama('judul kosong ditolak', ringkasNaskah(naskah({ judul: '  ' })), [null]);
sama('naskah kosong ditolak', ringkasNaskah(naskah({ naskah: '\n\n  ' })), [null]);
sama('tombol setuju tanpa tulisan ditolak', ringkasNaskah(naskah({ labelSetuju: '' })), [null]);
sama('tombol menolak tanpa tulisan ditolak', ringkasNaskah(naskah({ labelTolak: '' })), [null]);

// Semua masalah dikumpulkan sekaligus, bukan berhenti di yang pertama.
sama(
  'empat kesalahan sekaligus dilaporkan sekaligus',
  ringkasNaskah(naskah({ judul: '', naskah: '', labelSetuju: '', labelTolak: '' })).length,
  4,
);

sama(
  'naskah kelewat panjang ditolak',
  ringkasNaskah(naskah({ naskah: 'a'.repeat(20001) })),
  [null],
);

// ------------------------------------------------------------
console.log('\nYang menyangkut form itu sendiri:');

sama('judul form kosong ditolak', ringkas(form({ judul: '  ' })), [null]);

// Berbeda dari keadaan SEBELUM 22 Agustus 2026, ketika form tanpa pertanyaan
// masih berarti sesuatu — isinya naskah perjanjian. Sejak naskah pindah ke
// pustakanya sendiri, form tanpa pertanyaan tidak menanyakan apa pun, dan yang
// memilihnya di halaman Lowongan akan mengira sudah menambahkan pertanyaan.
sama('form tanpa pertanyaan DITOLAK', ringkas(form({ pertanyaan: [] })), [null]);

// Jenis form jadi DATA sejak 24 Agustus 2026 — daftarnya di database, bukan
// enum, jadi yang bisa diuji tanpa database hanya aturan namanya.
sama('form tanpa jenis DITOLAK', ringkas(form({ jenisId: '' })), [null]);
sama('jenis berisi spasi saja DITOLAK', ringkas(form({ jenisId: '   ' })), [null]);

console.log('\nNama jenis form');
sama('nama kosong ditolak', periksaNamaJenisForm('', []).length, 1);
sama('nama wajar diterima', periksaNamaJenisForm('Kesesuaian & gaji', []), []);
sama(
  'nama kembar ditolak',
  periksaNamaJenisForm('Pertanyaan lanjutan', ['Pertanyaan lanjutan']).length,
  1,
);
// Beda besar-kecil huruf BUKAN beda jenis: dua baris yang cuma beda kapital
// tidak bisa dibedakan siapa pun di daftar pilihan.
sama(
  'beda besar-kecil huruf tetap kembar',
  periksaNamaJenisForm('  pertanyaan   LANJUTAN ', ['Pertanyaan lanjutan']).length,
  1,
);
sama('nama lain diterima walau mirip', periksaNamaJenisForm('Uji kompetensi', ['Kompetensi']), []);
sama('nama kelewat panjang ditolak', periksaNamaJenisForm('x'.repeat(61), []).length, 1);

sama('slug menyamakan spasi berlebih', slugJenisForm('  Uji   Kompetensi '), 'uji kompetensi');
sama('slug menurunkan huruf', slugJenisForm('SCREENING Awal'), 'screening awal');

// Batasnya dinaikkan 40 -> 250 pada 27 Agustus 2026. Form kandidat Infarm yang
// sebenarnya berisi sekitar 130 pertanyaan dalam sebelas bagian, dan batas lama
// menolaknya diterbitkan. Yang tersisa cuma jaring pengaman terhadap salah
// tempel — bukan aturan psikometri.
sama(
  'seratus tiga puluh pertanyaan DITERIMA',
  ringkas(
    form({
      pertanyaan: Array.from({ length: 130 }, (_, i) => tanya({ label: `Pertanyaan ${i + 1}` })),
    }),
  ),
  [],
);
sama(
  'pertanyaan kelewat banyak ditolak',
  ringkas(
    form({
      pertanyaan: Array.from({ length: 251 }, (_, i) => tanya({ label: `Pertanyaan ${i + 1}` })),
    }),
  ),
  [null],
);

// ------------------------------------------------------------
console.log('\nYang menyangkut pertanyaannya:');

sama('pertanyaan tanpa tulisan ditolak', ringkas(form({ pertanyaan: [tanya({ label: ' ' })] })), [1]);

sama(
  'pertanyaan pilihan tanpa pilihan ditolak',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: [] })] })),
  [1],
);
sama(
  'pertanyaan pilihan dengan satu pilihan ditolak',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['Ya'] })] })),
  [1],
);
sama(
  'dua pilihan sudah cukup',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_BANYAK', pilihan: ['Pagi', 'Malam'] })] })),
  [],
);
sama(
  'pilihan yang tertulis dua kali ditolak',
  ringkas(
    form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['Ya', 'ya', 'Tidak'] })] }),
  ),
  [1],
);
sama(
  'pilihan yang tertinggal pada bentuk yang tidak memakainya disebut',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'YA_TIDAK', pilihan: ['Ya', 'Tidak'] })] })),
  [1],
);

sama(
  'dua pertanyaan berbunyi sama ditolak, dan yang ditunjuk yang KEDUA',
  ringkas(
    form({
      pertanyaan: [tanya({ label: 'Kapan bisa mulai?' }), tanya({ label: 'kapan  bisa MULAI?' })],
    }),
  ),
  [2],
);

sama(
  'nomor pertanyaan yang dilaporkan mulai dari 1, bukan 0',
  ringkas(
    form({
      pertanyaan: [tanya(), tanya({ label: 'Kapan bisa mulai?' }), tanya({ label: '' })],
    }),
  ),
  [3],
);

// ------------------------------------------------------------
console.log('\nBentuk jawaban:');

// Tiga belas sejak rupiah, rentang rupiah, email, telepon, dan judul bagian
// ditambahkan (27 Agustus 2026) untuk form kandidat Infarm yang sebenarnya.
//
// Angkanya diuji supaya bentuk baru tidak masuk tanpa ada yang menambahkan
// penanganannya di layar kandidat — bentuk yang lolos ke database tapi tidak
// dikenal layar muncul sebagai kotak isian polos yang jawabannya tidak pernah
// diperiksa, tanpa satu error pun. Kalau baris ini gagal, yang benar bukan
// menaikkan angkanya melainkan memeriksa tiga tempat lebih dulu:
// `FormScreeningKandidat.tsx`, `periksaIsianKandidat()`, dan `TinjauJawaban.tsx`.
//
// Empat belas sejak Bulan & tahun (M1, 23 Okt 2026) — ketiga tempat itu sudah
// menanganinya: IsianBulanTahun, case 'BULAN_TAHUN', dan tampilkanNilai().
// 15 sejak PERSETUJUAN (26 Nov 2026) — penampilnya diperiksa di FormDataDiri.tsx,
// FormScreeningKandidat.tsx (pratinjau), periksaIsianKandidat(), IsiJawabanScreening.tsx.
sama('ada lima belas bentuk', SEMUA_BENTUK.length, 15);
sama(
  'semua bentuk punya nama untuk dibaca orang',
  SEMUA_BENTUK.every((b) => (LABEL_BENTUK[b] ?? '') !== ''),
  true,
);
sama(
  'hanya dua bentuk yang butuh daftar pilihan',
  SEMUA_BENTUK.filter(butuhPilihan),
  ['PILIHAN_SATU', 'PILIHAN_BANYAK'],
);

// ------------------------------------------------------------
console.log('\nMerapikan draf:');

const rapiNaskah = rapikanNaskah(
  naskah({
    judul: '  Perjanjian Awal Kerja — Staff  ',
    naskah: 'Baris satu\r\nBaris dua\n\n\n',
    pesanSelesai: '  Terima kasih.  ',
  }),
);

sama('spasi di ujung judul naskah dibuang', rapiNaskah.judul, 'Perjanjian Awal Kerja — Staff');
sama('akhir baris Windows disamakan', rapiNaskah.naskah, 'Baris satu\nBaris dua');
sama('pesan selesai dirapikan', rapiNaskah.pesanSelesai, 'Terima kasih.');

const rapi = rapikanDraf(
  form({
    judul: '  Kesediaan & ekspektasi  ',
    pertanyaan: [
      tanya({ label: '  Berapa gaji?  ', hint: '  dalam rupiah  ' }),
      tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['  Pagi  ', '', '   ', 'Malam'] }),
      // Bentuk yang tidak memakai pilihan: daftarnya dibuang, bukan disimpan.
      tanya({ bentuk: 'TEKS_SINGKAT', pilihan: ['sisa lama'] }),
    ],
  }),
);

sama('spasi di ujung judul form dibuang', rapi.judul, 'Kesediaan & ekspektasi');
sama('jenis form ikut apa adanya', rapi.jenisId, 'jft_lanjutan');
sama('spasi di ujung pertanyaan dibuang', rapi.pertanyaan[0].label, 'Berapa gaji?');
sama('keterangan kosong jadi null', rapikanDraf(form()).pertanyaan[0].hint, null);
sama('pilihan kosong dibuang', rapi.pertanyaan[1].pilihan, ['Pagi', 'Malam']);
sama('pilihan pada bentuk yang tidak memakainya dibuang', rapi.pertanyaan[2].pilihan, []);

// Pertanyaan yang labelnya masih kosong TIDAK dibuang — HRD mungkin sedang
// menyusunnya, dan menghapus baris yang sedang diketik orang adalah cara
// tercepat membuat orang berhenti memakai satu halaman.
sama(
  'pertanyaan yang belum ditulis tetap disimpan sebagai draf',
  rapikanDraf(form({ pertanyaan: [tanya({ label: '' })] })).pertanyaan.length,
  1,
);

// Merapikan tidak boleh mengubah kesimpulan pemeriksaan.
sama(
  'draf yang sudah dirapikan tetap dinilai sama',
  ringkas(rapikanDraf(form())),
  ringkas(form()),
);


// ============================================================
// JAWABAN KANDIDAT
// ============================================================
//
// Bagian ini menguji pemeriksaan yang berjalan saat kandidat menekan kirim.
// Kesalahan di sini tidak muncul sebagai error: jawaban yang bentuknya tidak
// dikenal tersimpan diam-diam, lalu tampil sebagai kotak kosong saat HRD
// membacanya berminggu-minggu kemudian — tanpa cara memulihkannya, karena
// orangnya sudah menutup halaman.

console.log('\n=== Jawaban kandidat ===\n');

const PILIHAN_KOSONG: PilihanLowongan = { jabatan: [], posisi: [] };
const PILIHAN_ADA: PilihanLowongan = {
  jabatan: ['Staff', 'Koordinator'],
  posisi: ['Data Analyst', 'IT Support'],
};

function per(over: Partial<PertanyaanTerbit> = {}): PertanyaanTerbit {
  return {
    id: 'q1',
    label: 'Berapa gaji yang Anda harapkan?',
    bentuk: 'ANGKA',
    pilihan: [],
    wajib: true,
    ...over,
  };
}

function isi(over: Partial<IsianKandidat> = {}): IsianKandidat {
  return {
    nama: 'Budi Santoso',
    email: 'budi@email.com',
    jabatan: '',
    posisi: '',
    jawaban: [{ questionId: 'q1', nilai: '8500000' }],
    ...over,
  };
}

/** Kunci + nomor tiap masalah, supaya yang diuji tempatnya, bukan kalimatnya. */
function titik(
  pertanyaan: PertanyaanTerbit[],
  isian: IsianKandidat,
  pilihan: PilihanLowongan = PILIHAN_KOSONG,
) {
  return periksaIsianKandidat(pertanyaan, isian, pilihan).map((m) => m.kunci ?? m.nomor);
}

console.log('Isian baku:');
sama('isian yang lengkap lolos', titik([per()], isi()), []);
sama('nama kosong ditolak', titik([per()], isi({ nama: '  ' })), ['nama']);
sama('email kosong ditolak', titik([per()], isi({ email: '' })), ['email']);
sama('email tanpa @ ditolak', titik([per()], isi({ email: 'budi.email.com' })), ['email']);
sama('email tanpa titik di domain ditolak', titik([per()], isi({ email: 'budi@email' })), [
  'email',
]);
sama('email dengan spasi ditolak', titik([per()], isi({ email: 'bu di@email.com' })), ['email']);
sama('email biasa diterima', titik([per()], isi({ email: 'budi.santoso+kerja@sub.email.co.id' })), []);

// Jenjang & posisi hanya diwajibkan kalau daftarnya memang ada isinya. Kalau
// HRD belum memecah daftar lowongan, mewajibkannya berarti menutup form untuk
// semua orang — dan yang bisa membukanya kembali cuma HRD.
console.log('\nJenjang jabatan & posisi mengikuti daftar lowongan:');
sama('daftar kosong: tidak diwajibkan', titik([per()], isi(), PILIHAN_KOSONG), []);
sama(
  'daftar ada: belum dipilih ditolak',
  titik([per()], isi(), PILIHAN_ADA),
  ['jabatan', 'posisi'],
);
sama(
  'daftar ada: pilihan yang sah lolos',
  titik([per()], isi({ jabatan: 'Staff', posisi: 'Data Analyst' }), PILIHAN_ADA),
  [],
);
sama(
  'pilihan di luar daftar ditolak',
  titik([per()], isi({ jabatan: 'Direksi', posisi: 'Data Analyst' }), PILIHAN_ADA),
  ['jabatan'],
);

console.log('\nWajib atau tidak:');
sama('pertanyaan wajib yang kosong ditolak', titik([per()], isi({ jawaban: [] })), [1]);
sama(
  'pertanyaan tidak wajib boleh kosong',
  titik([per({ wajib: false })], isi({ jawaban: [] })),
  [],
);
sama(
  'jawaban berisi spasi dianggap kosong',
  titik([per({ bentuk: 'TEKS_SINGKAT' })], isi({ jawaban: [{ questionId: 'q1', nilai: '   ' }] })),
  [1],
);

console.log('\nAngka:');
for (const [teks, harusnya] of [
  ['8500000', []],
  ['8.500.000', []],
  ['8 500 000', []],
  ['7,5', []],
  ['-3', []],
  ['delapan juta', [1]],
  ['8jt', [1]],
  ['', [1]],
] as const) {
  sama(
    `"${teks}" -> ${harusnya.length === 0 ? 'diterima' : 'ditolak'}`,
    titik([per()], isi({ jawaban: [{ questionId: 'q1', nilai: teks }] })),
    harusnya,
  );
}

console.log('\nTanggal:');
for (const [teks, harusnya] of [
  ['2026-09-01', []],
  ['2026-02-29', [1]], // 2026 bukan tahun kabisat
  ['2024-02-29', []], // 2024 kabisat
  ['2026-13-01', [1]],
  ['2026-11-31', [1]], // November hanya 30 hari
  ['01-09-2026', [1]],
  ['besok', [1]],
] as const) {
  sama(
    `"${teks}" -> ${harusnya.length === 0 ? 'diterima' : 'ditolak'}`,
    titik(
      [per({ bentuk: 'TANGGAL' })],
      isi({ jawaban: [{ questionId: 'q1', nilai: teks }] }),
    ),
    harusnya,
  );
}

console.log('\nTautan portofolio:');
for (const [teks, harusnya] of [
  ['https://github.com/budi', []],
  ['http://portofolio.co.id/karya', []],
  // Tanpa awalan diterima dan dilengkapi jadi https:// — menolaknya berarti
  // memindahkan pekerjaan mengetik "https://" ke orang yang sedang dinilai.
  ['github.com/budi', []],
  ['drive.google.com/file/d/abc/view?usp=sharing', []],
  // Dua tautan dalam satu kotak: yang mana yang dimaksud tidak bisa ditebak.
  ['github.com/budi dan behance.net/budi', [1]],
  ['lihat portofolio saya', [1]],
  // Tanpa titik pada nama host, "portofolio" apa adanya jadi https://portofolio
  // — tautan yang tidak mengarah ke mana pun.
  ['portofolio', [1]],
  // Ditampilkan sebagai tautan yang bisa diklik di layar HRD yang sudah login,
  // jadi selain http/https ditolak — bukan kehati-hatian yang berlebihan.
  ['javascript:alert(1)', [1]],
  ['data:text/html,<script>', [1]],
] as const) {
  sama(
    `"${teks}" -> ${harusnya.length === 0 ? 'diterima' : 'ditolak'}`,
    titik([per({ bentuk: 'TAUTAN' })], isi({ jawaban: [{ questionId: 'q1', nilai: teks }] })),
    harusnya,
  );
}

sama(
  'awalan dilengkapi saat dibaca',
  bacaTautan('github.com/budi'),
  'https://github.com/budi',
);
sama('yang tidak terbaca mengembalikan null', bacaTautan('portofolio saya'), null);

console.log('\nYa / Tidak:');
sama(
  'YA diterima',
  titik([per({ bentuk: 'YA_TIDAK' })], isi({ jawaban: [{ questionId: 'q1', nilai: 'YA' }] })),
  [],
);
sama(
  'ya huruf kecil ditolak — layar mengirim YA/TIDAK, bukan ketikan bebas',
  titik([per({ bentuk: 'YA_TIDAK' })], isi({ jawaban: [{ questionId: 'q1', nilai: 'ya' }] })),
  [1],
);

console.log('\nPilihan:');
const satu = per({ bentuk: 'PILIHAN_SATU', pilihan: ['Pagi', 'Malam'] });
const banyak = per({ bentuk: 'PILIHAN_BANYAK', pilihan: ['Pagi', 'Siang', 'Malam'] });

sama(
  'pilih satu: pilihan yang ada lolos',
  titik([satu], isi({ jawaban: [{ questionId: 'q1', nilai: 'Pagi' }] })),
  [],
);
sama(
  'pilih satu: pilihan karangan ditolak',
  titik([satu], isi({ jawaban: [{ questionId: 'q1', nilai: 'Subuh' }] })),
  [1],
);
sama(
  'pilih satu: daftar ditolak',
  titik([satu], isi({ jawaban: [{ questionId: 'q1', nilai: ['Pagi', 'Malam'] }] })),
  [1],
);
sama(
  'pilih beberapa: dua pilihan lolos',
  titik([banyak], isi({ jawaban: [{ questionId: 'q1', nilai: ['Pagi', 'Malam'] }] })),
  [],
);
sama(
  'pilih beberapa: teks tunggal ditolak',
  titik([banyak], isi({ jawaban: [{ questionId: 'q1', nilai: 'Pagi' }] })),
  [1],
);
sama(
  'pilih beberapa: pilihan yang sama dua kali ditolak',
  titik([banyak], isi({ jawaban: [{ questionId: 'q1', nilai: ['Pagi', 'Pagi'] }] })),
  [1],
);
sama(
  'pilih beberapa: satu pilihan karangan ikut menolak',
  titik([banyak], isi({ jawaban: [{ questionId: 'q1', nilai: ['Pagi', 'Subuh'] }] })),
  [1],
);
sama(
  'pilih beberapa yang tidak wajib boleh kosong',
  titik(
    [per({ bentuk: 'PILIHAN_BANYAK', pilihan: ['Pagi'], wajib: false })],
    isi({ jawaban: [{ questionId: 'q1', nilai: [] }] }),
  ),
  [],
);

console.log('\nKiriman yang tidak masuk akal:');
sama(
  'jawaban untuk pertanyaan yang tidak ada di form ditolak',
  titik([per()], isi({ jawaban: [{ questionId: 'qX', nilai: '1' }] })),
  [null, 1],
);
sama(
  'satu pertanyaan terkirim dua kali ditolak',
  titik(
    [per()],
    isi({
      jawaban: [
        { questionId: 'q1', nilai: '1' },
        { questionId: 'q1', nilai: '2' },
      ],
    }),
  ),
  [1],
);
sama(
  'teks yang melewati batas panjang ditolak',
  titik(
    [per({ bentuk: 'TEKS_SINGKAT' })],
    isi({ jawaban: [{ questionId: 'q1', nilai: 'x'.repeat(BATAS_TEKS_SINGKAT + 1) }] }),
  ),
  [1],
);
sama(
  'nomor masalah menunjuk pertanyaan yang benar',
  titik(
    [per({ id: 'a' }), per({ id: 'b' }), per({ id: 'c' })],
    isi({ jawaban: [{ questionId: 'a', nilai: '1' }, { questionId: 'c', nilai: '3' }] }),
  ),
  [2],
);

console.log('\nMerapikan isian:');
const rapiIsian = rapikanIsianKandidat({
  nama: '  Budi Santoso ',
  email: ' BUDI@email.com ',
  jabatan: ' Staff ',
  posisi: 'Data Analyst',
  jawaban: [
    { questionId: 'q1', nilai: '  8500000 ' },
    { questionId: 'q2', nilai: '   ' },
    { questionId: 'q3', nilai: [' Pagi ', '', 'Malam'] },
    { questionId: 'q4', nilai: [] },
    { questionId: 'q5', nilai: null },
  ],
});

sama('spasi di ujung nama dibuang', rapiIsian.nama, 'Budi Santoso');
sama('spasi di ujung email dibuang', rapiIsian.email, 'BUDI@email.com');
sama('jawaban kosong tidak disimpan', rapiIsian.jawaban.length, 2);
sama('pilihan dirapikan dan yang kosong dibuang', rapiIsian.jawaban[1].nilai, ['Pagi', 'Malam']);

// Huruf besar-kecil email sengaja TIDAK diturunkan di sini: yang menurunkan
// adalah tempat penyimpanan, dan mengubahnya lebih awal membuat alamat yang
// ditulis kandidat tidak lagi bisa ditampilkan apa adanya kepada HRD.
sama('email tidak dipaksa huruf kecil', rapiIsian.email.includes('BUDI'), true);

// Merapikan tidak boleh mengubah kesimpulan pemeriksaan.
sama(
  'isian yang sudah dirapikan tetap dinilai sama',
  titik([per()], rapikanIsianKandidat(isi())),
  titik([per()], isi()),
);


// ============================================================
// KEADAAN TAUTAN, DIBACA HRD
// ============================================================
//
// Yang diuji di sini urutan pembacaannya. Salah urutan tidak memunculkan error;
// yang terjadi, tautan yang sudah dijawab minggu lalu tampil sebagai
// "kedaluwarsa" dan HRD menerbitkan tautan baru untuk orang yang sebenarnya
// sudah menjawab.

console.log('\n=== Keadaan tautan screening ===\n');

const KEMARIN = new Date('2026-08-19T10:00:00Z');
const SEKARANG = new Date('2026-08-20T10:00:00Z');
const BESOK = new Date('2026-08-21T10:00:00Z');

function keadaan(over: Partial<TautanUntukKeadaan> | null) {
  if (over === null) return keadaanScreening(null, SEKARANG);
  return keadaanScreening(
    { status: 'MENUNGGU', expiresAt: BESOK, firstAccessAt: null, ...over },
    SEKARANG,
  );
}

sama('belum pernah diterbitkan', keadaan(null), 'BELUM_DIKIRIM');
sama('sudah diterbitkan, belum dibuka', keadaan({}), 'TERKIRIM_BELUM_DIBUKA');
sama('sudah dibuka, belum dijawab', keadaan({ firstAccessAt: KEMARIN }), 'DIBUKA_BELUM_DIJAWAB');
sama('sudah disetujui', keadaan({ status: 'SETUJU' }), 'SETUJU');
sama('menyatakan tidak bersedia', keadaan({ status: 'TIDAK_BERSEDIA' }), 'TIDAK_BERSEDIA');
sama('masa berlaku lewat', keadaan({ expiresAt: KEMARIN }), 'KEDALUWARSA');

// Jawaban yang sudah masuk tidak hilang hanya karena masa berlakunya lewat.
sama(
  'sudah dijawab MENANG atas kedaluwarsa',
  keadaan({ status: 'SETUJU', expiresAt: KEMARIN }),
  'SETUJU',
);
sama(
  'tidak bersedia juga menang atas kedaluwarsa',
  keadaan({ status: 'TIDAK_BERSEDIA', expiresAt: KEMARIN }),
  'TIDAK_BERSEDIA',
);

// Batasnya inklusif ke arah mati: tautan yang expiresAt-nya tepat sekarang sudah
// tidak bisa dipakai, sama seperti bukaTautan() memperlakukannya.
sama('batas tepat pada detik ini sudah mati', keadaan({ expiresAt: SEKARANG }), 'KEDALUWARSA');

sama(
  'kedaluwarsa tetap kedaluwarsa walau sudah pernah dibuka',
  keadaan({ expiresAt: KEMARIN, firstAccessAt: KEMARIN }),
  'KEDALUWARSA',
);

console.log('\nYang masih menunggu kandidat:');
sama('terkirim belum dibuka: menunggu', menungguKandidat('TERKIRIM_BELUM_DIBUKA'), true);
sama('dibuka belum dijawab: menunggu', menungguKandidat('DIBUKA_BELUM_DIJAWAB'), true);
sama('belum dikirim: BUKAN menunggu kandidat', menungguKandidat('BELUM_DIKIRIM'), false);
sama('sudah setuju: bukan menunggu', menungguKandidat('SETUJU'), false);
sama('kedaluwarsa: bukan menunggu', menungguKandidat('KEDALUWARSA'), false);

// Setiap keadaan harus punya tulisan yang bisa dibaca orang. Keadaan tanpa label
// tampil sebagai kotak kosong di layar HRD, dan tidak ada error yang muncul.
console.log('\nSetiap keadaan punya labelnya:');
for (const k of [
  'BELUM_DIKIRIM',
  'TERKIRIM_BELUM_DIBUKA',
  'DIBUKA_BELUM_DIJAWAB',
  'SETUJU',
  'TIDAK_BERSEDIA',
  'KEDALUWARSA',
] as const) {
  sama(k, (LABEL_KEADAAN_SCREENING[k] ?? '').length > 0, true);
}


// ============================================================
// BENTUK JAWABAN TAMBAHAN (27 Agustus 2026)
// ============================================================
//
// Rupiah, rentang rupiah, email, telepon, dan judul bagian. Ditambahkan untuk
// form kandidat Infarm yang sebenarnya — 130 pertanyaan dalam sebelas bagian,
// dengan ekspektasi gaji berupa rentang dan gaji terakhir berupa rupiah.

console.log('\nMembaca rupiah:');
sama('angka polos', bacaRupiah('15000000'), 15_000_000);
sama('bertitik', bacaRupiah('15.000.000'), 15_000_000);
sama('berspasi', bacaRupiah('15 000 000'), 15_000_000);
sama('berawalan Rp', bacaRupiah('Rp 15.000.000'), 15_000_000);
sama('berawalan Rp.', bacaRupiah('Rp. 15000000'), 15_000_000);
sama('nol diterima', bacaRupiah('0'), 0);
// "15jt" tidak ditebak: yang bisa ditebak jadi 15.000.000 juga bisa jadi 15,
// dan tebakan yang meleset di kolom gaji tidak memunculkan apa pun.
sama('bersingkatan ditolak', bacaRupiah('15jt'), null);
sama('berkoma ditolak', bacaRupiah('15000000,50'), null);
sama('negatif ditolak', bacaRupiah('-15000'), null);
sama('kosong ditolak', bacaRupiah('   '), null);
sama('kelewat besar ditolak', bacaRupiah('9999999999999'), null);

console.log('\nMenulis rupiah:');
sama('lima belas juta', tulisRupiah(15_000_000), 'Rp 15.000.000');
sama('nol', tulisRupiah(0), 'Rp 0');

console.log('\nMembaca rentang rupiah:');
sama('rentang biasa', bacaRentangRupiah('8000000-12000000'), { dari: 8_000_000, sampai: 12_000_000 });
sama('dua angka sama', bacaRentangRupiah('9000000-9000000'), { dari: 9_000_000, sampai: 9_000_000 });
// Tidak ditukar diam-diam: kandidat yang keliru mengisi tidak akan pernah tahu
// bahwa jawabannya berubah.
sama('terbalik ditolak, bukan ditukar', bacaRentangRupiah('12000000-8000000'), null);
sama('satu sisi kosong ditolak', bacaRentangRupiah('8000000-'), null);
sama('tanpa pemisah ditolak', bacaRentangRupiah('8000000'), null);
sama('tiga bagian ditolak', bacaRentangRupiah('1-2-3'), null);

console.log('\nJawaban bentuk baru:');
const rupiah = per({ bentuk: 'RUPIAH' });
sama('rupiah sah', titik([rupiah], isi({ jawaban: [{ questionId: 'q1', nilai: '15.000.000' }] })), []);
sama('rupiah bercampur huruf ditolak', titik([rupiah], isi({ jawaban: [{ questionId: 'q1', nilai: '15jt' }] })), [1]);

const rentang = per({ bentuk: 'RENTANG_RUPIAH' });
sama('rentang sah', titik([rentang], isi({ jawaban: [{ questionId: 'q1', nilai: '8000000-12000000' }] })), []);
sama('rentang terbalik ditolak', titik([rentang], isi({ jawaban: [{ questionId: 'q1', nilai: '12000000-8000000' }] })), [1]);

const surel = per({ bentuk: 'EMAIL' });
sama('email sah', titik([surel], isi({ jawaban: [{ questionId: 'q1', nilai: 'a@b.co.id' }] })), []);
sama('email tanpa @ ditolak', titik([surel], isi({ jawaban: [{ questionId: 'q1', nilai: 'a.b.co.id' }] })), [1]);

// Aturannya SAMA dengan tombol WhatsApp, bukan aturan kedua. Kalau menyimpang,
// kandidat menemukan nomor yang diterima di satu layar ditolak di layar lain.
const hp = per({ bentuk: 'TELEPON' });
sama('nomor 08 sah', titik([hp], isi({ jawaban: [{ questionId: 'q1', nilai: '081234567890' }] })), []);
sama('nomor +62 sah', titik([hp], isi({ jawaban: [{ questionId: 'q1', nilai: '+62 812-3456-7890' }] })), []);
sama('nomor berhuruf ditolak', titik([hp], isi({ jawaban: [{ questionId: 'q1', nilai: '081234567890 (WA)' }] })), [1]);
sama('telepon rumah ditolak', titik([hp], isi({ jawaban: [{ questionId: 'q1', nilai: '0215551234' }] })), [1]);

console.log('\nJudul bagian BUKAN pertanyaan:');
const judulA = per({ id: 'j1', label: 'A. Data Pribadi', bentuk: 'JUDUL_BAGIAN', wajib: true });
const tanyaB = per({ id: 'q2', label: 'Nama lengkap', bentuk: 'TEKS_SINGKAT', wajib: true });

// Judul bertanda wajib TIDAK boleh menggagalkan pengiriman. Kalau ikut
// diperiksa, satu judul yang tertinggal bertanda wajib membuat SELURUH form
// tidak bisa dikirim siapa pun — dan yang menemukannya kandidat.
sama(
  'judul wajib tidak menuntut jawaban',
  titik([judulA, tanyaB], isi({ jawaban: [{ questionId: 'q2', nilai: 'Budi' }] })),
  [],
);
sama(
  'jawaban untuk judul ditolak',
  titik([judulA, tanyaB], isi({ jawaban: [{ questionId: 'j1', nilai: 'x' }, { questionId: 'q2', nilai: 'Budi' }] })),
  [null],
);

// Penomoran: judul dilewati, jadi pertanyaan sesudahnya tetap nomor 1.
sama('judul dilewati saat menomori', nomorPertanyaan([judulA, tanyaB]), [null, 1]);
sama(
  'nomor masalah menghitung pertanyaan saja',
  titik([judulA, tanyaB], isi({ jawaban: [] })),
  [1],
);
sama(
  'dua bagian: nomor berlanjut menyeluruh',
  nomorPertanyaan([judulA, tanyaB, judulA, tanyaB, tanyaB]),
  [null, 1, null, 2, 3],
);

console.log('\nJudul bagian saat form diterbitkan:');
const judulDraf: PertanyaanDraf = {
  label: 'A. Data Pribadi',
  bentuk: 'JUDUL_BAGIAN',
  hint: null,
  pilihan: [],
  kunci: [],
  wajib: false,
};
sama(
  'form berisi judul + pertanyaan lolos',
  ringkas(form({ pertanyaan: [judulDraf, tanya()] })),
  [],
);
sama(
  'judul tanpa tulisan ditolak',
  ringkas(form({ pertanyaan: [{ ...judulDraf, label: '  ' }, tanya()] })),
  [null],
);

// Pertanyaan kembar DI BAGIAN YANG SAMA tetap ditolak — jawabannya berjajar
// tanpa cara membedakannya. Tapi bunyi yang sama di DUA bagian berbeda memang
// wajar: "Nama perusahaan" pada Riwayat Pekerjaan A, B, dan C bukan salah
// salin, itu memang tiga pekerjaan.
sama(
  'kembar di satu bagian ditolak',
  ringkas(form({ pertanyaan: [judulDraf, tanya(), tanya()] })),
  [2],
);
sama(
  'bunyi sama di dua bagian diterima',
  ringkas(
    form({
      pertanyaan: [
        { ...judulDraf, label: 'H. Riwayat Pekerjaan A' },
        tanya({ label: 'Nama perusahaan' }),
        { ...judulDraf, label: 'H. Riwayat Pekerjaan B' },
        tanya({ label: 'Nama perusahaan' }),
      ],
    }),
  ),
  [],
);

// Judul bagian tidak pernah wajib, dan itu dipaksa saat disimpan — bukan
// sekadar disembunyikan tombolnya di layar.
sama(
  'wajib pada judul dipaksa jadi false',
  rapikanDraf(form({ pertanyaan: [{ ...judulDraf, wajib: true }] })).pertanyaan[0].wajib,
  false,
);

// ============================================================
// UJIAN TULIS (27 Agustus 2026)
//
// Ujian memakai tabel, pemeriksa, dan jalur pembekuan yang SAMA dengan form
// screening. Yang diuji di sini cuma dua hal yang benar-benar berbeda: jenis
// tidak diwajibkan, dan bentuk jawabannya dibatasi.
// ============================================================

console.log('');
console.log('Ujian tulis:');

sama('ujian yang benar lolos tanpa keluhan', ringkas(ujian()), []);

// Ini yang membuat ujian pertama bisa dibuat sama sekali: daftar jenis di
// aplikasi ini sengaja berangkat kosong, dan mewajibkan jenis berarti menuntut
// HRD mengarang satu nama jenis lebih dulu.
sama('ujian TANPA jenis tetap lolos', ringkas(ujian({ jenisId: null })), []);
sama('ujian dengan jenis kosong tetap lolos', ringkas(ujian({ jenisId: '' })), []);

// Sebaliknya untuk form biasa — aturan lamanya tidak berubah.
sama('form biasa tanpa jenis TETAP ditolak', ringkas(form({ jenisId: null })), [null]);

sama('ujian tanpa soal DITOLAK', ringkas(ujian({ pertanyaan: [] })), [null]);

// Bentuk yang kandidatnya tinggal mencentang tidak boleh ada di lembar ujian —
// lihat catatan pada `BENTUK_UJIAN`. Diperiksa di sini, bukan cuma dengan
// memperpendek daftar pilihan di layar: yang masuk lewat panggilan langsung ke
// API tampil sebagai soal biasa, dan yang menemukannya kandidat yang diuji.
for (const b of SEMUA_BENTUK) {
  const boleh = BENTUK_UJIAN.includes(b);
  sama(
    `bentuk ${b} di ujian ${boleh ? 'diterima' : 'DITOLAK'}`,
    ringkas(
      ujian({ pertanyaan: [tanya({ bentuk: b, label: 'Soal contoh', pilihan: butuhPilihan(b) ? ['A', 'B'] : [] })] }),
    ).length === 0,
    boleh,
  );
}

// Judul bagian ikut boleh: ujian panjang pun perlu pemisah, dan judul bukan soal.
sama('JUDUL_BAGIAN termasuk bentuk ujian', BENTUK_UJIAN.includes('JUDUL_BAGIAN'), true);

// Seluruh bentuk ujian harus ada di daftar bentuk yang dikenal layar. Kalau
// tidak, soalnya tampil sebagai kotak isian polos yang jawabannya tidak pernah
// diperiksa — tanpa satu error pun.
sama(
  'seluruh BENTUK_UJIAN ada di SEMUA_BENTUK',
  BENTUK_UJIAN.every((b) => SEMUA_BENTUK.includes(b)),
  true,
);

sama('bentukTersedia(UJIAN) sama dengan BENTUK_UJIAN', bentukTersedia('UJIAN'), BENTUK_UJIAN);
sama('bentukTersedia(FORM) sama dengan SEMUA_BENTUK', bentukTersedia('FORM'), SEMUA_BENTUK);
// Prescreening adalah tes awal — pilihan ganda justru bentuk utamanya.
sama(
  'bentukTersedia(PRESCREENING) = SEMUA_BENTUK tanpa PERSETUJUAN',
  bentukTersedia('PRESCREENING'),
  SEMUA_BENTUK.filter((b) => b !== 'PERSETUJUAN'),
);

// Jenis pada ujian selalu dibuang saat disimpan — jenis yang menempel pada
// ujian akan tampil sebagai lencana di tab yang sama sekali tidak menampilkan
// ujian, dan tidak ada error yang muncul saat itu terjadi.
sama('rapikanDraf membuang jenis pada ujian', rapikanDraf(ujian({ jenisId: 'jft_x' })).jenisId, null);
sama('rapikanDraf mempertahankan jenis pada form', rapikanDraf(form()).jenisId, 'jft_lanjutan');
sama('rapikanDraf mempertahankan peran ujian', rapikanDraf(ujian()).peran, 'UJIAN');

// ============================================================
// PRESCREENING & KUNCI PILIHAN GANDA (20 Oktober 2026)
// ============================================================
console.log('\nPrescreening & kunci pilihan ganda:');

/** Prescreening: tanpa jenis, soal pilihan boleh berkunci. */
function prescreening(over: Partial<FormDraf> = {}): FormDraf {
  return form({
    judul: 'Prescreening — Data Analyst',
    jenisId: null,
    peran: 'PRESCREENING',
    pertanyaan: [
      tanya({ label: 'Rumus rata-rata di Excel?', bentuk: 'PILIHAN_SATU', pilihan: ['SUM', 'AVERAGE', 'COUNT'], kunci: ['AVERAGE'] }),
    ],
    ...over,
  });
}

sama('prescreening berkunci sah diterbitkan', ringkas(prescreening()), []);
sama('prescreening tidak menuntut jenis', ringkas(prescreening({ jenisId: null })), []);
sama(
  'kunci di luar daftar pilihan ditolak',
  ringkas(prescreening({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['A', 'B'], kunci: ['C'] })] })),
  [1],
);
sama(
  'pilihan satu dengan dua kunci ditolak',
  ringkas(prescreening({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['A', 'B'], kunci: ['A', 'B'] })] })),
  [1],
);
sama(
  'pilihan banyak boleh beberapa kunci',
  ringkas(prescreening({ pertanyaan: [tanya({ bentuk: 'PILIHAN_BANYAK', pilihan: ['A', 'B', 'C'], kunci: ['A', 'C'] })] })),
  [],
);
sama(
  'Ya/Tidak berkunci YA sah',
  ringkas(prescreening({ pertanyaan: [tanya({ bentuk: 'YA_TIDAK', kunci: ['YA'] })] })),
  [],
);
sama(
  'kunci pada teks singkat ditolak',
  ringkas(prescreening({ pertanyaan: [tanya({ bentuk: 'TEKS_SINGKAT', kunci: ['jawab'] })] })),
  [1],
);
// Form data diri tidak punya jawaban "benar" — kunci di sana ditolak, bukan
// diabaikan, supaya yang memasangnya lewat API tahu kuncinya tidak dipakai.
sama(
  'kunci di form data diri ditolak',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['A', 'B'], kunci: ['A'] })] })),
  [1],
);
sama(
  'rapikanDraf membuang kunci di luar prescreening',
  rapikanDraf(form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['A', 'B'], kunci: ['A'] })] })).pertanyaan[0].kunci,
  [],
);
sama(
  'rapikanDraf membuang kunci pada bentuk tak berkunci',
  rapikanDraf(prescreening({ pertanyaan: [tanya({ bentuk: 'TEKS_SINGKAT', kunci: ['x'] })] })).pertanyaan[0].kunci,
  [],
);
sama('rapikanDraf membuang jenis pada prescreening', rapikanDraf(prescreening({ jenisId: 'jft_x' })).jenisId, null);

{
  const soal = [
    { id: 'q1', bentuk: 'PILIHAN_SATU' as const, kunci: ['B'] },
    { id: 'q2', bentuk: 'PILIHAN_BANYAK' as const, kunci: ['A', 'C'] },
    { id: 'q3', bentuk: 'YA_TIDAK' as const, kunci: ['YA'] },
    { id: 'q4', bentuk: 'TEKS_SINGKAT' as const, kunci: [] },
    { id: 'q5', bentuk: 'PILIHAN_SATU' as const, kunci: [] },
  ];
  const n = nilaiPilihanGanda(soal, [
    { questionId: 'q1', nilai: 'B' },
    { questionId: 'q2', nilai: ['C', 'A'] },
    { questionId: 'q3', nilai: 'TIDAK' },
    { questionId: 'q4', nilai: 'bebas' },
  ]);
  sama('benar X dari Y: hanya soal berkunci yang dihitung', [n.benar, n.dari], [2, 3]);
  sama('urutan pilihan banyak tidak penting', n.perSoal.get('q2'), true);
  sama('soal tanpa kunci tidak punya tanda benar/salah', n.perSoal.has('q5'), false);
  const separuh = nilaiPilihanGanda(soal, [{ questionId: 'q2', nilai: ['A'] }]);
  // Setengah benar tidak ada — aturan yang sama dengan soal berkunci ganda CFIT.
  sama('pilihan banyak yang separuh = salah', separuh.perSoal.get('q2'), false);
  sama('soal berkunci yang tidak dijawab = salah, tetap di penyebut', [separuh.benar, separuh.dari], [0, 3]);
}

// ============================================================
// MEMBUKA KEMBALI TAUTAN (29 Agustus 2026)
// ============================================================
//
// Aturannya dipakai layar DAN server. Kalau keduanya menyimpang, yang muncul
// bukan error melainkan tombol yang menyala lalu ditolak — dari orang yang
// tidak bisa memperbaiki apa pun.

const KEMARIN_TAUTAN = new Date('2026-08-28T00:00:00Z');
const SEKARANG_TAUTAN = new Date('2026-08-29T00:00:00Z');

function tautan(
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA',
  expiresAt: Date,
): TautanUntukBuka {
  return { status, jenis: 'UJIAN' as TautanUntukBuka['jenis'], expiresAt };
}

sama(
  'tautan yang belum dijawab boleh dibuka kembali',
  periksaBukaTautan(tautan('MENUNGGU', KEMARIN_TAUTAN), SEKARANG_TAUTAN).bisa,
  true,
);

// Yang belum kedaluwarsa TIDAK ditolak: memajukan tanggal pada tautan yang
// masih hidup adalah cara memperpanjang tenggat yang terlanjur terlalu pendek.
sama(
  'tautan yang masih hidup juga boleh dimajukan tanggalnya',
  periksaBukaTautan(tautan('MENUNGGU', new Date('2026-09-30T00:00:00Z')), SEKARANG_TAUTAN).bisa,
  true,
);

// Sekali dijawab, kiriman kedua memang ditolak — jadi membukanya kembali cuma
// memberi kandidat halaman yang menolaknya.
sama(
  'tautan yang sudah dijawab TIDAK bisa dibuka kembali',
  periksaBukaTautan(tautan('SETUJU', KEMARIN_TAUTAN), SEKARANG_TAUTAN).bisa,
  false,
);

sama(
  'tautan yang ditolak kandidat TIDAK bisa dibuka kembali',
  periksaBukaTautan(tautan('TIDAK_BERSEDIA', KEMARIN_TAUTAN), SEKARANG_TAUTAN).bisa,
  false,
);

// Kedaluwarsa dihitung, tidak disimpan — prinsip yang sama dengan tahap.ts.
sama(
  'yang sudah lewat tanggalnya terbaca kedaluwarsa',
  tautanKedaluwarsa(tautan('MENUNGGU', KEMARIN_TAUTAN), SEKARANG_TAUTAN),
  true,
);
sama(
  'yang sudah dijawab TIDAK pernah terbaca kedaluwarsa',
  tautanKedaluwarsa(tautan('SETUJU', KEMARIN_TAUTAN), SEKARANG_TAUTAN),
  false,
);

// Sebutannya ikut jenisnya. Satu tautan yang disebut "form" padahal ujian
// membuat HRD membuka kembali yang bukan dimaksudnya.
sama('sebutan tautan ujian', sebutanTautan('UJIAN' as never), 'link ujian');
sama('sebutan tautan form', sebutanTautan('FORM' as never), 'link form kandidat');

// ============================================================
// JENDELA TINJAU JAWABAN — 21 Oktober 2026
//
// Ringkasan kolom kiri dihitung dari pertanyaan yang SAMA dengan kartu di
// kanannya; pilihan dibaca sebagai daftar (pilihan yang memuat koma tidak bisa
// dipecah balik dari teks gabungan); tautan jawaban hanya http/https.
// ============================================================
console.log('\nJendela Tinjau jawaban:');
{
  const soal = (id: string, bentuk: string, wajib = false) =>
    ({
      id,
      nomor: 1,
      label: id,
      bentuk,
      wajib,
      formJudul: 'Prescreening',
      formVersi: 1,
      peran: 'PRESCREENING',
      kunci: [],
      pilihan: [],
      benar: null,
      ujian: false,
    }) as never;
  const pertanyaan = [
    soal('judul', 'JUDUL_BAGIAN', true),
    soal('uraian', 'TEKS_PANJANG', true),
    soal('singkat', 'TEKS_SINGKAT'),
    soal('tugas', 'TAUTAN', true),
    soal('kosong', 'TEKS_PANJANG', true),
    soal('lewat', 'TEKS_SINGKAT'),
    soal('pg', 'PILIHAN_SATU', true),
  ];
  const jawaban = [
    { questionId: 'uraian', nilai: 'Pernah menangani selisih stok.' },
    { questionId: 'singkat', nilai: '3 tahun' },
    { questionId: 'tugas', nilai: 'https://drive.google.com/x' },
    { questionId: 'kosong', nilai: '   ' },
    { questionId: 'pg', nilai: 'B. FIFO' },
  ];
  sama('uraian dijawab dihitung (panjang + singkat)', ringkasJawaban(pertanyaan, jawaban).uraianDijawab, 2);
  sama('tautan tugas dihitung', ringkasJawaban(pertanyaan, jawaban).tautanDilampirkan, 1);
  sama(
    'wajib tapi kosong: spasi saja = kosong, judul bagian TIDAK dihitung',
    ringkasJawaban(pertanyaan, jawaban).wajibKosong,
    1,
  );
  sama('pilihan banyak dibaca sebagai daftar', bacaPilihanJawaban([{ questionId: 'q', nilai: ['A, B', 'C'] }], 'q'), ['A, B', 'C']);
  sama('pilihan satu jadi daftar satu', bacaPilihanJawaban([{ questionId: 'q', nilai: 'YA' }], 'q'), ['YA']);
  sama('tidak dijawab = null', bacaPilihanJawaban([], 'q'), null);
  sama('tautan https boleh dibuka', tautanAman('https://github.com/x'), 'https://github.com/x');
  sama('tautan javascript: TIDAK jadi tautan', tautanAman('javascript:alert(1)'), null);
  sama('teks biasa TIDAK jadi tautan', tautanAman('portofolio saya'), null);
}

console.log('\nIsi {{pertanyaan}} untuk prescreening WhatsApp (20 Oktober 2026, siang):');
{
  const soal = [
    { label: 'A. Pengalaman', bentuk: 'JUDUL_BAGIAN' as const, pilihan: [] },
    { label: 'Ceritakan pengalaman kerja Anda', bentuk: 'TEKS_PANJANG' as const, pilihan: [] },
    { label: 'Software yang pernah dipakai', bentuk: 'PILIHAN_BANYAK' as const, pilihan: ['Excel', 'Power BI', 'SQL'] },
    { label: 'B. Tugas', bentuk: 'JUDUL_BAGIAN' as const, pilihan: [] },
    { label: 'Bersedia ditempatkan di luar kota?', bentuk: 'YA_TIDAK' as const, pilihan: [] },
    { label: 'Tautan tugas', bentuk: 'TAUTAN' as const, pilihan: ['sisa'] },
  ];
  const teks = teksPertanyaanWa(soal);
  sama(
    'bernomor, judul bagian tebal & tidak dinomori, pilihan a/b/c',
    teks,
    [
      '*A. Pengalaman*',
      '1. Ceritakan pengalaman kerja Anda',
      '2. Software yang pernah dipakai\na. Excel  b. Power BI  c. SQL',
      '*B. Tugas*',
      '3. Bersedia ditempatkan di luar kota?\na. Ya  b. Tidak',
      '4. Tautan tugas',
    ].join('\n\n'),
  );
  // Nomor di teks WA SAMA dengan nomorPertanyaan() — bukan penghitung kedua.
  const nomor = nomorPertanyaan(soal).filter((n): n is number => n !== null);
  sama(
    'nomor sama dengan nomorPertanyaan()',
    nomor.every((n) => teks.split('\n').some((b) => b.startsWith(`${n}. `))),
    true,
  );
  sama('tanpa keterangan tambahan ("boleh lebih dari satu")', teks.includes('boleh lebih'), false);
  sama('tanpa HTML', /[<>]/.test(teks), false);
  sama(
    'pilihan ke-27 = aa',
    teksPertanyaanWa([
      { label: 'X', bentuk: 'PILIHAN_SATU', pilihan: Array.from({ length: 27 }, (_, i) => `p${i}`) },
    ]).includes('aa. p26'),
    true,
  );
  sama('daftar kosong = teks kosong', teksPertanyaanWa([]), '');
}

// ============================================================
// M1 (23 Oktober 2026): Bulan & tahun, tautan bahan, petunjuk pengerjaan
// ============================================================
console.log('\nM1 — bulan & tahun, tautan bahan, petunjuk:');
{
  sama('BULAN_TAHUN tepat sebelum PERSETUJUAN di ekor daftar bentuk', SEMUA_BENTUK.slice(-2), ['BULAN_TAHUN', 'PERSETUJUAN']);
  sama('"2024-03" sah', bulanTahunSah('2024-03'), true);
  sama('bulan 13 ditolak', bulanTahunSah('2024-13'), false);
  sama('separuh ("2024-") ditolak', bulanTahunSah('2024-'), false);
  sama('tanggal penuh ditolak', bulanTahunSah('2024-03-01'), false);
  sama('ditulis "Maret 2024"', tulisBulanTahun('2024-03'), 'Maret 2024');
  sama('yang tidak terbaca tampil apa adanya', tulisBulanTahun('kemarin'), 'kemarin');

  const soalBt: PertanyaanTerbit[] = [
    { id: 'bt', label: 'Mulai bekerja', bentuk: 'BULAN_TAHUN', pilihan: [], wajib: true },
  ];
  const isianBt = (nilai: string): IsianKandidat => ({
    nama: 'A',
    email: 'a@contoh.test',
    jabatan: '',
    posisi: '',
    jawaban: [{ questionId: 'bt', nilai }],
  });
  const tanpaLowongan: PilihanLowongan = { jabatan: [], posisi: [] };
  sama('isian bulan & tahun yang benar diterima', periksaIsianKandidat(soalBt, isianBt('2023-11'), tanpaLowongan), []);
  sama(
    'isian separuh ditolak dengan pesan',
    periksaIsianKandidat(soalBt, isianBt('-11'), tanpaLowongan).map((m) => m.pesan),
    ['Pilih bulan dan tahunnya.'],
  );

  const ujian = (bahan: string | null, petunjuk: string | null = null): FormDraf => ({
    judul: 'Tes teknis',
    jenisId: null,
    peran: 'UJIAN',
    petunjuk,
    pertanyaan: [
      { label: 'Olah data', bentuk: 'TEKS_PANJANG', pilihan: [], kunci: [], wajib: true, tautanBahan: bahan },
    ],
  });
  sama('tes teknis bertautan bahan sah', periksaFormTerbit(ujian('https://docs.google.com/x')), []);
  sama('tautan bahan javascript: ditolak', periksaFormTerbit(ujian('javascript:alert(1)')).length, 1);
  sama(
    'tautan bahan di prescreening ditolak',
    periksaFormTerbit({ ...ujian('https://docs.google.com/x'), peran: 'PRESCREENING' }).map((m) => m.pesan),
    ['Link bahan hanya bisa dipasang pada soal tes teknis.'],
  );
  sama(
    'awalan tautan bahan dilengkapi saat dirapikan',
    rapikanDraf(ujian('docs.google.com/x')).pertanyaan[0].tautanBahan,
    'https://docs.google.com/x',
  );
  sama(
    'tautan bahan dibuang di luar tes teknis',
    rapikanDraf({ ...ujian('https://a.id/x'), peran: 'FORM' }).pertanyaan[0].tautanBahan,
    null,
  );
  sama('petunjuk tes teknis tersimpan', rapikanDraf(ujian(null, '  Kerjakan sendiri.  ')).petunjuk, 'Kerjakan sendiri.');
  sama('petunjuk dibuang di luar tes teknis', rapikanDraf({ ...ujian(null, 'X'), peran: 'PRESCREENING' }).petunjuk, null);
  sama(
    'petunjuk di prescreening ditolak saat terbit',
    periksaFormTerbit({ ...ujian(null, 'X'), peran: 'PRESCREENING' }).map((m) => m.pesan),
    ['Petunjuk pengerjaan hanya untuk tes teknis.'],
  );

  // K-H (24 Okt 2026, membatalkan keputusan 23 Okt): tes teknis BOLEH pilihan
  // ganda, TANPA kunci dan tanpa skor apa pun.
  sama('tes teknis menerima pilihan satu', BENTUK_UJIAN.includes('PILIHAN_SATU'), true);
  sama('tes teknis menerima pilihan banyak', BENTUK_UJIAN.includes('PILIHAN_BANYAK'), true);
  sama('pemilih utama tes teknis menawarkan pilihan ganda', BENTUK_UTAMA.UJIAN.includes('PILIHAN_SATU'), true);
  {
    const pg = tanya({ label: 'Pendekatan mana yang Anda pilih?', bentuk: 'PILIHAN_SATU', pilihan: ['A', 'B'], kunci: ['A'] });
    sama(
      'kunci di pilihan ganda tes teknis DITOLAK saat terbit',
      periksaFormTerbit(form({ peran: 'UJIAN', jenisId: null, pertanyaan: [pg] })).map((m) => m.pesan),
      ['Kunci jawaban hanya bisa dipasang pada prescreening.'],
    );
    sama('kunci tes teknis DIBUANG saat draf disimpan', rapikanDraf(form({ peran: 'UJIAN', jenisId: null, pertanyaan: [pg] })).pertanyaan[0].kunci, []);
    sama(
      'tanpa kunci: tidak ada "benar X dari Y" untuk tes teknis',
      nilaiPilihanGanda(
        [{ id: 'q1', bentuk: 'PILIHAN_SATU', kunci: [] }],
        [{ questionId: 'q1', nilai: 'A' }],
      ).dari,
      0,
    );
  }
  sama('pemilih utama prescreening', BENTUK_UTAMA.PRESCREENING, ['TEKS_SINGKAT', 'TEKS_PANJANG', 'PILIHAN_SATU']);
  sama(
    'semua bentuk utama memang sah untuk perannya',
    (['FORM', 'UJIAN', 'PRESCREENING'] as const).every((r) => BENTUK_UTAMA[r].every((b) => bentukTersedia(r).includes(b))),
    true,
  );
  sama('sebutan "Tautan hasil kerja" di tes teknis', sebutanBentuk('UJIAN', 'TAUTAN'), 'Link hasil kerja');
  // T109: dua bentuk pilihan dibedakan di tempat keduanya berdampingan.
  sama('T109: pilihan satu (rinci)', sebutanBentuk('PRESCREENING', 'PILIHAN_SATU', true), 'Pilihan ganda (satu jawaban)');
  sama('T109: pilihan banyak (rinci)', sebutanBentuk('UJIAN', 'PILIHAN_BANYAK', true), 'Pilihan ganda (beberapa jawaban)');
  sama('T109: tanpa rinci tetap "Pilihan ganda"', sebutanBentuk('UJIAN', 'PILIHAN_BANYAK'), 'Pilihan ganda');

  // Kunci yang sudah ada TIDAK hilang saat versi baru disimpan lewat penyunting.
  const pre: FormDraf = {
    judul: 'P',
    jenisId: null,
    peran: 'PRESCREENING',
    pertanyaan: [{ label: 'Pilih', bentuk: 'PILIHAN_SATU', pilihan: ['a', 'b'], kunci: ['b'], wajib: true }],
  };
  sama('kunci prescreening bertahan di rapikanDraf', rapikanDraf(pre).pertanyaan[0].kunci, ['b']);
}

// ============================================================
// M1b (24 Oktober 2026): isian baku WhatsApp, kelompok berulang, langkah
// ============================================================
{
  console.log('\nM1b — isian baku formulir data diri:');
  sama('formulir data diri: lima isian baku', isianBakuUntuk('FORM').map((i) => i.kunci), ['nama', 'email', 'telepon', 'jabatan', 'posisi']);
  sama('prescreening & tes teknis tetap empat', [isianBakuUntuk('PRESCREENING').length, isianBakuUntuk('UJIAN').length], [4, 4]);
  sama('ISIAN_BAKU lama tidak berubah', ISIAN_BAKU.length, 4);
  const tel = (t: string) => periksaIsianKandidat([], isi({ jawaban: [], telepon: t }), PILIHAN_KOSONG, { telepon: true }).map((m) => m.kunci);
  sama('WA sah diterima', tel('081234567890'), []);
  sama('WA kosong ditolak', tel(''), ['telepon']);
  sama('WA berhuruf ditolak (bacaNomor yang sama)', tel('0812 (WA)'), ['telepon']);
  sama('tanpa opsi telepon: tidak diperiksa', periksaIsianKandidat([], isi({ jawaban: [] }), PILIHAN_KOSONG).length, 0);

  console.log('\nM1b — kelompok berulang:');
  const judul = per({ id: 'j1', label: 'Riwayat pekerjaan', bentuk: 'JUDUL_BAGIAN', wajib: false, berulang: true, maksBaris: 2 });
  const pt = per({ id: 'q1', label: 'Nama perusahaan', bentuk: 'TEKS_SINGKAT', wajib: true });
  const jab = per({ id: 'q2', label: 'Jabatan', bentuk: 'TEKS_SINGKAT', wajib: false });
  const daftar = [judul, pt, jab];
  sama('anggota kelompok dibaca sampai judul berikutnya', [...kelompokBerulang([...daftar, per({ id: 'j2', bentuk: 'JUDUL_BAGIAN', label: 'B' }), per({ id: 'q3' })]).entries()], [['j1', { maks: 2, anggota: ['q1', 'q2'] }]]);
  const b = (rows: { questionId: string; nilai: string }[][]) =>
    titik(daftar, isi({ jawaban: [{ questionId: 'j1', nilai: null, baris: rows }] }));
  sama('dua baris sah', b([[{ questionId: 'q1', nilai: 'PT A' }], [{ questionId: 'q1', nilai: 'PT B' }, { questionId: 'q2', nilai: 'Staf' }]]), []);
  sama('melebihi maksimal ditolak', b([[{ questionId: 'q1', nilai: 'A' }], [{ questionId: 'q1', nilai: 'B' }], [{ questionId: 'q1', nilai: 'C' }]]), [1]);
  sama('wajib diperiksa per baris', b([[{ questionId: 'q1', nilai: 'A' }], [{ questionId: 'q2', nilai: 'Staf' }]]), [1]);
  sama('tanpa baris padahal ada yang wajib → ditolak', titik(daftar, isi({ jawaban: [] })), [1]);
  sama('jawaban datar untuk anggota kelompok ditolak', titik(daftar, isi({ jawaban: [{ questionId: 'q1', nilai: 'PT A' }] })), [1, 1]);
  sama(
    'baris untuk bagian yang tidak berulang ditolak',
    titik([per({ id: 'j1', bentuk: 'JUDUL_BAGIAN', label: 'A', wajib: false }), pt], isi({ jawaban: [{ questionId: 'j1', nilai: null, baris: [] }] })),
    [null, 1],
  );
  sama(
    'rapikan: baris kosong dibuang, kelompok kosong tidak disimpan',
    rapikanIsianKandidat(isi({ jawaban: [{ questionId: 'j1', nilai: null, baris: [[{ questionId: 'q1', nilai: ' ' }], [{ questionId: 'q1', nilai: ' PT A ' }]] }] })).jawaban,
    [{ questionId: 'j1', nilai: null, baris: [[{ questionId: 'q1', nilai: 'PT A' }]] }],
  );
  sama('rapikan: kelompok tanpa isi hilang', rapikanIsianKandidat(isi({ jawaban: [{ questionId: 'j1', nilai: null, baris: [[]] }] })).jawaban, []);
  sama('jawaban datar lama tetap terbaca seperti dulu', titik([pt], isi({ jawaban: [{ questionId: 'q1', nilai: 'PT A' }] })), []);

  const fBerulang = (over: Partial<PertanyaanDraf>, peran: 'FORM' | 'UJIAN' = 'FORM') =>
    (peran === 'FORM' ? form : ujian)({
      pertanyaan: [tanya({ label: 'Riwayat', bentuk: 'JUDUL_BAGIAN', wajib: false, ...over }), tanya({ label: 'Nama perusahaan', bentuk: 'TEKS_SINGKAT' })],
    });
  sama('judul berulang formulir data diri sah', ringkas(fBerulang({ berulang: true, maksBaris: 5 })), []);
  sama('maksimal baris di luar 1–20 ditolak', ringkas(fBerulang({ berulang: true, maksBaris: 21 })), [null]);
  sama('berulang di tes teknis ditolak', ringkas(fBerulang({ berulang: true }, 'UJIAN')).length > 0, true);
  sama('berulang tanpa pertanyaan ditolak', ringkas(form({ pertanyaan: [tanya({ label: 'X', bentuk: 'JUDUL_BAGIAN', wajib: false, berulang: true })] })), [null]);
  sama('rapikan: bawaan maksimal 5', rapikanDraf(fBerulang({ berulang: true, maksBaris: null })).pertanyaan[0].maksBaris, MAKS_BARIS_BAWAAN);
  sama('rapikan: berulang dibuang di luar formulir data diri', rapikanDraf(fBerulang({ berulang: true }, 'UJIAN')).pertanyaan[0].berulang, false);
  sama('rapikan: berulang dibuang pada pertanyaan biasa', rapikanDraf(form({ pertanyaan: [tanya({ berulang: true, maksBaris: 3 })] })).pertanyaan[0], { ...rapikanDraf(form()).pertanyaan[0], berulang: false, maksBaris: null });

  console.log('\nM1b — langkah formulir:');
  sama(
    'langkah dipotong di setiap judul; yang sebelum judul ikut langkah pertama',
    langkahForm([{ bentuk: 'TEKS_SINGKAT', label: 'a' }, { bentuk: 'JUDUL_BAGIAN', label: 'B. Keluarga' }, { bentuk: 'TEKS_SINGKAT', label: 'b' }]),
    [{ judul: null, dari: 0, sampai: 1 }, { judul: 'B. Keluarga', dari: 1, sampai: 3 }],
  );
  sama('tanpa judul: satu langkah', langkahForm([{ bentuk: 'TEKS_SINGKAT', label: 'a' }]), [{ judul: null, dari: 0, sampai: 1 }]);
}

// --- Dokumen tes teknis ikut terkunci (9i 6c, 31 Oktober 2026) ---
{
  console.log('\nKunci dokumen tes teknis');
  const A = 'dokumen tes perlu diganti';
  sama('dokumen: tidak dipasang lowongan terkunci → boleh', periksaUbahDokumen({ lowongan: [], darurat: null }), null);
  const tolak = periksaUbahDokumen({ lowongan: ['Staff Data Analyst'], darurat: null }) ?? '';
  sama('dokumen: terkunci tanpa darurat → ditolak & menyebut lowongannya', tolak.startsWith(pesanKunciDokumen(['Staff Data Analyst'])), true);
  sama('dokumen: penolakan menyarankan gandakan', tolak.includes('gandakan'), true);
  sama('dokumen: darurat HRD biasa → ditolak', periksaUbahDokumen({ lowongan: ['X'], darurat: { admin: false, alasan: A } }) !== null, true);
  sama('dokumen: darurat admin tanpa alasan → ditolak', periksaUbahDokumen({ lowongan: ['X'], darurat: { admin: true, alasan: '' } }) !== null, true);
  sama('dokumen: darurat admin beralasan → boleh', periksaUbahDokumen({ lowongan: ['X'], darurat: { admin: true, alasan: A } }), null);
  const st = readFileSync('src/lib/screening-store.ts', 'utf8');
  const potong = (nama: string) => st.slice(st.indexOf(`export async function ${nama}(`), st.indexOf('\nexport ', st.indexOf(`export async function ${nama}(`) + 10));
  sama('simpanDokumen memeriksa kunci dokumen', potong('simpanDokumen').includes('periksaUbahDokumen('), true);
  sama('terbitkanForm memeriksa kunci dokumen', potong('terbitkanForm').includes('periksaUbahDokumen('), true);
  sama('aktifkanForm (Pakai versi lama) memeriksa kunci dokumen', potong('aktifkanForm').includes('periksaUbahDokumen('), true);
  sama('naskah TIDAK ikut dikunci (C2)', potong('terbitkanNaskah').includes('periksaUbahDokumen('), false);
  const rD = readFileSync('src/app/api/hrd/screening/dokumen/[akarId]/route.ts', 'utf8');
  sama('route dokumen: peran darurat dari guard', rD.includes("admin: user.role === 'ADMIN'"), true);
  // Gandakan dokumen (9i C3).
  sama('gandakan: judul berawalan Salinan', judulSalinan('  Excel   dasar '), 'Salinan — Excel dasar');
  sama('gandakan: judul kosong', judulSalinan(''), 'Salinan dokumen tanpa judul');
  sama('gandakan: judul dipotong 200 huruf', judulSalinan('x'.repeat(300)).length, 200);
  const g = potong('gandakanForm');
  sama('gandakanForm hanya untuk tes teknis', g.includes("akar.peran !== 'UJIAN'"), true);
  sama('gandakanForm membuat keluarga baru (tanpa akarId) dan tidak menyentuh sumber', !/akarId:\s*akarId|akarId,\s*$/m.test(g.slice(g.indexOf('prisma.screeningForm.create'))) && !g.includes('.update('), true);
  const rF = readFileSync('src/app/api/hrd/screening/form/route.ts', 'utf8');
  sama('route form: aksi GANDAKAN', rF.includes("z.literal('GANDAKAN')") && rF.includes('gandakanForm('), true);
  // Alur gabung (9i Tahap 6): tautan tes teknis bertoken tidak diterbitkan lagi; tes teknis ikut link psikotes.
  const tl = readFileSync('src/lib/screening-link.ts', 'utf8');
  const tt = tl.slice(tl.indexOf('export async function terbitkanTautan('), tl.indexOf('export async function buatTesTeknisSesi('));
  sama('terbitkanTautan menolak jenis UJIAN', tt.includes('if (jenis === JenisTautan.UJIAN) {') && tt.includes('ikut link psikotes'), true);
  const bts = tl.slice(tl.indexOf('export async function buatTesTeknisSesi('), tl.indexOf('// MEMBUKA'));
  sama('tes teknis sesi gabung: tanpa token, terikat sesi, masa berlaku dari sesi', !bts.includes('tokenId') && bts.includes('testSessionId: d.testSessionId') && bts.includes('expiresAt: d.expiresAt'), true);
  const la = readFileSync('src/lib/lamaran-aksi.ts', 'utf8');
  sama('link psikotes: alur GABUNG + tes teknis di transaksi yang sama', la.includes('alur: ALUR_GABUNG') && la.indexOf('await buatTesTeknisSesi(tx') > 0 && la.indexOf('await buatTesTeknisSesi(tx') < la.indexOf("keadaan: 'link_terbit', olehId: args.olehId, testSessionId: session.id"), true);
  // Tes teknis alur gabung lewat link /t/ (9i Tahap 6).
  const rt = readFileSync('src/app/api/candidate/[token]/tes-teknis/route.ts', 'utf8');
  const pt = readFileSync('src/app/t/[token]/tes-teknis/page.tsx', 'utf8');
  const tk = readFileSync('src/lib/tes-teknis-kandidat.ts', 'utf8');
  sama('halaman & route tes teknis memakai gerbang yang SAMA', rt.includes('bukaTesTeknisKandidat(params.token)') && pt.includes('bukaTesTeknisKandidat(params.token)') && tk.includes('gerbangTesTeknis({'), true);
  sama('isian baku dari data diri: kiriman browser ditimpa server', rt.includes('isian: { ...buka.baku, jawaban: body.jawaban }'), true);
  sama('isian baku tidak ditanyakan di halaman tes teknis', pt.includes('isianBaku={[]}') && readFileSync('src/app/s/[token]/FormScreeningKandidat.tsx', 'utf8').includes('const tampilBaku = langkahKe === 0 && !tesTeknis;'), true);
  sama('pemeriksa jawaban yang sama dengan /s/ (periksaIsianKandidat)', tl.slice(tl.indexOf('export async function kirimTesTeknisSesi(')).includes('periksaIsianKandidat(pertanyaanTautan(d.tautan), bersih, d.pilihan)'), true);
  sama('satu kali kirim: hanya tautan MENUNGGU milik sesi ini', tl.includes('where: { id: d.tautan.id, testSessionId: d.testSessionId, status: StatusScreening.MENUNGGU },'), true);
  sama('pilihan jenjang/posisi = lowongan sesi sendiri (lowongan ditutup tidak menghalangi)', tk.includes('jabatan: baku.jabatan ? [baku.jabatan] : []'), true);
  sama('skema isian SATU untuk /s/ dan tes teknis', readFileSync('src/app/api/screening/[token]/route.ts', 'utf8').includes("from '@/lib/isian-kandidat-skema'") && rt.includes("from '@/lib/isian-kandidat-skema'"), true);
}
// ============================================================
// FORMULIR DATA DIRI LENGKAP (26 November 2026)
// ============================================================
{
  console.log('\nFormulir data diri lengkap — "tampil hanya jika…", sub-bagian, pernyataan:');
  const PIL0: PilihanLowongan = { jabatan: [], posisi: [] };
  const pemicu = (o: Partial<PertanyaanTerbit> = {}) => per({ id: 'p', label: 'Pernah bekerja?', bentuk: 'YA_TIDAK', ...o });
  const syaratYa = { pemicuId: 'p', cara: 'SAMA' as const, nilai: ['YA'] };
  const target = (wajib: boolean) => per({ id: 't', label: 'Jika ya, di mana?', bentuk: 'TEKS_SINGKAT', wajib, syarat: syaratYa });
  const jw = (pv: string, tv: string | null) => isi({ jawaban: [{ questionId: 'p', nilai: pv }, { questionId: 't', nilai: tv }] });
  const salahT = (wajib: boolean, pv: string, tv: string | null) =>
    periksaIsianKandidat([pemicu(), target(wajib)], jw(pv, tv), PIL0).filter((m) => m.nomor === 2).map((m) => m.pesan);

  // Matriks tampil/tersembunyi × wajib/opsional.
  sama('TAMPIL + wajib + kosong → "Belum dijawab."', salahT(true, 'YA', ''), ['Belum dijawab.']);
  sama('TAMPIL + opsional + kosong → tidak ada masalah', salahT(false, 'YA', ''), []);
  sama('TERSEMBUNYI + wajib + kosong → tidak ada masalah (tidak wajib)', salahT(true, 'TIDAK', ''), []);
  sama('TERSEMBUNYI + opsional + kosong → tidak ada masalah', salahT(false, 'TIDAK', ''), []);
  sama('TERSEMBUNYI + terisi → tidak ada masalah', salahT(true, 'TIDAK', 'PT Lama'), []);
  sama(
    'jawaban yang tersembunyi DIBUANG sebelum disimpan',
    bersihkanTersembunyi([pemicu(), target(true)], jw('TIDAK', 'PT Lama').jawaban).map((j) => j.questionId),
    ['p'],
  );
  sama(
    'jawaban yang tampil TETAP',
    bersihkanTersembunyi([pemicu(), target(true)], jw('YA', 'PT Lama').jawaban).map((j) => j.questionId),
    ['p', 't'],
  );
  sama('pemicu belum dijawab → tersembunyi', [...tampilDatar([pemicu(), target(true)], new Map())], ['p']);
  sama(
    'berantai: pemicu tersembunyi ikut menyembunyikan turunannya',
    [
      ...tampilDatar(
        [pemicu(), per({ id: 'q', bentuk: 'YA_TIDAK', syarat: syaratYa }), per({ id: 'r', syarat: { pemicuId: 'q', cara: 'SAMA', nilai: ['YA'] } })],
        new Map([['p', 'TIDAK'], ['q', 'YA']]),
      ),
    ],
    ['p'],
  );
  sama('cara TIDAK_SAMA: tampil kalau jawabannya selain nilai', cocokSyarat({ pemicuId: 'x', cara: 'TIDAK_SAMA', nilai: ['Belum menikah'] }, 'Menikah'), true);
  sama('cara TIDAK_SAMA: belum dijawab tetap tersembunyi', cocokSyarat({ pemicuId: 'x', cara: 'TIDAK_SAMA', nilai: ['Belum menikah'] }, null), false);
  sama('PILIHAN_BANYAK: cukup salah satu nilai yang cocok', cocokSyarat({ pemicuId: 'x', cara: 'SAMA', nilai: ['B'] }, ['A', 'B']), true);

  // Berulang: syarat di dalam baris, dan kelompok yang tersembunyi.
  const g = per({ id: 'g', label: 'Pekerjaan', bentuk: 'JUDUL_BAGIAN', wajib: false, berulang: true, maksBaris: 3, subBagian: true });
  const m1 = per({ id: 'm1', label: 'Memiliki bawahan?', bentuk: 'YA_TIDAK' });
  const m2 = (wajib: boolean) => per({ id: 'm2', label: 'Jumlah bawahan', bentuk: 'ANGKA', wajib, syarat: { pemicuId: 'm1', cara: 'SAMA', nilai: ['YA'] } });
  const baris = (rows: Record<string, string>[]) =>
    isi({ jawaban: [{ questionId: 'g', nilai: null, baris: rows.map((r) => Object.entries(r).map(([questionId, nilai]) => ({ questionId, nilai }))) }] });
  const salahG = (wajib: boolean, rows: Record<string, string>[], ekstra: PertanyaanTerbit[] = [], jEkstra: IsianKandidat['jawaban'] = []) => {
    const x = baris(rows);
    return periksaIsianKandidat([...ekstra, g, m1, m2(wajib)], { ...x, jawaban: [...jEkstra, ...x.jawaban] }, PIL0).map((m) => m.pesan);
  };
  sama('BERULANG + tampil + wajib + kosong → "Baris 1: Belum dijawab."', salahG(true, [{ m1: 'YA' }]), ['Baris 1: Belum dijawab.']);
  sama('BERULANG + tampil + opsional + kosong → tidak ada masalah', salahG(false, [{ m1: 'YA' }]), []);
  sama('BERULANG + tersembunyi + wajib → tidak ada masalah', salahG(true, [{ m1: 'TIDAK' }]), []);
  sama('BERULANG + baris 2 dinilai sendiri', salahG(true, [{ m1: 'TIDAK' }, { m1: 'YA', m2: '' }]), ['Baris 2: Belum dijawab.']);
  const kerja = per({ id: 'k', label: 'Pernah bekerja?', bentuk: 'YA_TIDAK' });
  const gBersyarat = { ...g, syarat: { pemicuId: 'k', cara: 'SAMA' as const, nilai: ['YA'] } };
  sama(
    'KELOMPOK tersembunyi: tidak menuntut "Isi minimal satu baris"',
    periksaIsianKandidat([kerja, gBersyarat, m1, m2(true)], isi({ jawaban: [{ questionId: 'k', nilai: 'TIDAK' }] }), PIL0).map((m) => m.pesan),
    [],
  );
  sama(
    'KELOMPOK tampil: tetap menuntut satu baris',
    periksaIsianKandidat([kerja, gBersyarat, m1, m2(true)], isi({ jawaban: [{ questionId: 'k', nilai: 'YA' }] }), PIL0).map((m) => m.pesan),
    ['Isi minimal satu baris.'],
  );
  sama(
    'KELOMPOK tersembunyi: barisnya dibuang saat disimpan',
    bersihkanTersembunyi(
      [kerja, gBersyarat, m1, m2(true)],
      [{ questionId: 'k', nilai: 'TIDAK' }, ...baris([{ m1: 'YA', m2: '3' }]).jawaban],
    ).map((j) => j.questionId),
    ['k'],
  );
  sama(
    'BARIS: isian tersembunyi di dalam baris dibuang',
    JSON.stringify(bersihkanTersembunyi([g, m1, m2(true)], baris([{ m1: 'TIDAK', m2: '3' }]).jawaban)),
    JSON.stringify([{ questionId: 'g', nilai: null, baris: [[{ questionId: 'm1', nilai: 'TIDAK' }]] }]),
  );

  // Formulir LAMA (tanpa syarat) tidak berubah perilakunya.
  sama('form tanpa syarat: bersihkanTersembunyi mengembalikan daftar yang SAMA', (() => { const j = isi().jawaban; return bersihkanTersembunyi([per()], j) === j; })(), true);
  sama('form tanpa syarat: wajib kosong tetap ditolak', periksaIsianKandidat([per()], isi({ jawaban: [] }), PIL0).map((m) => m.pesan), ['Belum dijawab.']);
  sama(
    'langkahForm: judul lama (tanpa subBagian) tetap memulai langkah',
    langkahForm([tanya({ bentuk: 'JUDUL_BAGIAN', label: 'A' }), tanya(), tanya({ bentuk: 'JUDUL_BAGIAN', label: 'B' }), tanya()]).length,
    3,
  );
  sama(
    'langkahForm: sub-bagian TIDAK memulai langkah',
    langkahForm([tanya({ bentuk: 'JUDUL_BAGIAN', label: 'A' }), tanya(), tanya({ bentuk: 'JUDUL_BAGIAN', label: 'B', subBagian: true }), tanya()]).length,
    2,
  );

  // Aturan penerbitan syarat.
  const yt = (o: Partial<PertanyaanDraf> = {}) => tanya({ label: 'Pernah bekerja?', bentuk: 'YA_TIDAK', ...o });
  const pesanTerbit = (f: FormDraf) => periksaFormTerbit(f).map((m) => m.pesan);
  sama('syarat sah (pemicu Ya/Tidak sebelumnya) → terbit', pesanTerbit(form({ pertanyaan: [yt(), tanya({ syarat: { pemicu: 1, cara: 'SAMA', nilai: ['YA'] } })] })), []);
  sama('syarat menunjuk pertanyaan SESUDAHNYA → ditolak', pesanTerbit(form({ pertanyaan: [tanya({ syarat: { pemicu: 2, cara: 'SAMA', nilai: ['YA'] } }), yt()] })).length, 1);
  sama('pemicu bukan pilihan/Ya-Tidak → ditolak', pesanTerbit(form({ pertanyaan: [tanya({ label: 'A' }), tanya({ label: 'B', syarat: { pemicu: 1, cara: 'SAMA', nilai: ['YA'] } })] })).length, 1);
  sama('nilai di luar pilihan pemicu → ditolak', pesanTerbit(form({ pertanyaan: [yt(), tanya({ syarat: { pemicu: 1, cara: 'SAMA', nilai: ['MUNGKIN'] } })] })).length, 1);
  sama(
    'syarat pada judul YANG memulai langkah → ditolak',
    pesanTerbit(form({ pertanyaan: [yt(), tanya({ bentuk: 'JUDUL_BAGIAN', label: 'X', wajib: false, syarat: { pemicu: 1, cara: 'SAMA', nilai: ['YA'] } }), tanya()] })).length,
    1,
  );
  sama(
    'pemicu di dalam bagian berulang untuk pertanyaan di LUAR bagian itu → ditolak',
    pesanTerbit(
      form({
        pertanyaan: [
          tanya({ bentuk: 'JUDUL_BAGIAN', label: 'G', wajib: false, berulang: true, maksBaris: 3, subBagian: true }),
          yt(),
          tanya({ bentuk: 'JUDUL_BAGIAN', label: 'H', wajib: false, subBagian: true }),
          tanya({ syarat: { pemicu: 2, cara: 'SAMA', nilai: ['YA'] } }),
        ],
      }),
    ).length,
    1,
  );
  sama('syarat di PRESCREENING ditolak', pesanTerbit(form({ peran: 'PRESCREENING', jenisId: null, pertanyaan: [yt(), tanya({ syarat: { pemicu: 1, cara: 'SAMA', nilai: ['YA'] } })] })).length, 1);
  sama('rapikanDraf membuang syarat & sub-bagian di luar formulir data diri', (() => { const r = rapikanDraf(form({ peran: 'UJIAN', jenisId: null, pertanyaan: [yt(), tanya({ bentuk: 'TEKS_PANJANG', syarat: { pemicu: 1, cara: 'SAMA', nilai: ['YA'] } })] })); return [r.pertanyaan[1].syarat, r.pertanyaan[1].subBagian]; })(), [null, false]);
  sama('syaratPerId: nomor urut → id', [...syaratPerId([{ id: 'a', sequence: 1, syarat: null }, { id: 'b', sequence: 2, syarat: { pemicu: 1, cara: 'SAMA', nilai: ['YA'] } }])], [['b', { pemicuId: 'a', cara: 'SAMA', nilai: ['YA'] }]]);
  sama('syaratPerId: pemicu yang tidak ada → tanpa syarat', syaratPerId([{ id: 'b', sequence: 2, syarat: { pemicu: 9, cara: 'SAMA', nilai: ['YA'] } }]).size, 0);
  sama('bacaSyarat menolak bentuk asing', [bacaSyarat({ pemicu: 0, cara: 'SAMA', nilai: ['YA'] }), bacaSyarat({ pemicu: 1, cara: 'X', nilai: ['YA'] }), bacaSyarat({ pemicu: 1, cara: 'SAMA', nilai: [] })], [null, null, null]);

  // Pernyataan wajib-centang.
  const pernyataan = (wajib: boolean) => per({ id: 's', label: 'Data saya benar.', bentuk: 'PERSETUJUAN', wajib });
  sama('PERSETUJUAN kosong → "Mohon centang pernyataan ini."', periksaIsianKandidat([pernyataan(true)], isi({ jawaban: [] }), PIL0).map((m) => m.pesan), ['Mohon centang pernyataan ini.']);
  sama('PERSETUJUAN dicentang → lolos', periksaIsianKandidat([pernyataan(true)], isi({ jawaban: [{ questionId: 's', nilai: 'SETUJU' }] }), PIL0).length, 0);
  sama('PERSETUJUAN selalu wajib (rapikanDraf)', rapikanDraf(form({ pertanyaan: [tanya({ bentuk: 'PERSETUJUAN', wajib: false })] })).pertanyaan[0].wajib, true);
  sama('PERSETUJUAN di prescreening ditolak saat terbit', pesanTerbit(form({ peran: 'PRESCREENING', jenisId: null, pertanyaan: [tanya({ bentuk: 'PERSETUJUAN' })] })).length, 1);

  // Nomor KTP 16 angka — hanya kalau tata letaknya bertanda format KTP (data, bukan bunyi).
  const ktp = (tata: Tata | null, v: string) =>
    periksaIsianKandidat([per({ id: 'k', label: 'Nomor KTP (NIK)', bentuk: 'TEKS_SINGKAT', tata })], isi({ jawaban: [{ questionId: 'k', nilai: v }] }), PIL0).map((m) => m.pesan);
  sama('KTP 11 angka ditolak beserta jumlahnya', ktp({ format: 'ktp' }, '3578 0212 039'), ['Nomor KTP terdiri dari 16 angka. Yang terisi baru 11 angka — mohon periksa kembali.']);
  sama('KTP 16 angka (berspasi) diterima', ktp({ format: 'ktp' }, '3578 0212 0399 0001'), []);
  sama('pertanyaan "Nomor KTP" LAMA tanpa tata tidak berubah perilakunya', ktp(null, '123'), []);

  // Tata letak (26 Nov 2026) — kolom `tata`.
  sama('bacaTata membuang kunci asing & nilai rusak', bacaTata({ lebar: 'setengah', tampil: 'x', asing: 1, kotak: 'Kontak 1', sensitif: 'ya' }), { lebar: 'setengah', kotak: 'Kontak 1' });
  sama('bacaTata: kosong → null', [bacaTata(null), bacaTata({}), bacaTata([1])], [null, null, null]);
  sama('rentangKolom: penuh 6 · ½ 3 · ⅓ 2 · bawaan', [rentangKolom({ lebar: 'penuh' }, 'setengah'), rentangKolom({ lebar: 'setengah' }, 'penuh'), rentangKolom({ lebar: 'sepertiga' }, 'penuh'), rentangKolom(null, 'setengah')], [6, 3, 2, 3]);
  sama('muncul karena: dari labelSyarat', teksMunculKarena({ tata: { labelSyarat: 'muncul karena status: {nilai}' } }, { label: 'Status pernikahan' }, 'Menikah'), 'muncul karena status: Menikah');
  sama('muncul karena: dibuat dari label pendek pemicu, tanpa "?"', teksMunculKarena({ tata: null }, { label: 'Apakah pernah bekerja?', tata: { labelPendek: 'Pernah bekerja?' } }, 'Ya'), 'muncul karena pernah bekerja: Ya');
  const ambilUji = (t: string) => ({ A: 'Budi', B: 'Teman', K: '' } as Record<string, string>)[t] ?? null;
  sama('isiTemplat: token & |kecil', isiTemplat('{A} ({B|kecil})', ambilUji), 'Budi (teman)');
  sama('isiTemplat: satu token kosong → bagian dilewati', isiTemplat('{A} {K}', ambilUji), null);
  sama('isiBarisRingkas: bagian kosong dibuang, semua kosong → teks kosong', [isiBarisRingkas({ label: 'x', bagian: ['{A}', '{K}', '{B}'], pisah: ', ' }, ambilUji), isiBarisRingkas({ label: 'x', bagian: ['{K}'], kosong: 'Belum pernah bekerja' }, ambilUji)], ['Budi, Teman', 'Belum pernah bekerja']);
  sama('rapikanDraf membuang tata di luar formulir data diri', rapikanDraf(form({ peran: 'UJIAN', jenisId: null, pertanyaan: [tanya({ bentuk: 'TEKS_PANJANG', tata: { lebar: 'setengah' } })] })).pertanyaan[0].tata, null);

  // Rupiah ",00" hanya formulir.
  sama('tulisRupiahFormulir → "Rp 15.000.000" (tanpa ",00" sejak 9 Desember 2026)', tulisRupiahFormulir(15000000), 'Rp 15.000.000');
  sama('tulisRupiah (anggaran lowongan) TIDAK berubah', tulisRupiah(15000000), 'Rp 15.000.000');
  sama('titikRibuan', titikRibuan('15000000'), '15.000.000');

  // Isi dari formulir tes.
  const dt = { birthDate: new Date('1999-03-14T00:00:00Z'), gender: 'FEMALE' as const, lastEducation: 'S1/D4', major: 'Manajemen' };
  const soalDt = [
    { id: 'a', label: 'Tanggal lahir', bentuk: 'TANGGAL', pilihan: [], tata: { dariTes: 'birthDate' as const } },
    { id: 'b', label: 'Jenis kelamin', bentuk: 'PILIHAN_SATU', pilihan: ['Laki-laki', 'Perempuan'], tata: { dariTes: 'gender' as const } },
    { id: 'c', label: 'Pendidikan terakhir', bentuk: 'PILIHAN_SATU', pilihan: ['SMA/SMK', 'S1/D4', 'Lainnya'], tata: { dariTes: 'lastEducation' as const } },
    { id: 'd', label: 'Jurusan', bentuk: 'TEKS_SINGKAT', pilihan: [], tata: { dariTes: 'major' as const } },
    { id: 'e', label: 'Jenis kelamin', bentuk: 'PILIHAN_SATU', pilihan: ['Laki-laki', 'Perempuan'] },
  ];
  sama('isi dari formulir tes: dipilih dari tata.dariTes, bukan bunyi label', isiDariFormulirTes(soalDt, dt), { a: '1999-03-14', b: 'Perempuan', c: 'S1/D4', d: 'Manajemen' });
  sama('isi dari formulir tes: tanpa data → kosong', isiDariFormulirTes(soalDt, null), {});
  sama('isi dari formulir tes: pendidikan di luar pilihan tidak ditebak', isiDariFormulirTes(soalDt, { ...dt, lastEducation: 'Pesantren' }).c, undefined);

  // Isi formulir yang ditulis skrip.
  const isiDd = isiFormulirDataDiri();
  const fDd: FormDraf = { judul: JUDUL_FORMULIR, jenisId: 'x', peran: 'FORM', petunjuk: null, pertanyaan: isiDd };
  sama('skrip isi: lolos periksaFormTerbit()', periksaFormTerbit(fDd).map((m) => m.pesan), []);
  sama('skrip isi: 8 langkah', langkahForm(isiDd).filter((l) => l.sampai > l.dari).length, 8);
  sama(
    'skrip isi: judul langkah',
    isiDd.filter((p) => p.bentuk === 'JUDUL_BAGIAN' && !p.subBagian).map((p) => p.label),
    ['Data pribadi', 'Alamat', 'Kontak darurat & keluarga', 'Pendidikan & pelatihan', 'Riwayat pekerjaan', 'Latar belakang', 'Tentang Anda', 'Kesediaan & pernyataan'],
  );
  sama('skrip isi: tidak menulis ulang isian baku (Nama lengkap / Email / Posisi)', isiDd.filter((p) => /^(nama lengkap|alamat email|posisi yang dilamar|no\. hp)/i.test(p.label)).length, 0);
  sama('skrip isi: pernyataan PERSIS kalimat pemilik & wajib', isiDd.filter((p) => p.bentuk === 'PERSETUJUAN').map((p) => [p.label, p.wajib]), [[PERNYATAAN, true]]);
  sama(
    'skrip isi: batas berulang pekerjaan 3 · saudara 5 · anak 3 · pelatihan 4',
    Object.fromEntries(isiDd.filter((p) => p.berulang).map((p) => [p.label, p.maksBaris])),
    { 'Saudara kandung': 5, 'Anak kandung': 3, 'Pelatihan / training': 4, 'Bahasa asing yang dikuasai': 5, Pekerjaan: 3 },
  );
  const tentang = (() => {
    const a = isiDd.findIndex((p) => p.label === 'Tentang Anda' && p.subBagian);
    return isiDd.slice(a + 1, a + 14);
  })();
  sama('skrip isi: 13 pertanyaan terbuka, 5 wajib di "Tentang Anda" (+ alasan ekspektasi = 6)', [tentang.length, tentang.filter((p) => p.wajib).length, isiDd.find((p) => p.label === 'Alasan ekspektasi gaji tersebut')?.wajib], [13, 5, true]);
  sama('skrip isi: rekening BCA opsional dengan keterangan mockup', isiDd.filter((p) => p.label === 'Nomor rekening BCA').map((p) => [p.wajib, p.hint, p.tata?.contoh]), [[false, 'Boleh dikosongkan sekarang — hanya diperlukan bila Bapak/Ibu diterima bekerja.', 'mis. 1234567890']]);
  sama('skrip isi: lolos bacaTata utuh (tidak ada kunci tata yang terbuang)', isiDd.every((p) => { const u = (v: unknown): unknown => Array.isArray(v) ? v.map(u) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, u((v as Record<string, unknown>)[k])])) : v; return JSON.stringify(u(bacaTata(p.tata ?? null))) === JSON.stringify(u(p.tata ?? null)); }), true);
  sama('skrip isi: status pernikahan = kotak pilihan (keputusan pemilik)', isiDd.find((p) => p.label === 'Status pernikahan')?.tata?.tampil, 'pilihan');
  sama('skrip isi: domisili = centang "Sama seperti alamat KTP", tercentang', (() => { const t = isiDd.find((p) => p.tata?.teksCentang === 'Sama seperti alamat KTP')?.tata; return [t?.tampil, t?.bawaan, t?.nilaiCentang]; })(), ['centang', 'YA', 'YA']);
  sama('skrip isi: kotak Kontak 1 & 2 masing-masing tiga isian ⅓', ['Kontak 1', 'Kontak 2'].map((k) => isiDd.filter((p) => p.tata?.kotak === k && p.tata?.lebar === 'sepertiga').length), [3, 3]);
  sama('skrip isi: "muncul karena status: {nilai}" pada Pasangan & anak', isiDd.find((p) => p.label === 'Pasangan & anak')?.tata?.labelSyarat, 'muncul karena status: {nilai}');
  sama('skrip isi: isian terisi dari formulir tes ditandai lewat data', isiDd.filter((p) => p.tata?.dariTes).map((p) => p.tata?.dariTes), ['birthDate', 'gender', 'lastEducation', 'major']);
  const isianDd = isiDd.filter((p) => p.bentuk !== 'JUDUL_BAGIAN');
  sama('skrip isi: label isian tersimpan unik (rujukan ringkasan memakai label)', new Set(isianDd.map((p) => p.label)).size, isianDd.length);
  sama('skrip isi: ekspektasi gaji = rentang rupiah', isiDd.find((p) => p.label === 'Ekspektasi gaji per bulan')?.bentuk, 'RENTANG_RUPIAH');

  // Jalur kode.
  const tl2 = readFileSync('src/lib/screening-link.ts', 'utf8');
  sama('server: jawaban tersembunyi dibuang sebelum disimpan', tl2.includes('jawaban: bersihkanTersembunyi(pertanyaan, rapi.jawaban)'), true);
  const uPage = readFileSync('src/app/u/[token]/page.tsx', 'utf8');
  // Keputusan pemilik 27 Nov 2026: /u MEMUAT formulir data diri (seluruhnya), tapi
  // kuerinya tidak boleh membawa kolom sisi HRD — dikunci di "3f. Hak lihat".
  sama('/u memuat formulir data diri lewat FORMULIR_UNTUK_USER', /FORMULIR_UNTUK_USER/.test(uPage) && uPage.includes('<TampilanDataDiri baris={formulir} />'), true);
  const skrip = readFileSync('scripts/isi-formulir-data-diri.ts', 'utf8');
  sama('skrip isi tidak menyentuh pemasangan lowongan', !/positionScreeningForm|position_screening_forms|simpanPaketScreening/.test(skrip), true);

  // ================= Putaran akhir (26 Nov 2026): kode tetap, kartu mulai 0, data aman =================
  console.log('\nFormulir data diri — kode tetap, kartu mulai 0, jawaban aman (putaran akhir):');

  // ---- 1. Kartu berulang mulai 0, isiannya wajib begitu ditambah ----
  const judulK = (bolehKosong: boolean) =>
    per({ id: 'g', label: 'Saudara kandung', bentuk: 'JUDUL_BAGIAN', wajib: false, subBagian: true, berulang: true, maksBaris: 5, tata: bolehKosong ? { bolehKosong: true } : null });
  const ang = per({ id: 'gn', label: 'Saudara — nama', bentuk: 'TEKS_SINGKAT', wajib: true });
  const kartu = (bolehKosong: boolean, baris: { questionId: string; nilai: string }[][]) =>
    periksaIsianKandidat([judulK(bolehKosong), ang], isi({ jawaban: [{ questionId: 'g', nilai: null, baris }] }), PIL0).map((m) => m.pesan);
  sama('kartu bolehKosong: NOL kartu sah walau isiannya wajib', kartu(true, []), []);
  sama('kartu bolehKosong: kartu yang DITAMBAH tetap wajib lengkap', kartu(true, [[{ questionId: 'gn', nilai: '' }]]), ['Baris 1: Belum dijawab.']);
  sama('kartu biasa (tanpa bolehKosong): nol kartu tetap ditolak', kartu(false, []), ['Isi minimal satu baris.']);
  sama(
    'skrip isi: Saudara, Anak, Pelatihan mulai 0 kartu & isiannya wajib',
    ['saudara', 'anak', 'pelatihan'].map((k) => {
      const i = isiDd.findIndex((p) => p.tata?.kode === k);
      return [isiDd[i]?.tata?.bolehKosong, isiDd.slice(i + 1, i + 6).filter((p) => p.bentuk !== 'JUDUL_BAGIAN').every((p) => p.wajib)];
    }),
    [[true, true], [true, true], [true, true]],
  );
  const fdd = readFileSync('src/app/s/[token]/FormDataDiri.tsx', 'utf8');
  sama('layar kandidat: kartu bolehKosong mulai 0 (bukan satu kartu kosong)', fdd.includes('(adaWajib && !t?.bolehKosong) || t?.barisAwal'), true);

  // ---- 4. Galat di dalam kartu hilang begitu diubah ----
  sama('layar kandidat: galat kartu dihapus saat isian kartu diubah', /const tulis = \(b: number, id: string, n: NilaiJawaban\) => \{[\s\S]{0,200}hapusPesanBaris\(id, b\)/.test(fdd), true);

  // ---- 3a. Kode tetap ----
  sama('skrip isi: SETIAP baris punya kode tetap yang sah', isiDd.filter((p) => !p.tata?.kode || !POLA_KODE.test(p.tata.kode)).length, 0);
  sama('skrip isi: kode unik per formulir', kodeGanda(isiDd), []);
  sama(
    'terbit DITOLAK kalau dua isian berkode sama',
    pesanTerbit(form({ pertanyaan: [tanya({ label: 'A', tata: { kode: 'nik' } }), tanya({ label: 'B', tata: { kode: 'nik' } })] })).some((m) => /Kode isian dipakai lebih dari sekali: nik/.test(m)),
    true,
  );
  sama('kodeHilang: isian berkode yang dihapus disebut', kodeHilang([{ tata: { kode: 'nik' } }, { tata: { kode: 'suku' } }], [{ tata: { kode: 'suku' } }]), ['nik']);
  // Setiap token ringkasan/HRD merujuk kode yang ADA di formulir (bukan label).
  const kodeAda = new Set(isiDd.map((p) => p.tata?.kode));
  const tokenLangkah = new Set(['ya', 'yt', 'terjawab', 'total']);
  const templat: string[] = [];
  for (const p of isiDd) {
    const t = p.tata;
    if (!t) continue;
    for (const b of [...(t.ringkas ?? []), ...(t.hrdBaris ?? []), ...(t.ringkasBaris ? [t.ringkasBaris] : [])]) templat.push(...b.bagian);
    for (const rr of [t.hrdRingkas, t.hrdJudulBaris, t.ringkasCentang]) if (rr) templat.push(...rr.bagian);
  }
  const rujukanSalah: string[] = [];
  for (const tpl of templat)
    for (const m of tpl.matchAll(/\{([^{}]+)\}/g)) {
      const inti = m[1].split('|')[0];
      if (inti.startsWith('#') || tokenLangkah.has(inti)) continue;
      const [jenis, ...sisa] = inti.split(':');
      const kode = jenis === 'n' || jenis === 'usia' || jenis === 'jt' ? [sisa[0]] : jenis === 'r1' ? sisa : jenis === 'jika' ? [sisa[0].split('=')[0]] : [inti];
      for (const k of kode) if (!kodeAda.has(k)) rujukanSalah.push(`${inti} (${k})`);
    }
  sama('skrip isi: semua token ringkasan merujuk KODE yang ada (bukan label)', rujukanSalah, []);
  sama('skrip isi: ada templat ringkasan yang diperiksa', templat.length > 60, true);

  // Pembaca ringkasan memakai kode: ganti bunyi label → ringkasan TETAP sama.
  const sumber = (label: string) =>
    pembacaRingkas({
      pertanyaan: [
        { id: 'a', bentuk: 'TEKS_SINGKAT', label, tata: { kode: 'tempat_lahir' } },
        { id: 'b', bentuk: 'TANGGAL', label: 'Tanggal lahir', tata: { kode: 'tanggal_lahir' } },
        { id: 'c', bentuk: 'RENTANG_RUPIAH', label: 'Ekspektasi', tata: { kode: 'eks' } },
      ],
      nilai: (id) => ({ a: 'Surabaya', b: '1999-03-14', c: '6000000-7500000' } as Record<string, string>)[id],
      baris: () => [],
      pada: new Date('2026-11-26T03:00:00Z'),
    });
  const tplLahir = '{tempat_lahir}, {tanggal_lahir} ({usia:tanggal_lahir} th)';
  sama('ringkasan via kode: label lama', isiTemplat(tplLahir, sumber('Tempat lahir')), 'Surabaya, 14 Maret 1999 (27 th)');
  sama('ringkasan via kode: label DIGANTI HRD → hasil sama', isiTemplat(tplLahir, sumber('Kota kelahiran Anda (sesuai KTP)')), 'Surabaya, 14 Maret 1999 (27 th)');
  sama('ringkasan {jt:…} → "Rp 6–7,5 jt"', isiTemplat('ekspektasi {jt:eks}', sumber('x')), 'ekspektasi Rp 6–7,5 jt');
  sama('ringkasan {jika:…}', [isiTemplat('{jika:tempat_lahir=Surabaya:ya}', sumber('x')), isiTemplat('{jika:tempat_lahir=Malang:ya}', sumber('x'))], ['ya', null]);
  sama('filter |pendek: "Februari 2022" → "Feb 2022"', isiTemplat('{x|pendek}', () => 'Februari 2022'), 'Feb 2022');
  sama('tidak ada lagi pencarian lewat label di layar kandidat', !/perLabel|x\.label === tok/.test(fdd), true);
  const tdd = readFileSync('src/app/hrd/_ui/TampilanDataDiri.tsx', 'utf8');
  sama('layar HRD memakai pembaca kode yang sama', tdd.includes('pembacaRingkas(') && tdd.includes('pembacaBaris('), true);
  const pny = readFileSync('src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx', 'utf8');
  sama('penyunting: kode tampil TERKUNCI (readOnly)', /value=\{t\.kode\} readOnly disabled/.test(pny), true);
  sama('penyunting: gandakan TIDAK menyalin kode', pny.includes('tata: tanpaKode(p.tata)'), true);
  sama('penyunting: peringatan isian berkode dihapus sebelum terbit', pny.includes('kodeHilang(') && pny.includes('isian berkode dihapus'), true);
  sama('rapikanDraf menyimpan kode (data, tidak dibuang)', rapikanDraf(form({ pertanyaan: [tanya({ tata: { kode: 'nik' } })] })).pertanyaan[0].tata?.kode, 'nik');

  // ---- 3b/3d. Jawaban per ID pertanyaan versi beku; server yang menentukan ----
  sama(
    'jawaban untuk ID yang TIDAK ADA di versi formulir ditolak',
    periksaIsianKandidat([per({ id: 'q1' })], isi({ jawaban: [{ questionId: 'qX', nilai: '1' }] }), PIL0).some((m) => /tidak ada di form ini/.test(m.pesan)),
    true,
  );
  sama('KTP 15 angka ditolak SERVER', ktp({ format: 'ktp' }, '357802120399000'), ['Nomor KTP terdiri dari 16 angka. Yang terisi baru 15 angka — mohon periksa kembali.']);
  sama('Rupiah bukan angka ditolak server', periksaIsianKandidat([per({ id: 'r', bentuk: 'RUPIAH' })], isi({ jawaban: [{ questionId: 'r', nilai: '15jt' }] }), PIL0).length > 0, true);
  sama('tanggal tidak ada di kalender ditolak server', periksaIsianKandidat([per({ id: 'd', bentuk: 'TANGGAL' })], isi({ jawaban: [{ questionId: 'd', nilai: '2026-02-31' }] }), PIL0).length > 0, true);
  const tl3 = readFileSync('src/lib/screening-link.ts', 'utf8');
  sama('server: posisi data diri dikunci ke lowongan tautan (kiriman berbeda ditolak)', /kunciLowonganDataDiri\(tautan\.position, rapikanIsianKandidat\(isian\), dataDiri\)/.test(tl3) && tl3.includes('Jenjang dan posisi tidak bisa diubah'), true);
  sama('server: jawaban disimpan per questionId, pertanyaan dari versi BEKU tautan', tl3.includes('const pertanyaan = pertanyaanTautan(tautan);'), true);

  // ---- 3c. Sesudah Kirim jawaban terkunci: setiap penulis `jawaban` bersyarat MENUNGGU ----
  // Tiap blok updateMany di screening-link.ts: potong sampai "data: {", lalu lihat apakah datanya menulis jawaban.
  const blok = tl3.split('screeningSubmission.updateMany(').slice(1).map((b) => {
    const w = b.indexOf('where:');
    const d = b.indexOf('data:');
    return { where: b.slice(w, d), data: b.slice(d, d + 900) };
  });
  const penulis = blok.filter((b) => /\bjawaban: |isianSementara: isian/.test(b.data.split(/\r?\n\s{4}\}\)/)[0]));
  sama('3c: ada penulis jawaban di screening-link.ts', penulis.length >= 3, true);
  sama('3c: SEMUA penulis jawaban bersyarat status MENUNGGU', penulis.every((m) => m.where.includes('StatusScreening.MENUNGGU')), true);
  const semuaBerkas = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const p = `${d}/${n}`;
      return statSync(p).isDirectory() ? semuaBerkas(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
    });
  const penulisLain = semuaBerkas('src')
    .filter((f) => !f.endsWith('screening-link.ts'))
    .filter((f) => /screeningSubmission\.(update|updateMany|upsert)\(\{[\s\S]{0,600}?data: \{[^}]*\bjawaban:/.test(readFileSync(f, 'utf8')));
  sama('3c: TIDAK ada jalur lain (HRD/admin/API) yang menulis jawaban kandidat', penulisLain, []);

  // ---- 3e. Sidik jawaban ----
  const bahan = { jawaban: [{ questionId: 'q1', nilai: 'a', baris: undefined }, { nilai: 'b', questionId: 'q2' }], namaDiisi: 'Ainur', emailDiisi: 'a@b.c', jabatanDiisi: 'Staff', posisiDiisi: 'Admin', teleponDiisi: '0812', dikirimPada: new Date('2026-11-26T06:54:00.123Z') };
  const s1 = sidikJawaban(bahan);
  sama('sidik: 64 huruf hex (SHA-256)', /^[0-9a-f]{64}$/.test(s1), true);
  sama('sidik: urutan kunci objek (JSONB) tidak mengubah sidik', sidikJawaban({ ...bahan, jawaban: [{ nilai: 'a', questionId: 'q1' }, { questionId: 'q2', nilai: 'b' }] }), s1);
  sama('sidik: jawaban diubah → sidik berubah', sidikJawaban({ ...bahan, jawaban: [{ questionId: 'q1', nilai: 'A' }, { questionId: 'q2', nilai: 'b' }] }) === s1, false);
  sama('sidik: waktu kirim ikut', sidikJawaban({ ...bahan, dikirimPada: new Date('2026-11-26T06:54:01.123Z') }) === s1, false);
  sama('keutuhan: UTUH / BERUBAH / null (jawaban lama)', [keutuhanJawaban({ ...bahan, jawabanSidik: s1 }), keutuhanJawaban({ ...bahan, namaDiisi: 'X', jawabanSidik: s1 }), keutuhanJawaban({ ...bahan, jawabanSidik: null })], ['UTUH', 'BERUBAH', null]);
  sama('server: sidik ditulis saat Kirim, dari titik waktu yang SAMA dengan agreedAt', tl3.includes('jawabanSidik,') && tl3.includes('agreedAt: dikirimPada,'), true);
  const rj = readFileSync('src/app/api/hrd/screening/jawaban/[id]/route.ts', 'utf8');
  sama('route HRD: sidik dihitung ulang dari baris tersimpan', rj.includes('keutuhanJawaban(') && rj.includes('getApiHrdUser()'), true);
  sama('layar HRD: "✓ Jawaban utuh" & peringatan merah', tdd.includes('✓ Jawaban utuh') && tdd.includes('Sidik jawaban TIDAK COCOK'), true);
  // Mockup M-01 (26 Nov 2026): semua bagian terbuka — tidak ada <details> lipat, tidak ada "Buka semua".
  sama('layar HRD (M-01): semua bagian terbuka, tanpa lipatan & tanpa "Buka semua"', !tdd.includes('<details') && !tdd.includes('Buka semua'), true);
  sama('layar HRD (M-01): isian opsional kosong ditulis "tidak diisi"', tdd.includes("const KOSONG_OPSIONAL = 'tidak diisi';"), true);
  // Skala huruf S-06/S-07 (27 Nov 2026).
  sama('layar HRD (S-06): tiap bagian kartu putih bersudut 14px, judul Montserrat 18/700 bernomor', tdd.includes('rounded-[14px] border border-zinc-100 bg-white') && tdd.includes('font-judul text-[18px] font-bold'), true);
  sama('layar HRD (S-06): sub-judul 14px 600 hitam, BUKAN kapital kecil cokelat', tdd.includes('text-[14px] font-semibold text-zinc-900') && !tdd.includes('uppercase tracking-label text-soil'), true);
  sama('layar HRD (S-06): ringkasan bagian dari DATA (hrdRingkas) atau "N isian"', tdd.includes('isiRangkai(tj.hrdRingkas, ambil)') && tdd.includes('isian`'), true);
  sama('layar HRD (S-07): "Tidak" Latar belakang digabung, yang sensitif tetap sendiri', tdd.includes('pertanyaan lain') && tdd.includes("n === 'TIDAK' && nilai === tulis(p, n) && !sensitif(p)"), true);
  sama('layar HRD (S-06): nomor KTP huruf mono, di layar & cetak', tdd.includes('POLA_KTP.test(x.nilai)') && tdd.includes('font-mono') && tdd.includes("' m' : ''"), true);
  sama('layar HRD (S-07): cetak/PDF memakai susunan yang sama (susun())', (tdd.match(/susun\(i\)/g) ?? []).length >= 2, true);
  // 27 Nov 2026 (permintaan pemilik): kalimat pernyataan TIDAK dijepit di kolom label 220px.
  sama('layar HRD: pernyataan (PERSETUJUAN) selebar kartu — status di atas, kalimat utuh di bawah, juga di cetak', tdd.includes("p.bentuk === 'PERSETUJUAN' ? p.label : undefined") && tdd.includes('if (x.pernyataan) {') && tdd.includes('class="pk"'), true);
  const kelSalah = isiDd.flatMap((p) => (p.tata?.hrdBaris ?? []).filter((x) => x.kelompok && !isiDd.some((q) => q.tata?.kode === x.kelompok && q.berulang)).map((x) => x.kelompok));
  sama('skrip isi: setiap "kelompok" di hrdBaris merujuk kelompok berulang yang ada', kelSalah, []);

  // ---- 3f. Hak lihat ----
  {
    // Formulir data diri di /u (27 Nov 2026): select-nya tanpa kolom sisi HRD,
    // dan komponen tidak diberi tombol "Pakai nomor/nama" milik HRD.
    const u = readFileSync('src/app/u/[token]/page.tsx', 'utf8');
    const blok = u.slice(u.indexOf('const FORMULIR_UNTUK_USER'), u.indexOf('satisfies Prisma.ScreeningSubmissionSelect', u.indexOf('const FORMULIR_UNTUK_USER')));
    const terlarang = ['catatanTinjauan', 'hasilTinjauan', 'reviewedBy', 'issuedBy', 'agreedIp', 'naskahHash', 'emailTujuan', 'teleponTujuan', 'namaTujuan', 'kunci', 'application', 'position'];
    sama('/u: select formulir tanpa kolom sisi HRD', terlarang.filter((k) => new RegExp(`\\b${k}\\s*:`).test(blok)), []);
    sama('/u: formulir tanpa pakaiNomor/pakaiNama', /TampilanDataDiri[^>]*pakai(Nomor|Nama)/.test(u), false);
  }
  const mw = readFileSync('src/middleware.ts', 'utf8');
  sama('3f: /api/hrd/** dilindungi middleware HRD', mw.includes('/api/hrd'), true);

  // ---- Formulir data diri hanya di tahap Interview (temuan Preview 26 Nov 2026) ----
  sama(
    'formulir data diri hanya terbit untuk kandidat di tab Interview YANG SUDAH dijadwalkan (punya sesi)',
    tl3.includes("TAB_FORMULIR_DATA_DIRI: readonly TabLamaran[] = ['INTERVIEW']") && tl3.includes('jenis === JenisTautan.FORM && input.applicationId') &&
      tl3.includes('|| !sesi?.testSessionId'),
    true,
  );
  const tj = readFileSync('src/app/hrd/_ui/TinjauJawaban.tsx', 'utf8');
  const iForm = tj.indexOf("{b.jenis === 'FORM' && b.berjawaban ? (\n          // Formulir data diri (26 Nov 2026): HANYA DIBACA".replace(/\n/g, tj.includes('\r\n') ? '\r\n' : '\n'));
  sama(
    'jendela Jawaban formulir: formulir data diri TANPA tombol keputusan prescreening',
    iForm > 0 && tj.slice(iForm, iForm + 700).includes('hanya dibaca — tidak ada keputusan di sini'),
    true,
  );
}

// ---- Review HRD 9 Desember 2026 ----
{
  console.log('\nReview HRD 9 Desember 2026');
  sama('"5jt" terbaca Rp 5 → diperingatkan', peringatanRupiahKecil(5) !== null, true);
  sama('Rp 5.000.000 tidak diperingatkan', peringatanRupiahKecil(5_000_000), null);
  sama('kosong / nol tidak diperingatkan', [peringatanRupiahKecil(null), peringatanRupiahKecil(0)], [null, null]);
  sama(
    'batas peringatan tepat di bawah Rp100.000',
    [peringatanRupiahKecil(BATAS_RUPIAH_KECIL - 1) !== null, peringatanRupiahKecil(BATAS_RUPIAH_KECIL)],
    [true, null],
  );
  const fd = readFileSync('src/app/s/[token]/FormDataDiri.tsx', 'utf8');
  sama('Periksa ulang tidak lagi memotong 4 isian / membuang jawaban panjang', fd.includes('.slice(0, 4)'), false);
  sama('formulir data diri memperingatkan rupiah kecil', fd.includes('peringatanRupiahKecil('), true);
  sama('status simpan formulir tidak lagi "Tersimpan otomatis" sebelum ada isian', fd.includes('✓ Tersimpan otomatis'), false);
  const pd = readFileSync('src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx', 'utf8');
  sama('penyunting dokumen bisa memasang format KTP (16 angka)', pd.includes("format: e.target.checked ? 'ktp'"), true);
  const rl = readFileSync('src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx', 'utf8');
  sama(
    'Rincian lowongan tidak lagi menulis formulir "tidak pernah dikirim ke user peminta"',
    rl.includes('Tidak pernah dikirim ke user peminta'),
    false,
  );
  const fk = readFileSync('src/app/s/[token]/FormScreeningKandidat.tsx', 'utf8');
  sama('tes teknis menyimpan saat halaman ditinggal (keepalive + beforeunload)', fk.includes('keepalive: true') && fk.includes('beforeunload'), true);
  const kr = readFileSync('src/lib/kiriman.ts', 'utf8');
  sama('antrean menahan undangan interview yang jadwalnya sudah lewat', kr.includes('Jadwal interviewnya sudah lewat'), true);
}

// ---- Review HRD 10 Desember 2026 (mockup 8–12, "HRD setuju, kerjakan semua") ----
{
  console.log('\nReview HRD 10 Desember 2026');
  sama('alasan Tidak lolos punya "Tidak hadir interview"', LABEL_ALASAN_TIDAK_LOLOS.TIDAK_HADIR_INTERVIEW, 'Tidak hadir interview');
  sama('kode alasan baru di EKOR daftar', KODE_ALASAN_TIDAK_LOLOS[KODE_ALASAN_TIDAK_LOLOS.length - 1], 'TIDAK_HADIR_INTERVIEW');
  sama(
    'migrasi enum alasan tidak hadir ada',
    readFileSync('prisma/migrations/20261122090000_alasan_tidak_hadir/migration.sql', 'utf8').includes("ADD VALUE IF NOT EXISTS 'TIDAK_HADIR_INTERVIEW'"),
    true,
  );
  // Garis waktu mengenali catatan kirim ulang dari awalan yang DITULIS route sesi.
  const rs = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  sama('awalan kirim ulang = catatan route sesi', rs.includes('`' + AWALAN_KIRIM_ULANG) && rs.includes('`' + AWALAN_GAGAL_KIRIM_ULANG), true);
  sama(
    'kirim ulang tampil di garis waktu',
    teksKejadianLink({ jenis: 'LOG', note: AWALAN_KIRIM_ULANG + 'a@b.c. Link lama dipakai lagi.' }),
    'Undangan psikotes dikirim ulang · Email',
  );
  sama('catatan lain tidak ikut garis waktu', teksKejadianLink({ jenis: 'LOG', note: 'Menghitung ulang hasil.' }), null);
  sama(
    'perpanjang link menyebut tenggat baru',
    teksKejadianLink({ jenis: 'PERPANJANG', sasaran: 'sesi:x', sesudah: { tenggat: '2026-12-16T16:59:00.000Z' } })?.startsWith('Link psikotes diperpanjang sampai '),
    true,
  );
  sama('jendela Cadangkan memasang peringatan dua HRD', readFileSync('src/app/hrd/_ui/JendelaKeluar.tsx', 'utf8').includes('jendela="CADANGAN"'), true);
  sama('Input lamaran: sumber lamaran wajib dipilih', readFileSync('src/app/hrd/lamaran/TambahManual.tsx', 'utf8').includes('Pilih sumber lamaran'), true);
  sama('data uji laporan dihitung per lamaran unik', readFileSync('src/lib/ringkasan-kandidat.ts', 'utf8').includes('dataUjiDisaring + ujiWaktu.size'), false);
  sama('Masuk kerja lewat jendela di Progress rekrutmen', readFileSync('src/app/hrd/lamaran/useLamaranList.tsx', 'utf8').includes('setMasukKerjaFor(it)'), true);
}

console.log('');
console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
