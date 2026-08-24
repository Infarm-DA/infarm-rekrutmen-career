/**
 * Menguji pembacaan penanda susunan naskah — TANPA database.
 *
 *   npm run cek:naskah
 *
 * Yang dijaga di sini bukan kerapian tampilan, melainkan dua hal yang kalau
 * rusak tidak memunculkan error sama sekali:
 *
 *  1. Naskah TANPA penanda harus terbaca persis seperti sebelum penanda ada.
 *     Naskah yang sudah terbit dibekukan dan tidak bisa disunting lagi — kalau
 *     pembacaannya berubah, tampilan yang dibaca kandidat ikut berubah di
 *     belakang HRD yang menerbitkannya.
 *  2. Penanda yang menggantung dibiarkan apa adanya. Naskah hukum memakai `*)`
 *     dan `nama_lengkap`; kalau ikut dimakan, tulisan HRD hilang diam-diam.
 */

import {
  bacaNaskah,
  bacaPotongan,
  bacaRataBaris,
  naskahPolos,
  penandaRata,
  ubahGaya,
  ubahRata,
  type PotonganNaskah,
  type RataNaskah,
} from '../src/lib/naskah-format';

let lolos = 0;
let gagal = 0;

function uji(nama: string, benar: boolean, keterangan?: string) {
  if (benar) {
    lolos += 1;
  } else {
    gagal += 1;
    console.log(`  GAGAL  ${nama}${keterangan ? ` — ${keterangan}` : ''}`);
  }
}

function sama(nama: string, dapat: unknown, harus: unknown) {
  const a = JSON.stringify(dapat);
  const b = JSON.stringify(harus);
  uji(nama, a === b, a === b ? undefined : `dapat ${a}, harusnya ${b}`);
}

/** Bentuk ringkas satu potongan: "teks" polos, "*teks*" miring, "**teks**" tebal. */
function ringkas(p: PotonganNaskah): string {
  const t = p.tebal ? '**' : '';
  const m = p.miring ? '/' : '';
  return `${t}${m}${p.teks}${m}${t}`;
}

function ringkasBaris(baris: string): string {
  return bacaPotongan(baris).map(ringkas).join('|');
}

console.log('\nPerataan baris');
{
  const kasus: Array<[string, RataNaskah, string]> = [
    ['Pasal 1', 'KIRI', 'Pasal 1'],
    ['::tengah:: Judul', 'TENGAH', 'Judul'],
    ['::kanan:: Jakarta', 'KANAN', 'Jakarta'],
    ['::rata:: Paragraf', 'RATA', 'Paragraf'],
    ['::kiri:: Kembali', 'KIRI', 'Kembali'],
    // Tanpa spasi sesudah penanda — tetap terbaca.
    ['::tengah::Judul', 'TENGAH', 'Judul'],
    // SATU spasi yang dimakan, sisanya jorokan yang disengaja.
    ['::kiri::   Pasal 1', 'KIRI', '  Pasal 1'],
    // Penanda di tengah baris BUKAN penanda.
    ['Lihat ::tengah:: itu', 'KIRI', 'Lihat ::tengah:: itu'],
    // Kata yang bukan penanda perataan.
    ['::atas:: Salah', 'KIRI', '::atas:: Salah'],
    // Huruf besar tidak diterima — penandanya dipasang tombol, bukan diketik.
    ['::Tengah:: Judul', 'KIRI', '::Tengah:: Judul'],
  ];
  for (const [masuk, rata, sisa] of kasus) {
    const h = bacaRataBaris(masuk);
    sama(`bacaRataBaris(${JSON.stringify(masuk)})`, h, { rata, sisa });
  }

  sama('penandaRata KIRI kosong', penandaRata('KIRI'), '');
  sama('penandaRata TENGAH', penandaRata('TENGAH'), '::tengah:: ');
  sama('penandaRata RATA', penandaRata('RATA'), '::rata:: ');
}

console.log('\nTebal & miring');
{
  sama('polos', ringkasBaris('Halo dunia'), 'Halo dunia');
  sama('tebal di tengah', ringkasBaris('Halo **dunia** ya'), 'Halo |**dunia**| ya');
  sama('miring di tengah', ringkasBaris('Halo _dunia_ ya'), 'Halo |/dunia/| ya');
  sama('tebal seluruh baris', ringkasBaris('**Halo dunia**'), '**Halo dunia**');
  sama(
    'tebal + miring bersarang',
    ringkasBaris('**tebal _dan miring_**'),
    '**tebal **|**/dan miring/**',
  );
  sama('dua tebal terpisah', ringkasBaris('**a** dan **b**'), '**a**| dan |**b**');

  // --- yang menggantung: HARUS apa adanya ---
  sama('bintang catatan kaki', ringkasBaris('Gaji pokok *) belum termasuk'), 'Gaji pokok *) belum termasuk');
  sama('tebal menggantung', ringkasBaris('Nilai **penting yang lupa ditutup'), 'Nilai **penting yang lupa ditutup');
  sama('garis bawah dalam kata', ringkasBaris('Isi nama_lengkap di sini'), 'Isi nama_lengkap di sini');
  sama('garis bawah menggantung', ringkasBaris('Tanda tangan _ di atas'), 'Tanda tangan _ di atas');
  sama('garis bawah isian panjang', ringkasBaris('Nama: ______'), 'Nama: ______');
  sama('miring tidak menyeberang baris', ringkasBaris('_dibuka di sini'), '_dibuka di sini');
  sama('kurung sebelum miring', ringkasBaris('(_miring_)'), '(|/miring/|)');
  sama('miring diikuti titik', ringkasBaris('kata _miring_.'), 'kata |/miring/|.');
}

console.log('\nNaskah utuh');
{
  const naskah = ['::tengah:: **PERJANJIAN AWAL**', '', 'Pasal 1', '::rata:: Isi _panjang_ di sini.'].join(
    '\n',
  );
  const baris = bacaNaskah(naskah);

  sama('jumlah baris', baris.length, 4);
  sama('baris kosong dipertahankan', baris[1], { rata: 'KIRI', isi: [] });
  sama('rata judul', baris[0].rata, 'TENGAH');
  sama('judul tebal', baris[0].isi, [{ teks: 'PERJANJIAN AWAL', tebal: true, miring: false }]);
  sama('rata paragraf', baris[3].rata, 'RATA');

  sama(
    'naskahPolos membuang seluruh penanda',
    naskahPolos(naskah),
    ['PERJANJIAN AWAL', '', 'Pasal 1', 'Isi panjang di sini.'].join('\n'),
  );

  // Naskah lama tanpa satu penanda pun harus lewat tanpa berubah sedikit pun.
  const lama = 'Baris satu\n\n  Baris menjorok\nBaris *) dengan bintang\nnama_lengkap';
  sama('naskah lama tidak berubah', naskahPolos(lama), lama);
  uji('naskah lama semua rata kiri', bacaNaskah(lama).every((b) => b.rata === 'KIRI'));

  sama('CRLF ikut dirapikan', bacaNaskah('a\r\nb').length, 2);
}

console.log('\nTombol perataan');
{
  // Sorotan kosong di baris kedua.
  const t = 'satu\ndua\ntiga';
  const h = ubahRata(t, 5, 5, 'TENGAH');
  sama('pasang tengah pada satu baris', h.teks, 'satu\n::tengah:: dua\ntiga');

  // Menekan lagi -> lepas ke kiri.
  const lepas = ubahRata(h.teks, h.mulai, h.selesai, 'TENGAH');
  sama('tekan lagi -> kembali ke kiri', lepas.teks, 'satu\ndua\ntiga');

  // Ganti ke perataan lain -> menimpa, bukan menumpuk.
  const ganti = ubahRata(h.teks, h.mulai, h.selesai, 'KANAN');
  sama('ganti perataan tidak menumpuk', ganti.teks, 'satu\n::kanan:: dua\ntiga');

  // Sorotan yang menyentuh tiga baris.
  const tiga = ubahRata('satu\ndua\ntiga', 0, 13, 'RATA');
  sama(
    'sorotan tiga baris kena semua',
    tiga.teks,
    '::rata:: satu\n::rata:: dua\n::rata:: tiga',
  );

  // Semua sudah rata -> menekan melepas semuanya.
  const semua = ubahRata(tiga.teks, 0, tiga.teks.length, 'RATA');
  sama('semua sudah rata -> lepas semua', semua.teks, 'satu\ndua\ntiga');

  // Baris pertama, sorotan di awal berkas.
  const awal = ubahRata('satu\ndua', 0, 0, 'KANAN');
  sama('baris pertama', awal.teks, '::kanan:: satu\ndua');
}

console.log('\nTombol tebal & miring');
{
  // Sorotan biasa.
  const a = ubahGaya('Halo dunia', 5, 10, '**');
  sama('pasang tebal', a.teks, 'Halo **dunia**');
  sama('sorotan tetap di katanya', [a.mulai, a.selesai], [7, 12]);

  // Menekan lagi dengan sorotan yang sama -> lepas.
  const b = ubahGaya(a.teks, a.mulai, a.selesai, '**');
  sama('tekan lagi -> lepas', b.teks, 'Halo dunia');
  sama('sorotan kembali', [b.mulai, b.selesai], [5, 10]);

  // Sorotan yang MEMUAT penandanya.
  const c = ubahGaya('Halo **dunia**', 5, 14, '**');
  sama('sorotan memuat penanda -> lepas', c.teks, 'Halo dunia');

  // Sorotan kosong -> sisipkan sepasang, kursor di tengah.
  const d = ubahGaya('Halo ', 5, 5, '_');
  sama('sorotan kosong menyisipkan pasangan', d.teks, 'Halo __');
  sama('kursor di tengah pasangan', [d.mulai, d.selesai], [6, 6]);

  // Miring.
  const e = ubahGaya('Halo dunia', 5, 10, '_');
  sama('pasang miring', e.teks, 'Halo _dunia_');

  // Yang dipasang tombol harus terbaca lagi oleh pembacanya — kalau tidak,
  // HRD menekan tombol dan tidak terjadi apa-apa di pratinjau.
  sama('hasil tombol tebal terbaca', ringkasBaris(a.teks), 'Halo |**dunia**');
  sama('hasil tombol miring terbaca', ringkasBaris(e.teks), 'Halo |/dunia/');
}

console.log(`\n${lolos} lolos, ${gagal} gagal.\n`);
if (gagal > 0) process.exit(1);
