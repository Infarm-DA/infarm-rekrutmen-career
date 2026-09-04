/**
 * Menguji aturan pengiriman hasil tes ke user departemen pengguna.
 *
 *   npm run cek:hasil-user
 *
 * Tanpa database dan tanpa .env — `src/lib/hasil-user.ts` fungsi murni.
 *
 * Yang paling penting dikunci di sini:
 *
 *   1. Isinya KUMULATIF. Kiriman kedua di tahap tes teknis ikut memuat
 *      psikotes — bukan karena dijahit tangan, melainkan karena halamannya
 *      membaca apa yang ada sekarang.
 *   2. Bagian yang KOSONG tidak ikut. Halaman dengan judul "Jawaban ujian
 *      tulis" tanpa satu jawaban pun membuat pembacanya mengira ujiannya sudah
 *      dikerjakan tapi hasilnya hilang.
 *   3. Keadaan tautan DIHITUNG, bukan disimpan — dan keputusan orang (dicabut)
 *      menang atas lewatnya waktu (kedaluwarsa).
 *   4. Peringatan ipsatif menyebut pengecualian IQ CFIT. User adalah pembaca
 *      yang paling mungkin menjajarkan dua kandidat.
 */

import {
  PERINGATAN_IPSATIF,
  bagianBaru,
  bagianTersedia,
  bolehKirimHasil,
  HARI_BAWAAN,
  keadaanTautan,
  LABEL_BAGIAN,
  MAX_HARI,
  MIN_HARI,
  periksaHari,
  tautanMasihHidup,
  type BagianHasil,
} from '../src/lib/hasil-user';

let lolos = 0;
let gagal = 0;

function sama(nama: string, dapat: unknown, harusnya: unknown) {
  const a = JSON.stringify(dapat);
  const b = JSON.stringify(harusnya);
  if (a === b) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama} -> dapat ${a}, harusnya ${b}`);
  }
}

function benar(nama: string, nilai: boolean, keterangan = '') {
  if (nilai) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama}${keterangan ? ` — ${keterangan}` : ''}`);
  }
}

const SATU_TES = [{ kode: 'DISC', nama: 'Tes DISC' }];

console.log('\n== Bagian yang tersedia: yang kosong TIDAK ikut ==');
{
  sama('belum ada apa-apa', bagianTersedia({ hasilTes: [], ujianDijawab: false }), []);
  sama(
    'psikotes saja',
    bagianTersedia({ hasilTes: SATU_TES, ujianDijawab: false }),
    ['PSIKOTES'],
  );
  sama('ujian saja', bagianTersedia({ hasilTes: [], ujianDijawab: true }), ['UJIAN']);
  sama(
    'keduanya, urut psikotes dulu',
    bagianTersedia({ hasilTes: SATU_TES, ujianDijawab: true }),
    ['PSIKOTES', 'UJIAN'],
  );
}

console.log('\n== Boleh kirim atau tidak ==');
{
  const kosong = bolehKirimHasil({ hasilTes: [], ujianDijawab: false });
  benar('tidak ada apa-apa: ditolak', !kosong.boleh);
  benar(
    'alasannya menyebut keduanya',
    !kosong.boleh && kosong.alasan.includes('ujian tulisnya belum dijawab'),
  );

  const ada = bolehKirimHasil({ hasilTes: SATU_TES, ujianDijawab: false });
  benar('psikotes saja sudah boleh', ada.boleh);
  sama('bagiannya ikut dikembalikan', ada.boleh ? ada.bagian : null, ['PSIKOTES']);

  /**
   * Tahapnya TIDAK jadi syarat. HRD boleh mengirim kapan pun ada hasilnya —
   * yang menentukan isi suratnya apa yang sudah ada, bukan tab tempat
   * kandidatnya kebetulan berada.
   */
  benar(
    'ujian saja juga boleh, tanpa menunggu psikotes',
    bolehKirimHasil({ hasilTes: [], ujianDijawab: true }).boleh,
  );
}

console.log('\n== KUMULATIF: kiriman kedua ikut memuat yang pertama ==');
{
  /**
   * Inilah aturan HRD 4 September 2026. Yang diuji di sini: apa yang disebut
   * BARU, karena isinya sendiri selalu seluruh yang tersedia.
   */
  const semua: BagianHasil[] = ['PSIKOTES', 'UJIAN'];

  sama('kiriman pertama: semuanya baru', bagianBaru(['PSIKOTES'], []), ['PSIKOTES']);
  sama('kiriman kedua: hanya ujian yang baru', bagianBaru(semua, ['PSIKOTES']), ['UJIAN']);
  sama('tidak ada yang baru', bagianBaru(['PSIKOTES'], ['PSIKOTES']), []);
  sama('sudah dikirim lebih banyak dari yang ada sekarang', bagianBaru(['PSIKOTES'], semua), []);

  /**
   * Yang dikirim tetap SELURUHNYA, bukan cuma yang baru — itu dijamin oleh
   * `bagianTersedia()`, bukan oleh `bagianBaru()`. Diuji terang-terangan supaya
   * tidak ada yang "mengoptimalkan" halamannya jadi hanya menampilkan yang baru.
   */
  sama(
    'isi tautan tetap seluruh yang tersedia',
    bagianTersedia({ hasilTes: SATU_TES, ujianDijawab: true }),
    semua,
  );
}

console.log('\n== Masa berlaku ==');
{
  sama('bawaan 30 hari', HARI_BAWAAN, 30);
  benar('bawaan ada di dalam rentangnya', HARI_BAWAAN >= MIN_HARI && HARI_BAWAAN <= MAX_HARI);
  sama('batas bawah diterima', periksaHari(MIN_HARI), null);
  sama('batas atas diterima', periksaHari(MAX_HARI), null);
  benar('nol ditolak', periksaHari(0) !== null);
  benar('lebih dari batas ditolak', periksaHari(MAX_HARI + 1) !== null);
  benar('pecahan ditolak', periksaHari(7.5) !== null);

  /**
   * Lebih panjang daripada tautan screening (7 hari), dan itu disengaja: tautan
   * ini dibuka berkali-kali — sebelum wawancara, sesudahnya, dan lagi saat
   * keputusan diambil.
   */
  benar('lebih panjang daripada tautan screening', HARI_BAWAAN > 7);
}

console.log('\n== Keadaan tautan: dihitung, bukan disimpan ==');
{
  const sekarang = new Date('2026-09-04T10:00:00+07:00');
  const besok = new Date('2026-09-05T10:00:00+07:00');
  const kemarin = new Date('2026-09-03T10:00:00+07:00');

  sama('belum ada tautannya', keadaanTautan(null, sekarang), 'BELUM');
  sama(
    'terkirim, belum dibuka',
    keadaanTautan({ expiresAt: besok, revokedAt: null, firstAccessAt: null }, sekarang),
    'TERKIRIM_BELUM_DIBUKA',
  );
  sama(
    'sudah dibuka',
    keadaanTautan({ expiresAt: besok, revokedAt: null, firstAccessAt: kemarin }, sekarang),
    'DIBUKA',
  );
  sama(
    'kedaluwarsa',
    keadaanTautan({ expiresAt: kemarin, revokedAt: null, firstAccessAt: null }, sekarang),
    'KEDALUWARSA',
  );

  /** Keputusan orang menang atas lewatnya waktu. */
  sama(
    'dicabut menang atas kedaluwarsa',
    keadaanTautan({ expiresAt: kemarin, revokedAt: kemarin, firstAccessAt: null }, sekarang),
    'DICABUT',
  );
  sama(
    'dicabut walau masih berlaku',
    keadaanTautan({ expiresAt: besok, revokedAt: sekarang, firstAccessAt: null }, sekarang),
    'DICABUT',
  );

  /** Tepat pada detik kedaluwarsanya sudah mati — batasnya inklusif ke bawah. */
  sama(
    'tepat pada batasnya sudah mati',
    keadaanTautan({ expiresAt: sekarang, revokedAt: null, firstAccessAt: null }, sekarang),
    'KEDALUWARSA',
  );
}

console.log('\n== Gerbang halaman user ==');
{
  const sekarang = new Date('2026-09-04T10:00:00+07:00');
  const besok = new Date('2026-09-05T10:00:00+07:00');
  const kemarin = new Date('2026-09-03T10:00:00+07:00');

  benar('belum ada tautannya: ditolak', !tautanMasihHidup(null, sekarang));
  benar(
    'masih berlaku: boleh',
    tautanMasihHidup({ expiresAt: besok, revokedAt: null, firstAccessAt: null }, sekarang),
  );
  benar(
    'sudah dibuka & masih berlaku: boleh',
    tautanMasihHidup({ expiresAt: besok, revokedAt: null, firstAccessAt: kemarin }, sekarang),
  );
  benar(
    'kedaluwarsa: ditolak',
    !tautanMasihHidup({ expiresAt: kemarin, revokedAt: null, firstAccessAt: null }, sekarang),
  );
  benar(
    'dicabut: ditolak walau belum kedaluwarsa',
    !tautanMasihHidup({ expiresAt: besok, revokedAt: sekarang, firstAccessAt: null }, sekarang),
  );
}

console.log('\n== Peringatan ipsatif ==');
{
  benar('menyebut ketiga tes ipsatif', ['DISC', 'Belbin', 'PAPI'].every((t) => PERINGATAN_IPSATIF.includes(t)));
  benar('menyebut kata ipsatif', PERINGATAN_IPSATIF.includes('ipsatif'));

  /**
   * Pengecualian CFIT WAJIB disebut. Menyamakan keduanya membuat yang satu
   * berhenti dipakai semestinya dan yang lain dipakai untuk hal yang tidak bisa
   * ditanggungnya.
   */
  benar('menyebut pengecualian CFIT', PERINGATAN_IPSATIF.includes('CFIT'));
  benar('menyebut IQ', PERINGATAN_IPSATIF.includes('IQ'));
  benar(
    'melarang menjajarkan kandidat',
    PERINGATAN_IPSATIF.toLowerCase().includes('bukan antar kandidat'),
  );
}

console.log('\n== Sebutan bagian ==');
{
  sama('psikotes', LABEL_BAGIAN.PSIKOTES, 'Hasil psikotes');
  sama('ujian', LABEL_BAGIAN.UJIAN, 'Jawaban ujian tulis');
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
