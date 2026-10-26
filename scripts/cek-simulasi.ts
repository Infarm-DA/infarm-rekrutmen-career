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

import { readFileSync } from 'node:fs';
import {
  batasiSoalSimulasi,
  batasSoalSimulasi,
  dipotongDiSimulasi,
  DURASI_SIMULASI_DETIK,
  GANTI_DI_SIMULASI,
  KODE_CFIT_CONTOH,
  KODE_CONTOH,
  kodeUntukSimulasi,
  periksaKodeSimulasi,
  simulasiKedaluwarsa,
  simulasiRekamVideo,
  UMUR_SIMULASI_JAM,
} from '../src/lib/simulasi-soal';
import { periksaNyalakan, tolakUbahAktif } from '../src/lib/tes-aktif';
import {
  butirDiscTanpaRumus,
  butirNormaBerbedaBerkas,
  normaDiubahLewatLayar,
  butirNormaTakTerbaca,
  butirTafsirKosong,
  butirTangan,
  butirTes,
  LEBAR_MIN_GAMBAR_CFIT,
  polaDiscTanpaRumus,
  tafsirKosong,
} from '../src/lib/kelengkapan-psikotes';
import { nilaiTakDitemukan } from '../src/lib/norma-cakupan';
import { toLookup } from '../src/lib/scoring/norm-lookup';
import { interpretasiKraepelin } from '../src/lib/kraepelin-interpretasi';
import { bacaKategoriCfit } from '../src/lib/cfit-kategori';
import { bandNormaBerkas, normaBerkas } from './_norma-berkas';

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
  for (const kode of ['DISC', 'PAPI', 'BELBIN']) {
    benar(`${kode}: batasnya lima`, batasSoalSimulasi(kode) === 5);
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

console.log('\nKraepelin dipotong 20\n');
{
  /**
   * Dua puluh, bukan lima: yang diperagakan di Kraepelin bukan bentuk soalnya
   * — kotak angkanya seragam — melainkan ritmenya (menjawab dan menekan
   * PINDAH), dan lima soal habis sebelum ritme itu terbentuk.
   */
  benar('KRAEPELIN_KOTAK: batasnya dua puluh', batasSoalSimulasi('KRAEPELIN_KOTAK') === 20);
  benar(
    'KRAEPELIN_KOTAK: 130 soal jadi 20',
    batasiSoalSimulasi(true, 'KRAEPELIN_KOTAK', soal(130)).length === 20,
  );
  benar('KRAEPELIN_KOTAK: ditandai dipotong', dipotongDiSimulasi('KRAEPELIN_KOTAK'));
  /**
   * Kandidat tetap mengerjakan 130. Ini pemeriksaan yang paling penting di
   * seluruh berkas: 130 soal, 8 menit, dan 31 penanda saling mengikat, dan
   * memotongnya untuk kandidat membuat skala Kecepatan salah tanpa satu pun
   * error.
   */
  benar(
    'KANDIDAT tetap 130 soal',
    batasiSoalSimulasi(false, 'KRAEPELIN_KOTAK', soal(130)).length === 130,
  );
  /** Bentuk KOLOM tidak didaftarkan — ia tidak aktif, dan tempo per kolomnya lain. */
  benar('KRAEPELIN (bentuk kolom) tidak dipotong', batasSoalSimulasi('KRAEPELIN') === null);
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

console.log('\nDua mode: sama persis dan rekam video\n');
{
  /**
   * Mode dibaca dari batas waktu attempt, bukan kolom. Yang paling penting
   * dikunci: KANDIDAT tidak pernah terbaca rekam video, apa pun batas waktunya —
   * kalau terbaca, soalnya dipotong dan waktunya berhenti tanpa satu pun error.
   */
  benar(
    'kandidat dengan batas 30 hari tetap BUKAN rekam video',
    !simulasiRekamVideo(false, DURASI_SIMULASI_DETIK),
  );
  benar('kandidat biasa bukan rekam video', !simulasiRekamVideo(false, 480));
  benar('simulasi sama persis (batas kandidat) bukan rekam video', !simulasiRekamVideo(true, 480));
  benar('simulasi CFIT sama persis (45 menit) bukan rekam video', !simulasiRekamVideo(true, 2700));
  benar('simulasi dengan batas 30 hari = rekam video', simulasiRekamVideo(true, DURASI_SIMULASI_DETIK));
  benar(
    'batas yang kelak dinaikkan tetap terbaca rekam video',
    simulasiRekamVideo(true, DURASI_SIMULASI_DETIK * 2),
  );
  /**
   * Batas tes kandidat terpanjang harus jauh di bawah penandanya. Kalau suatu
   * hari ada tes kandidat sepanjang 30 hari, simulasi sama persis untuknya
   * akan terbaca rekam video.
   */
  benar('penandanya jauh di atas lamanya tes mana pun (≥ 1 hari)', DURASI_SIMULASI_DETIK >= 86400);

  /** Mode sama persis: soal TIDAK dipotong — `batasiSoalSimulasi` menerima `false`. */
  const penuh = soal(90);
  benar(
    'sama persis: PAPI tetap 90 soal',
    batasiSoalSimulasi(simulasiRekamVideo(true, 480), 'PAPI', penuh).length === 90,
  );
  benar(
    'rekam video: PAPI dipotong 5',
    batasiSoalSimulasi(simulasiRekamVideo(true, DURASI_SIMULASI_DETIK), 'PAPI', penuh).length === 5,
  );

  benar('sama persis: CFIT asli boleh', periksaKodeSimulasi('SAMA_PERSIS', ['CFIT', 'DISC']) === null);
  benar(
    'sama persis: soal contoh DITOLAK',
    periksaKodeSimulasi('SAMA_PERSIS', [KODE_CFIT_CONTOH]) !== null,
  );
  benar(
    'rekam video: soal contoh boleh',
    periksaKodeSimulasi('REKAM_VIDEO', [KODE_CFIT_CONTOH, 'PAPI']) === null,
  );
  benar('rekam video: CFIT asli DITOLAK', periksaKodeSimulasi('REKAM_VIDEO', ['CFIT']) !== null);
  benar(
    'kedua mode: tes biasa boleh',
    periksaKodeSimulasi('SAMA_PERSIS', ['KRAEPELIN_KOTAK']) === null &&
      periksaKodeSimulasi('REKAM_VIDEO', ['KRAEPELIN_KOTAK']) === null,
  );
}

console.log('\nSaklar aktif tes di Psikotes → Tes (Tahap H4)\n');
{
  benar('bank soal CONTOH tidak bisa dinyalakan', tolakUbahAktif(KODE_CFIT_CONTOH) !== null);
  benar('tes biasa boleh diubah', tolakUbahAktif('DISC') === null);
  const siap = {
    nama: 'Tes Kraepelin',
    jumlahSoal: 130,
    adaEngine: true,
    namaKembarAktif: [],
    scoringMethod: 'KRAEPELIN_GRID_ACCURACY',
    formulaVersion: 'v3',
  };
  benar('siap → boleh dinyalakan', periksaNyalakan(siap).length === 0);
  benar(
    'dua bentuk Kraepelin aktif bersamaan DITOLAK',
    periksaNyalakan({ ...siap, namaKembarAktif: ['KRAEPELIN'] }).some((m) => m.includes('KRAEPELIN')),
  );
  benar('bank soal kosong ditolak', periksaNyalakan({ ...siap, jumlahSoal: 0 }).length === 1);
  benar('engine belum ada ditolak', periksaNyalakan({ ...siap, adaEngine: false }).length === 1);
}

console.log('\nKelengkapan: dihitung dari data, bukan dikarang (Tahap H4)\n');
{
  const dasar = {
    kode: 'BELBIN',
    nama: 'Tes Belbin',
    jumlahSoal: 7,
    adaEngine: true,
    jumlahNorma: 0,
    jumlahNormaAktif: 0,
    kategori: 0,
    kategoriTanpaDeskripsi: 0,
  };
  benar('tanpa tabel norma sama sekali BUKAN kekurangan (Belbin ipsatif)', butirTes(dasar).length === 0);
  benar(
    'ada norma tapi tak satu pun aktif → dicatat',
    butirTes({ ...dasar, jumlahNorma: 2 }).some((b) => b.ringkas === 'tidak ada norma aktif'),
  );
  benar(
    'deskripsi kategori kosong dihitung',
    butirTes({ ...dasar, jumlahNorma: 1, jumlahNormaAktif: 1, kategori: 20, kategoriTanpaDeskripsi: 3 })[0]
      ?.ringkas === '3 deskripsi kosong',
  );

  benar('sasaran lebar gambar 1.500 piksel (penanda Bank soal; bukan butir panel sejak K-P1)', LEBAR_MIN_GAMBAR_CFIT === 1500);
  const isiPanel = readFileSync('src/app/hrd/tes/IsiTes.tsx', 'utf8');
  benar('K-P1: lebar gambar CFIT tidak lagi dibaca panel', !isiPanel.includes('lebarGambarCfit') && !isiPanel.includes('butirGambarCfit'));

  const tangan = butirTangan();
  benar('berkas tulis tangan terbaca, semuanya bertanda TANGAN', tangan.every((b) => b.asal === 'TANGAN'));
  benar('K-P2: tidak ada butir tulis tangan Kraepelin', !tangan.some((b) => b.kode === 'KRAEPELIN_KOTAK'));
  benar('butir DISC "dua kombinasi" kini dihitung, bukan tulis tangan', !tangan.some((b) => b.kode === 'DISC'));
  benar('butir tulis tangan yang bentuknya keliru dibuang', butirTangan({ butir: [{ kode: 'X' }, 5] }).length === 0);
  benar('berkas tanpa daftar → kosong, bukan error', butirTangan({}).length === 0);
}

console.log('\nKelengkapan: norma tak terbaca, kalimat tafsir kosong, DISC tanpa rumus (22 Okt 2026)\n');
{
  benar('norma terbaca seluruhnya → tanpa butir', butirNormaTakTerbaca('PAPI', 'Tes PAPI', []) === null);
  const tak = butirNormaTakTerbaca('PAPI', 'Tes PAPI', ['A|MAIN@0', 'A|MAIN@1']);
  benar('nilai tak terbaca → butir menyebut jumlah & contohnya', tak?.ringkas === 'norma tidak terbaca' && Boolean(tak?.teks.includes('2 nilai')));

  // Pemeriksa yang dipakai panel = pemeriksa cek:norma; norma berkas keempatnya bersih.
  for (const kode of ['PAPI', 'DISC', 'KRAEPELIN', 'CFIT'] as const) {
    benar(`norma berkas ${kode} terbaca seluruhnya`, nilaiTakDitemukan(normaBerkas(kode), bandNormaBerkas(kode), kode === 'DISC').salah.length === 0);
  }
  // Bentuk kerusakan 11 Agustus–22 Oktober 2026: pencari yang menolak baris tanpa kategori.
  const papi = bandNormaBerkas('PAPI');
  const asli = toLookup({ id: 'x', code: 'x', name: 'x', version: 1, bands: papi });
  const pencariLama = { ...asli, resolveCategory: (...a: Parameters<typeof asli.resolveCategory>) => { const r = asli.resolveCategory(...a); return r?.category ? r : null; } };
  benar(
    'pencari yang menolak baris tanpa kategori (bug PAPI lama) tertangkap',
    nilaiTakDitemukan(pencariLama, papi, false).salah.length === 200,
  );

  const rujukan = (d: string, isi = true) => ({ dimension: d, name: isi ? d : '', description: isi ? 'ada' : null, strengths: isi ? ['a'] : [], weaknesses: isi ? ['b'] : [] });
  benar('PAPI lengkap → tanpa masalah', tafsirKosong({ dimensi: { soal: ['A', 'N'], rujukan: [rujukan('A'), rujukan('N')], wajib: ['nama', 'keterangan'] } }).length === 0);
  benar('dimensi bank soal tanpa rujukan tertangkap', tafsirKosong({ dimensi: { soal: ['A', 'N'], rujukan: [rujukan('A')], wajib: ['nama'] } })[0]?.includes('(N)') === true);
  benar('Belbin tanpa kekurangan tertangkap', tafsirKosong({ dimensi: { soal: ['PL'], rujukan: [{ ...rujukan('PL'), weaknesses: [] }], wajib: ['kekuatan', 'kelemahan'] } }).some((m) => m.includes('kekurangan')));
  benar('rumus DISC tanpa profil tertangkap', tafsirKosong({ profil: { rumus: [1, 2], rujukan: [{ profileNumber: 1, personality: 'X', description: 'Y' }] } })[0]?.includes('No 2') === true);
  benar('profil tanpa deskripsi tertangkap', tafsirKosong({ profil: { rumus: [1], rujukan: [{ profileNumber: 1, personality: 'X', description: '' }] } }).length === 1);
  benar('Kraepelin 49 kombinasi berkas lengkap', tafsirKosong({ kombinasi: { maks: 7, ada: (k, c) => Boolean(interpretasiKraepelin(k, c)?.judul.trim()) } }).length === 0);
  benar('kombinasi yang hilang tertangkap', tafsirKosong({ kombinasi: { maks: 7, ada: (k, c) => !(k === 3 && c === 5) } })[0]?.includes('3×5') === true);
  const iqBerkas = bandNormaBerkas('CFIT').map((b) => ({ iq: b.normedScore, iqTeks: b.normedScore === null ? b.label : null }));
  benar('setiap hasil tabel IQ berkas punya kategori', tafsirKosong({ kategoriIq: { hasil: iqBerkas, ada: (h) => Boolean(bacaKategoriCfit(h)?.kategori) } }).length === 0);
  benar('butir tafsir kosong hanya kalau ada masalah', butirTafsirKosong('PAPI', 'Tes PAPI', []) === null && butirTafsirKosong('PAPI', 'Tes PAPI', ['x'])?.ringkas === 'kalimat tafsir kosong');

  const dasarN = { kode: 'PAPI', nama: 'Tes PAPI', versi: 3, sidikAktif: 'aaa', sidikBerkas: 'bbb' };
  const impor = butirNormaBerbedaBerkas({ ...dasarN, asal: null });
  benar('impor lama (asal kosong) ≠ berkas → MERAH (keadaan PAPI produksi 22 Okt)', impor?.nada === 'merah' && impor.ringkas === 'norma ≠ berkas repo');
  benar('impor terminal (BERKAS_REPO) ≠ berkas → merah', butirNormaBerbedaBerkas({ ...dasarN, asal: 'BERKAS_REPO' })?.nada === 'merah');
  benar('unggah di layar ≠ berkas → BUKAN butir (disebut siapa & kapan)', butirNormaBerbedaBerkas({ ...dasarN, asal: 'UNGGAH' }) === null && normaDiubahLewatLayar('UNGGAH'));
  benar('ubah sel di layar ≠ berkas → BUKAN butir', butirNormaBerbedaBerkas({ ...dasarN, asal: 'UBAH_SEL' }) === null && normaDiubahLewatLayar('UBAH_SEL'));
  benar('sama dengan berkas → tanpa butir', butirNormaBerbedaBerkas({ ...dasarN, asal: null, sidikBerkas: 'aaa' }) === null);
  benar('berkas tak terbaca di server → tidak dinilai, bukan ditebak', butirNormaBerbedaBerkas({ ...dasarN, asal: null, sidikBerkas: null }) === null);
  benar('impor berkas bukan "lewat layar"', !normaDiubahLewatLayar(null) && !normaDiubahLewatLayar('BERKAS_REPO'));
  const cfg = readFileSync('next.config.mjs', 'utf8');
  const blok = cfg.slice(cfg.indexOf("'/hrd/psikotes': ["), cfg.indexOf('],', cfg.indexOf("'/hrd/psikotes': [")));
  benar('berkas norma disertakan untuk /hrd/psikotes (sidik terbaca di produksi)', ['papi-norms.csv', 'disc-norms-conversion.csv', 'disc-norms-line3.csv', 'kraepelin-norma.csv', 'cfit-norma.csv'].every((b) => blok.includes(b)));

  const aturan = JSON.parse(readFileSync('prisma/data/disc-profile-rules.json', 'utf8')).rules as { signs: Record<string, string> }[];
  const pola = polaDiscTanpaRumus(aturan);
  benar('40 rumus HRD: tepat dua pola tanpa rumus (audit 22 Okt: terbukti bisa terjadi)', pola.length === 2 && pola.includes('D+ I+ S+ C+') && pola.includes('D− I− S− C−'));
  // 26 Oktober 2026: lencananya menyebut POLANYA juga, dan menaut ke tab
  // Aturan profil tepat di bagiannya.
  const bDisc = butirDiscTanpaRumus('DISC', 'Tes DISC', pola);
  benar(
    'butir DISC menyebut jumlah DAN polanya',
    bDisc?.ringkas === '2 kombinasi belum ada aturannya: D− I− S− C− · D+ I+ S+ C+',
  );
  benar('butir DISC menaut ke "Belum ada aturan"', bDisc?.benahi === '/hrd/psikotes/norma/disc?tab=aturan&saring=tanpa-aturan#tanpa-aturan');
  const lengkap = [...aturan, { signs: { D: '>0', I: '>0', S: '>0', C: '>0' } }, { signs: { D: '<=0', I: '<=0', S: '<=0', C: '<=0' } }];
  benar('kalau psikolog melengkapi kedua pola → butirnya hilang sendiri', butirDiscTanpaRumus('DISC', 'Tes DISC', polaDiscTanpaRumus(lengkap)) === null);
}

console.log('\nPenghapusan otomatis simulasi (24 jam setelah terakhir dipakai):');
{
  const kini = new Date(Date.UTC(2026, 9, 21, 12, 0, 0));
  const jamLalu = (j: number) => new Date(kini.getTime() - j * 3600 * 1000);
  benar('umurnya 24 jam (keputusan HRD)', UMUR_SIMULASI_JAM === 24);
  benar('dibuat 25 jam lalu, tak pernah dipakai → dihapus', simulasiKedaluwarsa([jamLalu(25), null], kini));
  benar('dibuat 23 jam lalu → tetap', !simulasiKedaluwarsa([jamLalu(23)], kini));
  benar('dibuat 3 hari lalu, dijawab 2 jam lalu (rekam video berjalan) → tetap', !simulasiKedaluwarsa([jamLalu(72), jamLalu(2)], kini));
  benar('jejak terakhir 24 jam + sedikit → dihapus', simulasiKedaluwarsa([jamLalu(24.01)], kini));
  benar('tanpa satu jejak pun → tidak dihapus', !simulasiKedaluwarsa([null, undefined], kini));
  const rute = readFileSync('src/lib/simulasi.ts', 'utf8');
  benar('penghapus sesi simulasi bersyarat simulasi: true di perintah hapusnya', rute.includes('deleteMany({ where: { id: sessionId, simulasi: true } })'));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
