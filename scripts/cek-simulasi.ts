/**
 * Menguji aturan soal di halaman Simulasi psikotes.
 *
 *   npm run cek:simulasi
 *
 * Tanpa database dan tanpa .env — `src/lib/simulasi-soal.ts` fungsi murni.
 *
 * Yang paling penting dikunci di sini, dan urutannya memang urutan bahayanya:
 *
 *   1. **Sesi KANDIDAT tidak pernah dipotong.** Kandidat yang mengerjakan 5
 *      dari 90 blok PAPI menghasilkan profil yang tampak sah padahal tidak
 *      diturunkan dari tesnya, dan tidak ada satu error pun yang muncul.
 *   2. **Kraepelin tidak ikut dipotong** walau sesinya simulasi. Ketiga
 *      angkanya saling mengikat (130 soal, 8 menit, 31 penanda); memotongnya
 *      memperlihatkan tes yang tidak pernah dialami siapa pun.
 *   3. **CFIT diganti, bukan dipotong** — dan gantinya bank soal contoh yang
 *      tidak punya kunci jawaban.
 */

import {
  BATAS_SOAL_SIMULASI,
  batasiSoalSimulasi,
  dipotongDiSimulasi,
  GANTI_DI_SIMULASI,
  KODE_CFIT_CONTOH,
  KODE_CONTOH,
  kodeUntukSimulasi,
} from '../src/lib/simulasi-soal';

let lolos = 0;
let gagal = 0;

function benar(nama: string, syarat: boolean) {
  if (syarat) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama}`);
  }
}

/** Daftar soal tiruan; isinya tidak penting, cuma banyaknya. */
const soal = (n: number) => Array.from({ length: n }, (_, i) => ({ nomor: i + 1 }));

console.log('\nSesi kandidat TIDAK pernah dipotong\n');
{
  for (const kode of ['DISC', 'PAPI', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT']) {
    const penuh = soal(90);
    benar(
      `${kode}: kandidat tetap menerima 90 soal`,
      batasiSoalSimulasi(false, kode, penuh).length === 90,
    );
  }
  /**
   * Daftar yang sama, bukan salinan — jalur kandidat tidak boleh membayar
   * apa pun untuk fitur yang bukan miliknya.
   */
  const penuh = soal(90);
  benar('daftarnya tidak disalin untuk kandidat', batasiSoalSimulasi(false, 'DISC', penuh) === penuh);
}

console.log('\nSimulasi: DISC, PAPI, dan Belbin dipotong 5\n');
{
  benar('batasnya lima', BATAS_SOAL_SIMULASI === 5);
  for (const kode of ['DISC', 'PAPI', 'BELBIN']) {
    benar(`${kode}: 90 soal jadi 5`, batasiSoalSimulasi(true, kode, soal(90)).length === 5);
    benar(`${kode}: ditandai dipotong`, dipotongDiSimulasi(kode));
  }
  /**
   * Bank soal yang lebih pendek dari batasnya TIDAK dipanjangkan jadi lima.
   * `slice` memang sudah begitu; yang dikunci di sini supaya penggantinya nanti
   * tidak memakai `Array(5)`.
   */
  benar('bank soal 3 tetap 3', batasiSoalSimulasi(true, 'DISC', soal(3)).length === 3);
  benar('bank soal kosong tetap kosong', batasiSoalSimulasi(true, 'DISC', soal(0)).length === 0);
  /** Yang diambil soal PERTAMA, bukan acak — video instruksi harus bisa diulang. */
  const dipotong = batasiSoalSimulasi(true, 'PAPI', soal(90));
  benar('yang diambil lima soal pertama', dipotong[0].nomor === 1 && dipotong[4].nomor === 5);
}

console.log('\nKraepelin & CFIT TIDAK dipotong\n');
{
  benar(
    'KRAEPELIN_KOTAK utuh di simulasi',
    batasiSoalSimulasi(true, 'KRAEPELIN_KOTAK', soal(130)).length === 130,
  );
  benar('KRAEPELIN_KOTAK tidak ditandai dipotong', !dipotongDiSimulasi('KRAEPELIN_KOTAK'));
  benar('KRAEPELIN (bentuk kolom) utuh', batasiSoalSimulasi(true, 'KRAEPELIN', soal(60)).length === 60);
  /**
   * CFIT tidak dipotong karena ia DIGANTI — dan bank soal penggantinya sendiri
   * juga tidak boleh dipotong: tiap bagian cuma punya beberapa contoh, dan
   * memotongnya bisa menghabiskan seluruh contoh bagian tiga dan empat.
   */
  benar('CFIT tidak dipotong', batasiSoalSimulasi(true, 'CFIT', soal(50)).length === 50);
  benar(
    'CFIT_CONTOH tidak dipotong',
    batasiSoalSimulasi(true, KODE_CFIT_CONTOH, soal(11)).length === 11,
  );
}

console.log('\nCFIT diganti bank soal contohnya\n');
{
  benar('CFIT -> CFIT_CONTOH', kodeUntukSimulasi('CFIT') === KODE_CFIT_CONTOH);
  benar('kode lain tidak diganti', kodeUntukSimulasi('DISC') === 'DISC');
  benar('CFIT_CONTOH terdaftar sebagai bank soal contoh', KODE_CONTOH.includes(KODE_CFIT_CONTOH));
  /**
   * Setiap kode pengganti WAJIB terdaftar di `KODE_CONTOH`. Daftar itulah yang
   * dipakai importer tes asli untuk menghindari menimpanya, dan yang dipakai
   * route gambar memilih foldernya. Pengganti yang tidak terdaftar berarti soal
   * aslinya yang terbaca di layar simulasi — persis yang hendak dicegah.
   */
  for (const [asli, ganti] of Object.entries(GANTI_DI_SIMULASI)) {
    benar(`pengganti ${asli} terdaftar di KODE_CONTOH`, KODE_CONTOH.includes(ganti));
    benar(`${asli} sendiri BUKAN bank soal contoh`, !KODE_CONTOH.includes(asli));
  }
}

console.log('\nBank soal contoh tidak pernah jadi tes sungguhan\n');
{
  /**
   * Tidak ada kode contoh yang boleh ikut dipotong: keduanya aturan yang
   * berlaku di layar yang sama, dan yang bertabrakan di sini menghasilkan
   * simulasi CFIT berisi lima gambar dari empat bagian yang berbeda.
   */
  for (const kode of KODE_CONTOH) {
    benar(`${kode} tidak ikut dipotong`, !dipotongDiSimulasi(kode));
  }
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
