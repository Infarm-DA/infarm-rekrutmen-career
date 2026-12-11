/**
 * Memeriksa pembacaan nomor WhatsApp & naskah pesannya — TANPA database, tanpa
 * .env.
 *
 *   npm run cek:whatsapp
 *
 * Kenapa ini perlu: nomor yang salah dibaca **tidak memunculkan error apa pun.**
 * Pesannya terkirim, hanya ke orang lain — beserta nama pelamar, posisi yang
 * dilamarnya, dan tautan yang membuka perjanjian atas namanya. Yang menerima
 * cuma diam, dan HRD mengira orangnya sudah dikabari.
 *
 * Karena itu yang diuji di sini bukan hanya nomor yang benar, tapi terutama
 * nomor yang HARUS DITOLAK.
 */

import { bacaNomor, naskahScreeningWa, naskahTesWa, tautanWa } from '../src/lib/whatsapp';
import {
  dataUndanganInterview,
  isiTemplate,
  jamWib,
  periksaTemplate,
  PENANDA_TEMPLATE,
  tanggalWib,
} from '../src/lib/template-wa';
import { bacaTautanSow } from '../src/lib/sow';
import { kunciNomor, petaNomorSama } from '../src/lib/nomor-sama';
import {
  KALIMAT_TANPA_KONTAK,
  KONTAK_BERKAS,
  TAMPILKAN_WHATSAPP,
  bacaKontakHrd,
  kontakMasihDummy,
  kontakUntukKandidat,
  masalahKontakHrd,
  periksaEmailKontak,
} from '../src/lib/kontak-hrd';
import {
  CONTOH_PRESCREENING_WA,
  PENANDA_UNDANGAN_INTERVIEW,
  penandaUntuk,
  isiTemplateKiriman,
  memakaiSow,
  periksaTemplateKiriman,
} from '../src/lib/template-kiriman';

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

/** Nomor internasional kalau terbaca, atau null kalau ditolak. */
function e164(mentah: string | null | undefined) {
  const hasil = bacaNomor(mentah);
  return hasil.ok ? hasil.e164 : null;
}

console.log('=== Nomor WhatsApp ===\n');

console.log('Bentuk penulisan yang sama-sama sah:');
for (const mentah of [
  '081234567890',
  '0812-3456-7890',
  '0812 3456 7890',
  '+6281234567890',
  '+62 812 3456 7890',
  '6281234567890',
  '(0812) 3456-7890',
  '81234567890',
  '  081234567890  ',
]) {
  sama(`"${mentah}"`, e164(mentah), '6281234567890');
}

console.log('\nPanjang yang masih wajar:');
sama('9 angka setelah kode negara diterima', e164('08123456789'), '628123456789');
sama('12 angka setelah kode negara diterima', e164('0812345678901'), '62812345678901');
sama('8 angka ditolak (terlalu pendek)', e164('081234567'), null);
sama('13 angka ditolak (terlalu panjang)', e164('08123456789012'), null);

console.log('\nYang HARUS ditolak:');
sama('kosong', e164(''), null);
sama('null', e164(null), null);
sama('spasi saja', e164('   '), null);
sama('memuat huruf', e164('0812ABCD5678'), null);
sama('nomor telepon rumah', e164('0215551234'), null);
sama('kode negara lain', e164('+60123456789'), null);
sama('hanya awalan', e164('+62'), null);
sama('dua nomor dipisah garis miring', e164('081234567890 / 081298765432'), null);
sama('dua nomor dipisah koma', e164('081234567890, 081298765432'), null);
sama('dua nomor dengan kata "atau"', e164('081234567890 atau 081298765432'), null);
// Ditolak dengan SENGAJA, walau "(WA)" jelas cuma keterangan. Membuang huruf
// yang menempel berarti menebak bagian mana yang nomornya — dan pada
// "081234567890 rumah 0215551234" tebakan itu memilih nomor yang salah tanpa
// memunculkan apa pun. Lebih baik HRD merapikannya sendiri sekali.
sama('nomor dengan keterangan menempel ditolak', e164('081234567890 (WA)'), null);

// Nomor yang ditolak WAJIB membawa alasan yang bisa dibaca HRD. Alasan kosong
// berarti tombolnya mati tanpa ada yang tahu kenapa, dan yang terjadi kemudian
// adalah orang menyalin nomornya sendiri — persis kekeliruan yang hendak
// dicegah tombol ini.
console.log('\nSetiap penolakan membawa alasan:');
for (const mentah of ['', '0812ABCD5678', '0215551234', '+60123456789', '081234567890, 08129']) {
  const hasil = bacaNomor(mentah);
  sama(
    `"${mentah}" -> ada alasannya`,
    !hasil.ok && hasil.alasan.trim().length > 10,
    true,
  );
}

console.log('\nTampilan di layar memakai bentuk internasional:');
// Kalau layar menampilkan 08… sementara yang dikirim 62…, HRD tidak punya cara
// memeriksa apakah nomornya tertukar.
const terbaca = bacaNomor('081234567890');
sama('dikelompokkan supaya terbaca', terbaca.ok && terbaca.tampil, '+62 812-3456-7890');
sama('bukan bentuk 08…', terbaca.ok && terbaca.tampil.startsWith('+62'), true);

console.log('\n=== Naskah pesan ===\n');

const naskah = naskahScreeningWa({
  nama: 'Budi Santoso',
  posisi: 'Data Analyst',
  tautan: 'https://tes.infarm.co.id/s/abc.def',
  berlakuSampai: '27 Agustus 2026',
});

sama('menyebut nama pelamar', naskah.includes('Budi Santoso'), true);
sama('menyebut posisi yang dilamar', naskah.includes('Data Analyst'), true);
sama('memuat tautannya', naskah.includes('https://tes.infarm.co.id/s/abc.def'), true);
sama('menyebut tanggal batas', naskah.includes('27 Agustus 2026'), true);
sama('menyebut pengirimnya', naskah.includes('Infarm'), true);

// Menyetujui perjanjian belum berarti lolos — jawabannya ditinjau HRD dulu.
// Kalimat yang menyiratkan sebaliknya membuat penolakan sesudahnya terasa
// seperti janji yang ditarik.
sama(
  'tidak menjanjikan tes',
  /link tes|tautan tes|tes psikometri/i.test(naskah),
  false,
);

sama(
  'nama boleh kosong tanpa menyisakan sapaan menggantung',
  naskahScreeningWa({
    nama: null,
    posisi: null,
    tautan: 'https://x/s/a.b',
    berlakuSampai: '1 September 2026',
  }).startsWith('Halo,'),
  true,
);

sama(
  'posisi kosong tidak menyisakan kata "posisi" tanpa isinya',
  naskahScreeningWa({
    nama: 'Siti',
    posisi: '   ',
    tautan: 'https://x/s/a.b',
    berlakuSampai: '1 September 2026',
  }).includes('untuk posisi'),
  false,
);

console.log('\n=== Tautan wa.me ===\n');

const alamat = tautanWa('6281234567890', 'Halo Budi & Siti\nbaris kedua');
sama('memakai wa.me', alamat.startsWith('https://wa.me/6281234567890?text='), true);
// Tanpa penyandian, "&" memotong naskahnya dan sisanya hilang tanpa peringatan —
// pesan yang terbuka di WhatsApp jadi setengah kalimat.
sama('& disandikan', alamat.includes('%26'), true);
sama('baris baru disandikan', alamat.includes('%0A'), true);
sama('tidak menyisakan spasi mentah', /\s/.test(alamat), false);

// ============================================================
// Tautan TANPA naskah ketentuan (28 Agustus 2026)
//
// Sejak naskah jadi opsional, pesannya tidak boleh menjanjikan dokumen yang
// tidak ada di dalam tautan — orang akan mencari-carinya, lalu mengira
// tautannya rusak.
// ============================================================

console.log('');
console.log('Pesan untuk tautan tanpa naskah:');

const tanpaNaskah = naskahScreeningWa({
  nama: 'Ainur',
  posisi: 'Data Analyst',
  tautan: 'https://rekrutmen.infarm.co.id/s/abc',
  berlakuSampai: '3 September 2026',
  adaNaskah: false,
});

sama('tidak menyebut perjanjian', /perjanjian/i.test(tanpaNaskah), false);
// 20 Oktober 2026: "naskah ketentuan" berganti nama jadi SoW. Tanpa SoW, pesan
// juga tidak boleh menyebut SoW — menjanjikan dokumen yang tidak ada di dalam
// tautan membuat orang mencari-carinya.
sama('tidak menyebut SoW', /\bsow\b|ketentuan kerja/i.test(tanpaNaskah), false);
sama('tetap mengajak mengisi pertanyaan', tanpaNaskah.includes('pertanyaan singkat'), true);
sama('tautannya tetap ada', tanpaNaskah.includes('https://rekrutmen.infarm.co.id/s/abc'), true);
sama('tanggal batas tetap ditulis', tanpaNaskah.includes('3 September 2026'), true);
sama('pengirimnya tetap jelas', tanpaNaskah.includes('Tim Rekrutmen Infarm'), true);
// Aturan lama yang tidak berubah: tidak menjanjikan tes. Menyetujui atau
// mengisi form belum berarti lolos, dan kalimat yang menyiratkan sebaliknya
// membuat penolakan sesudahnya terasa seperti janji yang ditarik.
sama('tetap tidak menjanjikan tes', /\btes\b|psikotes/i.test(tanpaNaskah), false);

// Bawaannya TETAP menyebut dokumennya — pemanggil lama tidak boleh berubah
// perilakunya hanya karena satu argumen baru ditambahkan.
//
// DIUBAH DENGAN SADAR 20 Oktober 2026: kalimatnya menyebut "ketentuan kerja
// (SoW)", bukan lagi "perjanjian awal kerja" — label baru dari HRD
// (docs/keputusan-alur-ui-2026-10.md bagian 4). Penguncinya tidak dilonggarkan:
// tetap wajib menyebut dokumennya, dan kata lama tidak boleh tertinggal di satu
// saluran sementara saluran lain sudah berganti.
{
  const bawaan = naskahScreeningWa({
    nama: 'Ainur',
    posisi: 'Data Analyst',
    tautan: 'https://rekrutmen.infarm.co.id/s/abc',
    berlakuSampai: '3 September 2026',
  });
  sama('tanpa argumen, tetap menyebut dokumennya: "ketentuan kerja (SoW)"', bawaan.includes('ketentuan kerja (SoW)'), true);
  sama('kata lama "perjanjian awal kerja" tidak tertinggal', /perjanjian/i.test(bawaan), false);
  sama('dengan SoW tetap tidak menjanjikan tes', /\btes\b|psikotes/i.test(bawaan), false);
}

// ============================================================
// NASKAH LINK PSIKOTES (29 Agustus 2026)
// ============================================================
//
// Ada sejak HRD meminta setiap tautan punya pilihan WhatsApp atau email. Yang
// dijaga di sini sama dengan naskah screening: pengirimnya jelas, tanggal batas
// ditulis terang-terangan, dan tautannya disebut hanya untuk orang itu.

console.log('\nNaskah link psikotes:');

const pesanTes = naskahTesWa({
  nama: 'Ainur',
  posisi: 'Data Analyst',
  tautan: 'https://rekrutmen.infarm.co.id/t/xyz',
});

sama('menyapa dengan namanya', pesanTes.startsWith('Halo Ainur,'), true);
sama('menyebut posisinya', pesanTes.includes('Data Analyst'), true);
sama('tautannya ada', pesanTes.includes('https://rekrutmen.infarm.co.id/t/xyz'), true);
sama('menyebut 24 jam', pesanTes.includes('Link berlaku sampai 24 jam ke depan'), true);
sama('pengirimnya jelas', pesanTes.includes('Tim Rekrutmen Infarm'), true);

/**
 * "24 JAM" DITULIS TETAP, berapa pun masa berlaku yang dipilih HRD.
 *
 * Keputusan HRD 7 September 2026, dikonfirmasi ulang setelah diangkat: tenggat
 * yang panjang membuat kandidat mengulur lalu mengerjakan tesnya terburu-buru
 * di hari terakhir — dan yang diukur Kraepelin serta CFIT justru terpengaruh
 * oleh itu.
 *
 * Yang dikunci di sini ARAH selisihnya. Naskah boleh menyebut tenggat yang
 * lebih PENDEK daripada sebenarnya — tautannya tetap hidup, jadi yang terlambat
 * masih bisa mengerjakan — tapi tidak pernah boleh menyebut yang lebih PANJANG,
 * karena itu yang membuat orang kehilangan tesnya. Karena itu naskahnya tidak
 * boleh menyebut lamanya dalam HARI sama sekali.
 */
sama('tidak pernah menyebut lamanya dalam hari', /\b\d+\s*hari\b/.test(pesanTes), false);

// Link tes semacam kunci: siapa pun yang memegangnya bisa mengerjakan tes atas
// nama orang lain. Kalimat itu HARUS ada — tanpa peringatan, tautannya
// diteruskan ke grup pencari kerja tanpa ada yang merasa melakukan kesalahan.
sama(
  'memperingatkan supaya tidak diteruskan',
  pesanTes.includes('tidak diteruskan kepada orang lain'),
  true,
);

// Tanpa nama, sapaannya tetap sopan dan tidak berbunyi "Halo null,".
sama(
  'tanpa nama tetap tersapa',
  naskahTesWa({
    nama: null,
    posisi: null,
    tautan: 'https://x/t/1',
  }).startsWith('Halo,'),
  true,
);

/**
 * NAMA TESNYA TIDAK BOLEH DISEBUT (7 September 2026).
 *
 * Dibuang atas permintaan HRD, dan kebetulan menutup satu kebocoran: yang dulu
 * disebut di situ `TestDefinition.name` — nama ASLINYA — sementara sejak
 * 4 September 2026 layar kandidat sengaja menyamarkannya jadi "Tes A" dan
 * "Tes Kerja A". Nama asli yang bocor lewat WhatsApp membuat penyamaran itu
 * tidak ada artinya: yang dicari orang justru "kunci jawaban PAPI Kostick".
 */
sama(
  'tidak menyebut nama tesnya sama sekali',
  naskahTesWa({
    nama: 'Ainur',
    posisi: null,
    tautan: 'https://x/t/1',
  }).includes('Tes yang dikerjakan'),
  false,
);

console.log('');

console.log('Template WA HRD (22 September 2026):');
// Sejak Lembar Kandidat (Oktober 2026) {{link_formulir}} WAJIB di WhatsApp undangan interview.
const baik = 'Halo {{nama}}, interview {{posisi}} pada {{tanggal}} pukul {{jam}} di {{lokasi}}. Formulir: {{link_formulir}} (sampai {{batas_formulir}}).';
sama('template lengkap boleh disimpan', periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T1', isi: baik }), []);
sama(
  'penanda salah ketik DITOLAK',
  periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T1', isi: 'Halo {{nama}}, {{tangal}} {{tanggal}} {{jam}}' }).some((m) => m.includes('{{tangal}}')),
  true,
);
sama(
  'tanpa {{tanggal}} & {{jam}} DITOLAK',
  periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T1', isi: 'Halo {{nama}}' }).some((m) => m.startsWith('Wajib memuat')),
  true,
);
sama(
  'kurung kurawal tidak berpasangan DITOLAK',
  periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T1', isi: '{{tanggal}} {{jam}} {{nama' }).length > 0,
  true,
);
sama('judul kosong DITOLAK', periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: ' ', isi: baik }).length, 1);
sama('jenis karangan DITOLAK', periksaTemplate({ jenis: 'LAIN', judul: 'T', isi: baik }).length, 1);
sama('spasi di dalam penanda diterima', periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: '{{ tanggal }} {{jam}} {{ link_formulir }}' }), []);
// K4 (22 Oktober 2026): pemeriksa yang SAMA dengan tiga jenis kiriman lain.
sama(
  'nama asli tes di template interview DITOLAK (K4)',
  periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: `${baik} Siapkan diri untuk tes Kraepelin.` }).some((m) =>
    m.includes('Nama asli tes'),
  ),
  true,
);
sama(
  'nama tes dari database ikut ditolak (K4)',
  periksaTemplate(
    { jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: `${baik} Ada Tes Logika Khusus juga.` },
    { namaTesTambahan: ['Tes Logika Khusus'] },
  ).some((m) => m.includes('Nama asli tes')),
  true,
);
sama(
  'interview: {{link}} bukan penanda yang sah (K4)',
  periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: `${baik} {{link}}` }).some((m) => m.includes('{{link}}')),
  true,
);
sama(
  'interview: {{sow}} ditolak (K4)',
  periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: `${baik} {{sow}}` }).some((m) => m.includes('{{sow}}')),
  true,
);
sama(
  'penanda interview = PENANDA_TEMPLATE (satu daftar, dua tempat)',
  [...penandaUntuk('UNDANGAN_INTERVIEW', 'WHATSAPP')].sort(),
  PENANDA_TEMPLATE.map((p) => p.kunci).sort(),
);
sama(
  'Lembar Kandidat: WA interview tanpa {{link_formulir}} DITOLAK (template lama)',
  periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: 'Halo {{nama}}, {{tanggal}} pukul {{jam}}.' }).some((m) =>
    m.includes('{{link_formulir}}'),
  ),
  true,
);
sama(
  'Lembar Kandidat: {{link_formulir}} ganda DITOLAK',
  periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: `${baik} {{link_formulir}}` }).some((m) =>
    m.includes('hanya boleh sekali'),
  ),
  true,
);
sama(
  'Lembar Kandidat: {{link_formulir}} bukan penanda email interview (tautannya di {{rincian}})',
  penandaUntuk('UNDANGAN_INTERVIEW', 'EMAIL').includes('link_formulir' as never),
  false,
);
sama(
  'Lembar Kandidat: {{link_formulir}} ditolak di undangan psikotes',
  periksaTemplateKiriman({ jenis: 'PSIKOTES', saluran: 'WHATSAPP', perihal: null, isi: 'Halo {{nama}} {{link}} {{link_formulir}}' }).tolak.some((m) =>
    m.includes('link_formulir'),
  ),
  true,
);
sama('isi kosong: SATU masalah, bukan dua', periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: '  ' }).length, 1);

// 28 Sep 2026 02.00 UTC = 09.00 WIB, Senin.
const mulai = new Date('2026-09-28T02:00:00Z');
sama('tanggal ditulis WIB', tanggalWib(mulai), 'Senin, 28 September 2026');
sama('jam 24 jam, titik bukan titik dua, tanpa jam berakhir', jamWib(mulai), '09.00 WIB – selesai');
sama('jam sore tetap 24 jam, bukan PM', jamWib(new Date('2026-09-28T06:30:00Z')), '13.30 WIB – selesai');
sama('pewawancara BUKAN penanda yang sah', periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: 'T', isi: '{{tanggal}} {{jam}} {{pewawancara}}' }).some((m) => m.includes('{{pewawancara}}')), true);
sama('lewat tengah malam UTC tetap hari WIB yang benar', tanggalWib(new Date('2026-09-27T18:30:00Z')), 'Senin, 28 September 2026');
const data = dataUndanganInterview({
  nama: 'Ainur',
  posisi: 'Data Analyst',
  mulai,
  lokasi: null,
  formulir: { link: 'https://x/s/1', sampai: new Date('2026-10-12T02:00:00Z') },
});
const hasil = isiTemplate(baik, data);
sama(
  'penanda terisi, lokasi kosong diganti kosong (tidak dikarang)',
  hasil.teks,
  'Halo Ainur, interview Data Analyst pada Senin, 28 September 2026 pukul 09.00 WIB – selesai di . Formulir: https://x/s/1 (sampai 12 Oktober 2026).',
);
sama(
  'Lembar Kandidat: tanpa formulir, {{link_formulir}} kosong DILAPORKAN (bukan dikarang)',
  isiTemplate(baik, dataUndanganInterview({ nama: 'A', posisi: 'B', mulai, lokasi: 'X' })).kosong,
  ['link_formulir', 'batas_formulir'],
);
sama('lokasi kosong dilaporkan', hasil.kosong, ['lokasi']);
console.log('');

// ----------------------------------------------------------------------
// Tautan SoW di lowongan + penanda {{sow}} (20 Oktober 2026)
//
// Tautan ini masuk ke pesan yang diklik kandidat dan tampil sebagai tautan di
// layar HRD. Yang bukan http/https harus ditolak — `javascript:` yang diklik
// di layar HRD berjalan di halaman yang sudah login.
// ----------------------------------------------------------------------
console.log('Tautan SoW & {{sow}}');
const DOC = 'https://docs.google.com/document/d/abc123/edit';
sama('kosong = tanpa SoW, SAH', bacaTautanSow('  '), { ok: true, nilai: null });
sama('null = tanpa SoW, SAH', bacaTautanSow(null), { ok: true, nilai: null });
sama('tautan Google Docs diterima apa adanya', bacaTautanSow(` ${DOC} `), { ok: true, nilai: DOC });
sama('tanpa awalan dilengkapi https://', bacaTautanSow('docs.google.com/document/d/abc123'), {
  ok: true,
  nilai: 'https://docs.google.com/document/d/abc123',
});
sama('javascript: DITOLAK', bacaTautanSow('javascript:alert(1)').ok, false);
sama('data: DITOLAK', bacaTautanSow('data:text/html,hai').ok, false);
sama('ftp:// DITOLAK', bacaTautanSow('ftp://docs.google.com/x').ok, false);
sama('dua tautan berspasi DITOLAK', bacaTautanSow(`${DOC} ${DOC}`).ok, false);
sama('kata tanpa domain DITOLAK', bacaTautanSow('sow-magang').ok, false);
sama('terlalu panjang DITOLAK', bacaTautanSow(`https://docs.google.com/${'a'.repeat(600)}`).ok, false);

const waSow = 'Halo {{nama}}, baca SoW berikut:\n{{sow}}\n\n{{pertanyaan}}';
sama(
  '{{sow}} sah di template prescreening WhatsApp',
  periksaTemplateKiriman({ jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', perihal: null, isi: waSow }).tolak,
  [],
);
for (const jenis of ['PRESCREENING', 'PSIKOTES', 'PENOLAKAN'] as const) {
  sama(
    `{{sow}} DITOLAK di template ${jenis}`,
    periksaTemplateKiriman({ jenis, saluran: 'WHATSAPP', perihal: null, isi: 'Halo {{nama}} {{link}} {{sow}}' }).tolak.some(
      (m) => m.includes('{{sow}}'),
    ),
    true,
  );
}
sama('memakaiSow mengenali penandanya', [memakaiSow(waSow), memakaiSow('Halo {{nama}}')], [true, false]);
sama('{{sow}} diisi tautan lowongan', isiTemplateKiriman('SoW: {{sow}}', { sow: DOC }).teks, `SoW: ${DOC}`);
// D4 (keputusan pemilik 18 November 2026): lowongan tanpa SoW → SELURUH baris
// yang memuat {{sow}} dibuang (beserta satu baris kosong berlebih), tidak dikarang.
const tanpaSow = isiTemplateKiriman('Halo.\n\nBaca SoW di sini: {{sow}}\n\nTerima kasih.', { sow: null });
sama('lowongan tanpa SoW: baris {{sow}} dibuang, tidak dikarang', tanpaSow.teks, 'Halo.\n\nTerima kasih.');
sama('lowongan tanpa SoW: tidak dilaporkan kosong (barisnya sudah tidak ada)', tanpaSow.kosong, []);
sama('lowongan ber-SoW: baris tetap utuh', isiTemplateKiriman('Baca SoW di sini: {{sow}}', { sow: DOC }).teks, `Baca SoW di sini: ${DOC}`);
sama(
  'contoh awal memakai {{sow}}, bukan tempat menempel tautan',
  [memakaiSow(CONTOH_PRESCREENING_WA), CONTOH_PRESCREENING_WA.includes('tempel tautan')],
  [true, false],
);
// Review HRD 1 Desember 2026 (#1): {{sow}} di barisnya sendiri diantar kalimat
// berakhir ":" di baris atasnya — tanpa SoW kalimat pengantar itu ikut dibuang.
const contohTanpaSow = isiTemplateKiriman(CONTOH_PRESCREENING_WA, { nama: 'Andi', posisi: 'Staf Gudang', pertanyaan: '1. Soal', sow: null }).teks;
sama(
  'contoh awal tanpa SoW: kalimat pengantar SoW ikut dibuang, kalimat lain di baris itu tetap',
  contohTanpaSow,
  'Halo Andi, ini Tim Rekrutmen Infarm.\n\nLamaran Anda untuk posisi Staf Gudang lolos seleksi berkas.\n\nLalu jawab pertanyaan di bawah ini dengan membalas pesan ini:\n\n1. Soal\n\nTerima kasih.',
);
sama('tanpa SoW: tidak ada sebutan SoW tersisa', /sow|ketentuan kerja/i.test(contohTanpaSow), false);
sama(
  'contoh awal DENGAN SoW tetap utuh',
  isiTemplateKiriman(CONTOH_PRESCREENING_WA, { nama: 'Andi', posisi: 'Staf Gudang', pertanyaan: '1. Soal', sow: DOC }).teks.includes(
    `mohon baca ketentuan kerja (SoW) berikut:\n${DOC}`,
  ),
  true,
);
sama(
  'baris pengantar yang hanya berisi pengantar ikut hilang seluruhnya',
  isiTemplateKiriman('Halo.\n\nBaca SoW berikut:\n{{sow}}\n\nTerima kasih.', { sow: null }).teks,
  'Halo.\n\nTerima kasih.',
);
sama(
  'baris atas tanpa titik dua tidak disentuh',
  isiTemplateKiriman('Halo.\nSalam hangat\n{{sow}}\n\nTerima kasih.', { sow: null }).teks,
  'Halo.\nSalam hangat\nTerima kasih.',
);
console.log('');

// T044: kontak HRD di halaman link mati (/t, /u, /s) — dari prisma/data/kontak-hrd.json.
console.log('Kontak HRD (T044)');
sama('kosong: tidak ada kalimat kontak', bacaKontakHrd({ email: '', whatsapp: '' }), { email: null, whatsapp: null });
sama('berkas cadangan kosong itu sah (kalimat netral)', masalahKontakHrd({ email: '', whatsapp: '' }), []);
sama('berkas cadangan diisi tapi tidak terbaca = masalah', masalahKontakHrd({ email: 'hrd infarm.co.id' }).length, 1);
sama('kosong → kandidat tanpa alamat & nomor (kalimat netral)', kontakUntukKandidat({ email: '', whatsapp: '0812-3456-7890' }), { email: null, whatsapp: null });
sama('terisi: nomor jadi tautan wa.me', bacaKontakHrd({ email: 'hrd@contoh.test', whatsapp: '0812-3456-7890' }).whatsapp?.tautan, 'https://wa.me/6281234567890');
sama('nomor tidak terbaca dianggap tidak ada', bacaKontakHrd({ email: 'hrd@contoh.test', whatsapp: '021 555 1234' }).whatsapp, null);
// Berkas CADANGAN di repo boleh kosong (25 Nov, sebelum rilis: alamat uji tidak boleh tampil);
// yang berlaku isian admin di Pengguna → Kontak tim rekrutmen. Isi yang ada harus terbaca.
const kontak = masalahKontakHrd();
sama(kontak.length > 0 ? kontak.join('; ') : 'berkas cadangan kontak HRD kosong atau terbaca', kontak, []);
sama('berkas repo: tidak ada alamat yang tampil ke kandidat', kontakUntukKandidat(KONTAK_BERKAS), { email: null, whatsapp: null });
sama('nomor dummy dikenali', kontakMasihDummy({ whatsapp: '0812-3456-7890' }).length, 1);
sama('nomor lain bukan dummy', kontakMasihDummy({ whatsapp: '0812-9999-0000' }).length, 0);
// 25 Nov 2026: sementara EMAIL SAJA ke kandidat; nomor contoh TIDAK PERNAH tampil.
sama('sementara email saja: WhatsApp tidak ditampilkan', TAMPILKAN_WHATSAPP, false);
sama('nomor contoh tidak pernah tampil ke kandidat', kontakUntukKandidat({ email: 'hrd@contoh.test', whatsapp: '0812-3456-7890' }), { email: 'hrd@contoh.test', whatsapp: null });
sama('berkas repo: yang tampil ke kandidat tanpa nomor', kontakUntukKandidat(KONTAK_BERKAS).whatsapp, null);
sama('kosong → kalimat netral tanpa alamat/nomor', /@|\d/.test(KALIMAT_TANPA_KONTAK), false);
sama('isian admin: kosong = dikosongkan', periksaEmailKontak('  '), { ok: true, email: null });
sama('isian admin: spasi tepi dibuang', periksaEmailKontak(' rekrutmen@infarm.co.id '), { ok: true, email: 'rekrutmen@infarm.co.id' });
sama('isian admin: tidak terbaca ditolak', periksaEmailKontak('rekrutmen infarm.co.id').ok, false);
sama('isian admin: dua alamat ditolak', periksaEmailKontak('a@infarm.co.id, b@infarm.co.id').ok, false);
// Nomor contoh di berkas hanya PERINGATAN kalau WhatsApp memang ditampilkan.
if (TAMPILKAN_WHATSAPP) for (const w of kontakMasihDummy()) console.log(`  !!   PERINGATAN RILIS: ${w}`);
else if (kontakMasihDummy().length > 0) console.log('  info nomor contoh di berkas cadangan tidak ditampilkan (sementara email saja)');
console.log('');

// T05 (23 November 2026): "Nomor sama dengan …" — nomor dinormalkan bacaNomor(), orang yang sama tidak dihitung.
console.log('Nomor sama (T05)');
sama('08… = +62… = 62… setelah dinormalkan', [kunciNomor('0813-2222-0002'), kunciNomor('+62 813 2222 0002'), kunciNomor('6281322220002')], ['6281322220002', '6281322220002', '6281322220002']);
sama('nomor tidak terbaca tidak dibandingkan', kunciNomor('021 555 1234'), null);
{
  const budi = { id: 'b', nama: 'Budi', email: 'budi@contoh.test', nomor: '0813-2222-0002' };
  const dedi = { id: 'd', nama: 'Dedi', email: 'dedi@contoh.test', nomor: '+6281322220002' };
  const budi2 = { id: 'b2', nama: 'Budi', email: ' BUDI@contoh.test ', nomor: '081322220002' };
  const eka = { id: 'e', nama: 'Eka', email: null, nomor: '0813 2222 0002' };
  const lain = { id: 'x', nama: 'Lain', email: 'x@contoh.test', nomor: '0812-0000-1111' };
  const p = petaNomorSama([budi, dedi, lain], [budi, dedi, budi2, lain]);
  sama('Budi bertanda: nomornya sama dengan Dedi', p.b?.teks, 'Nomor sama dengan Dedi');
  sama('Dedi bertanda: Budi disebut SATU kali (dua lamaran, satu email)', p.d?.teks, 'Nomor sama dengan Budi');
  sama('nomor lain tidak bertanda', p.x, undefined);
  sama('orang yang sama (email sama, beda huruf besar & spasi) tidak dihitung', petaNomorSama([budi], [budi, budi2]).b, undefined);
  sama('dirinya sendiri tidak dihitung', petaNomorSama([budi], [budi]).b, undefined);
  sama('lebih dari satu orang: "dan N lainnya"', petaNomorSama([budi], [budi, dedi, eka]).b?.teks, 'Nomor sama dengan Dedi dan 1 lainnya');
  sama('tanpa email dianggap orang lain', petaNomorSama([eka], [eka, budi]).e?.teks, 'Nomor sama dengan Budi');
  sama('keterangan menyuruh memastikan nomor', p.b?.judul.endsWith('Pastikan nomornya benar sebelum mengirim WhatsApp.'), true);
}
console.log('');

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;

// Review lanjutan 2 Desember 2026 (#4): satu rumus "x/y dibuka" untuk jendela dan bilah.
{
  const b = (kirimanId: string | null, dibukaPada: string | null, alasan: string | null) => ({ kirimanId, dibukaPada, alasan });
  sama('antrean 2, satu dibuka = 1/2', hitungAntrean([b('a', '2026-12-02T03:34:00Z', null), b('b', null, null)]), { dibuka: 1, total: 2 });
  sama('butir dilewati tidak dihitung', hitungAntrean([b('a', null, 'Nomor tidak terbaca.'), b('b', null, null)]), { dibuka: 0, total: 1 });
  sama('butir tanpa kiriman tidak dihitung', hitungAntrean([b(null, null, null)]), { dibuka: 0, total: 0 });
  const kepala = readFileSync('src/app/hrd/lamaran/BagianKepala.tsx', 'utf8');
  const jendela = readFileSync('src/app/hrd/_ui/JendelaKirim.tsx', 'utf8');
  sama('bilah & jendela antrean memakai hitungAntrean()', kepala.includes('hitungAntrean(antreanTab.butir)') && jendela.includes('hitungAntrean(antrean.butir)'), true);
  console.log(`(#4 antrean) ${lolos} lolos, ${gagal} gagal.`);
  if (gagal > 0) process.exitCode = 1;
}
import { readFileSync } from 'node:fs';
import { hitungAntrean } from '../src/lib/antrean-tab';
