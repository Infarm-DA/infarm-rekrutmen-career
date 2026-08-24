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

import {
  ISIAN_BAKU,
  LABEL_BENTUK,
  periksaNamaJenisForm,
  SEMUA_BENTUK,
  slugJenisForm,
  bacaTautan,
  butuhPilihan,
  periksaFormTerbit,
  periksaNaskahTerbit,
  rapikanDraf,
  rapikanNaskah,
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
} from '../src/lib/screening';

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
    pertanyaan: [tanya()],
    ...over,
  };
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

sama(
  'pertanyaan kelewat banyak ditolak',
  ringkas(
    form({
      pertanyaan: Array.from({ length: 41 }, (_, i) => tanya({ label: `Pertanyaan ${i + 1}` })),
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

// Delapan sejak `TAUTAN` ditambahkan (22 Agustus 2026) untuk portofolio pada
// pertanyaan kompetensi. Angkanya diuji supaya bentuk baru tidak masuk tanpa
// ada yang menambahkan penanganannya di layar kandidat — bentuk yang lolos ke
// database tapi tidak dikenal layar muncul sebagai kotak kosong, tanpa error.
sama('ada delapan bentuk', SEMUA_BENTUK.length, 8);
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

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
