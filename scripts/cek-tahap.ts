/**
 * Memeriksa pembacaan tahap corong rekrutmen — TANPA database, tanpa .env.
 *
 *   npm run cek:tahap
 *
 * Kenapa ini perlu padahal tidak ada test runner: `tahapRekrutmen()` adalah
 * satu-satunya tempat yang menentukan angka corong. Kalau urutan pembacaannya
 * keliru, tidak ada yang gagal dan tidak ada yang error — hanya laporan yang
 * salah, dan salahnya berupa angka yang tetap masuk akal kalau dilihat sekilas.
 *
 * Yang paling dijaga di sini adalah ARAH pembacaan. Kandidat yang sudah masuk
 * kerja tetap punya sesi berstatus COMPLETED dan keputusan INTERVIEW; kalau
 * dibaca dari tahap awal ke tahap akhir, ia akan berhenti di "test selesai" dan
 * tidak pernah terhitung bergabung.
 */

import {
  tahapKandidat,
  tahapMenungguHrd,
  tahapRekrutmen,
  tahapSudahSelesai,
  type ScreeningUntukTahap,
  type SesiUntukTahap,
  tabMenungguHrd,
  tabMenungguKandidat,
  tahapLamaran,
  type LamaranUntukTab,
  type TabLamaran,
  type Tahap,
} from '../src/lib/tahap';
import { tabLamaranLabel } from '../src/lib/labels';

let lolos = 0;
let gagal = 0;

function periksa(judul: string, sesi: SesiUntukTahap, harusnya: Tahap) {
  const dapat = tahapRekrutmen(sesi);
  if (dapat === harusnya) {
    lolos += 1;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal += 1;
    console.log(`  ✗ ${judul}\n      harusnya ${harusnya}, dapat ${dapat}`);
  }
}

/** Sesi yang sudah selesai dikerjakan dan diputuskan lanjut interview. */
function dasar(over: Partial<SesiUntukTahap> = {}): SesiUntukTahap {
  return {
    status: 'COMPLETED',
    hiringDecision: 'INTERVIEW',
    attempts: [{ status: 'SUBMITTED' }],
    progress: null,
    ...over,
  };
}

function maju(over: Partial<NonNullable<SesiUntukTahap['progress']>>) {
  return dasar({
    progress: {
      interviewOutcome: null,
      offerStatus: null,
      onboardingStatus: null,
      ...over,
    },
  });
}

console.log('=== Tahap corong rekrutmen ===\n');

console.log('Sebelum keputusan:');
periksa(
  'link baru, belum disentuh',
  { status: 'PENDING', hiringDecision: null, attempts: [{ status: 'NOT_STARTED' }], progress: null },
  'BELUM_MULAI',
);
periksa(
  'satu test sedang dikerjakan',
  { status: 'IN_PROGRESS', hiringDecision: null, attempts: [{ status: 'IN_PROGRESS' }], progress: null },
  'TEST_BERJALAN',
);
periksa(
  'test selesai, belum diputuskan',
  { status: 'COMPLETED', hiringDecision: null, attempts: [{ status: 'SUBMITTED' }], progress: null },
  'TEST_SELESAI',
);
periksa(
  'link kedaluwarsa sebelum dikerjakan',
  { status: 'EXPIRED', hiringDecision: null, attempts: [{ status: 'NOT_STARTED' }], progress: null },
  'KEDALUWARSA',
);
periksa(
  'sesi dibatalkan HRD',
  { status: 'CANCELLED', hiringDecision: null, attempts: [{ status: 'NOT_STARTED' }], progress: null },
  'DIBATALKAN',
);

console.log('\nSetelah keputusan test:');
periksa('diputuskan lanjut interview', dasar(), 'INTERVIEW');
periksa('tidak lolos test', dasar({ hiringDecision: 'REJECTED' }), 'GAGAL_TEST');
periksa('disimpan sebagai cadangan', dasar({ hiringDecision: 'RESERVE' }), 'CADANGAN');

console.log('\nSetelah wawancara:');
periksa('lolos, penawaran belum disiapkan', maju({ interviewOutcome: 'PASSED' }), 'INTERVIEW');
periksa('perlu putaran kedua', maju({ interviewOutcome: 'NEXT_ROUND' }), 'INTERVIEW_ULANG');
periksa('tidak lolos wawancara', maju({ interviewOutcome: 'FAILED' }), 'GAGAL_INTERVIEW');
periksa('tidak hadir wawancara', maju({ interviewOutcome: 'NO_SHOW' }), 'MANGKIR_INTERVIEW');

console.log('\nPenawaran:');
periksa(
  'penawaran sedang disiapkan',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'PREPARED' }),
  'PENAWARAN',
);
periksa(
  'penawaran sudah dikirim',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'SENT' }),
  'PENAWARAN',
);
periksa(
  'penawaran diterima',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED' }),
  'DITERIMA',
);
periksa(
  'penawaran ditolak kandidat',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'DECLINED' }),
  'PENAWARAN_DITOLAK',
);
periksa(
  'penawaran ditarik perusahaan',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'WITHDRAWN' }),
  'PENAWARAN_DITARIK',
);

console.log('\nMasuk kerja:');
periksa(
  'tanggal masuk disepakati',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'SCHEDULED' }),
  'DITERIMA',
);
periksa(
  'sudah bergabung',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'JOINED' }),
  'BERGABUNG',
);
periksa(
  'tidak masuk di hari pertama',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'NO_SHOW' }),
  'BATAL_MASUK',
);
periksa(
  'batal sebelum masuk',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'CANCELLED' }),
  'BATAL_MASUK',
);

// Inilah yang paling mudah rusak diam-diam. Sesi orang yang sudah bekerja
// TETAP berstatus COMPLETED dan keputusannya TETAP INTERVIEW — kalau
// pembacaannya dibalik arah, ia berhenti di "test selesai".
console.log('\nArah pembacaan (paling rawan):');
periksa(
  'sudah bergabung, tapi linknya kedaluwarsa',
  {
    status: 'EXPIRED',
    hiringDecision: 'INTERVIEW',
    attempts: [{ status: 'SUBMITTED' }],
    progress: {
      interviewOutcome: 'PASSED',
      offerStatus: 'ACCEPTED',
      onboardingStatus: 'JOINED',
    },
  },
  'BERGABUNG',
);
periksa(
  'sudah bergabung, sesinya sempat dibatalkan',
  {
    status: 'CANCELLED',
    hiringDecision: 'INTERVIEW',
    attempts: [{ status: 'SUBMITTED' }],
    progress: {
      interviewOutcome: 'PASSED',
      offerStatus: 'ACCEPTED',
      onboardingStatus: 'JOINED',
    },
  },
  'BERGABUNG',
);
periksa(
  'menolak penawaran, statusnya tetap COMPLETED',
  maju({ interviewOutcome: 'PASSED', offerStatus: 'DECLINED' }),
  'PENAWARAN_DITOLAK',
);

console.log('\nPenanda keluar dari proses:');
const seharusnyaSelesai: Tahap[] = [
  'BERGABUNG',
  'BATAL_MASUK',
  'PENAWARAN_DITOLAK',
  'PENAWARAN_DITARIK',
  'GAGAL_INTERVIEW',
  'MANGKIR_INTERVIEW',
  'GAGAL_TEST',
  'KEDALUWARSA',
  'DIBATALKAN',
];
const seharusnyaBerjalan: Tahap[] = [
  'BELUM_MULAI',
  'TEST_BERJALAN',
  'TEST_SELESAI',
  'CADANGAN',
  'INTERVIEW',
  'INTERVIEW_ULANG',
  'PENAWARAN',
  'DITERIMA',
];

for (const t of seharusnyaSelesai) {
  if (tahapSudahSelesai(t)) {
    lolos += 1;
  } else {
    gagal += 1;
    console.log(`  ✗ ${t} seharusnya terhitung sudah selesai`);
  }
}
for (const t of seharusnyaBerjalan) {
  if (!tahapSudahSelesai(t)) {
    lolos += 1;
  } else {
    gagal += 1;
    console.log(`  ✗ ${t} seharusnya terhitung masih berjalan`);
  }
}
console.log(`  ${gagal === 0 ? '✓' : '·'} ${seharusnyaSelesai.length + seharusnyaBerjalan.length} tahap tergolong benar`);


/** Pembanding untuk nilai benar/salah, bukan tahap. */
function sesuai(judul: string, dapat: unknown, harusnya: unknown) {
  if (dapat === harusnya) {
    lolos += 1;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal += 1;
    console.log(`  ✗ ${judul}
      harusnya ${harusnya}, dapat ${dapat}`);
  }
}

// ============================================================
// SEBELUM SESI TES: SCREENING LEWAT WHATSAPP
// ============================================================
//
// Enam tahap yang mengisi lubang antara "lamaran masuk" dan "link tes dibuat".
// Sebelum ada ini, kandidat yang sudah dikirimi tautan tapi belum menjawab tidak
// muncul di mana pun — dan yang hilang di antara dua tahap tidak menimbulkan
// error, hanya orang yang tidak pernah ditagih siapa pun.

console.log('\n=== Tahap screening (sebelum sesi tes) ===\n');

const KEMARIN_S = new Date('2026-08-19T10:00:00Z');
const SEKARANG_S = new Date('2026-08-20T10:00:00Z');
const BESOK_S = new Date('2026-08-21T10:00:00Z');

function scr(over: Partial<ScreeningUntukTahap> = {}): ScreeningUntukTahap {
  return { status: 'MENUNGGU', expiresAt: BESOK_S, hasilTinjauan: null, ...over };
}

function periksaKandidat(
  judul: string,
  input: { screening: ScreeningUntukTahap | null; sesi: SesiUntukTahap | null },
  harusnya: Tahap | null,
) {
  const dapat = tahapKandidat(input, SEKARANG_S);
  if (dapat === harusnya) {
    lolos += 1;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal += 1;
    console.log(`  ✗ ${judul}\n      harusnya ${harusnya}, dapat ${dapat}`);
  }
}

periksaKandidat('belum ada tautan maupun sesi', { screening: null, sesi: null }, null);
periksaKandidat(
  'tautan terkirim, belum dijawab',
  { screening: scr(), sesi: null },
  'MENUNGGU_PERSETUJUAN',
);
periksaKandidat(
  'sudah menyetujui, belum ditinjau',
  { screening: scr({ status: 'SETUJU' }), sesi: null },
  'MENUNGGU_TINJAUAN',
);
periksaKandidat(
  'menyatakan tidak bersedia',
  { screening: scr({ status: 'TIDAK_BERSEDIA' }), sesi: null },
  'TIDAK_BERSEDIA',
);
periksaKandidat(
  'ditinjau: lanjut, link tes belum dibuat',
  { screening: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }), sesi: null },
  'LOLOS_SCREENING',
);
periksaKandidat(
  'ditinjau: cadangan',
  { screening: scr({ status: 'SETUJU', hasilTinjauan: 'CADANGAN' }), sesi: null },
  'CADANGAN',
);
periksaKandidat(
  'ditinjau: tidak lolos',
  { screening: scr({ status: 'SETUJU', hasilTinjauan: 'TIDAK_LOLOS' }), sesi: null },
  'GAGAL_SCREENING',
);
periksaKandidat(
  'tautan habis masa berlakunya tanpa dijawab',
  { screening: scr({ expiresAt: KEMARIN_S }), sesi: null },
  'SCREENING_KEDALUWARSA',
);

// Batasnya inklusif ke arah mati, sama seperti bukaTautan() memperlakukannya.
periksaKandidat(
  'batas tepat pada detik ini sudah mati',
  { screening: scr({ expiresAt: SEKARANG_S }), sesi: null },
  'SCREENING_KEDALUWARSA',
);

console.log('\nArah pembacaan — yang paling jauh menang:');

// Jawaban yang sudah masuk tidak hilang karena masa berlaku tautannya lewat.
periksaKandidat(
  'sudah dijawab MENANG atas kedaluwarsa',
  { screening: scr({ status: 'SETUJU', expiresAt: KEMARIN_S }), sesi: null },
  'MENUNGGU_TINJAUAN',
);
periksaKandidat(
  'tidak bersedia juga menang atas kedaluwarsa',
  { screening: scr({ status: 'TIDAK_BERSEDIA', expiresAt: KEMARIN_S }), sesi: null },
  'TIDAK_BERSEDIA',
);
// Keputusan HRD lebih jauh daripada jawaban kandidat.
periksaKandidat(
  'keputusan HRD menang atas status jawaban',
  { screening: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT', expiresAt: KEMARIN_S }), sesi: null },
  'LOLOS_SCREENING',
);

// Sesi tes lebih jauh dari tahap screening apa pun. Kalau tidak begitu, kandidat
// yang sedang mengerjakan tes akan tampil sebagai "menunggu tinjauan" selamanya.
console.log('\nSesi tes menang atas seluruh tahap screening:');
periksaKandidat(
  'sedang mengerjakan tes, tautan screening masih menunggu',
  {
    screening: scr(),
    sesi: { status: 'IN_PROGRESS', hiringDecision: null, attempts: [{ status: 'IN_PROGRESS' }], progress: null },
  },
  'TEST_BERJALAN',
);
periksaKandidat(
  'sudah bergabung, tautan screening kedaluwarsa',
  {
    screening: scr({ expiresAt: KEMARIN_S }),
    sesi: {
      status: 'COMPLETED',
      hiringDecision: 'INTERVIEW',
      attempts: [{ status: 'SUBMITTED' }],
      progress: { interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'JOINED' },
    },
  },
  'BERGABUNG',
);
periksaKandidat(
  'link tes dibuat tanpa tautan screening sama sekali',
  {
    screening: null,
    sesi: { status: 'PENDING', hiringDecision: null, attempts: [{ status: 'NOT_STARTED' }], progress: null },
  },
  'BELUM_MULAI',
);

console.log('\nSiapa yang ditunggu:');
sesuai('menunggu tinjauan = bola di tangan HRD', tahapMenungguHrd('MENUNGGU_TINJAUAN'), true);
sesuai('lolos screening, link belum dibuat = HRD', tahapMenungguHrd('LOLOS_SCREENING'), true);
sesuai('tes selesai = HRD', tahapMenungguHrd('TEST_SELESAI'), true);
sesuai('menunggu persetujuan = kandidat, bukan HRD', tahapMenungguHrd('MENUNGGU_PERSETUJUAN'), false);
sesuai('sedang tes = kandidat', tahapMenungguHrd('TEST_BERJALAN'), false);
sesuai('sudah bergabung = tidak ada yang ditunggu', tahapMenungguHrd('BERGABUNG'), false);

console.log('\nTahap screening yang menutup proses:');
sesuai('tidak bersedia = selesai', tahapSudahSelesai('TIDAK_BERSEDIA'), true);
sesuai('gugur setelah screening = selesai', tahapSudahSelesai('GAGAL_SCREENING'), true);
sesuai('tautan kedaluwarsa = selesai', tahapSudahSelesai('SCREENING_KEDALUWARSA'), true);
sesuai('menunggu persetujuan = MASIH berjalan', tahapSudahSelesai('MENUNGGU_PERSETUJUAN'), false);
sesuai('menunggu tinjauan = MASIH berjalan', tahapSudahSelesai('MENUNGGU_TINJAUAN'), false);
sesuai('lolos screening = MASIH berjalan', tahapSudahSelesai('LOLOS_SCREENING'), false);


// ============================================================
// SATU LAMARAN ADA DI TAB MANA
// ============================================================
//
// Yang paling dijaga di sini: **satu lamaran hanya boleh masuk satu tab.** Kalau
// satu orang bisa muncul di dua tempat, jumlah di tab tidak bisa dijumlahkan
// lagi, dan HRD yang mengerjakan tab satu per satu akan menemukan orang yang
// sama dua kali — lalu berhenti memercayai angkanya. Tidak ada error yang muncul
// saat itu terjadi.

console.log('\n=== Tab halaman lamaran ===\n');

function lam(over: Partial<LamaranUntukTab> = {}): LamaranUntukTab {
  return { status: 'NEW', screening: null, sesi: null, ...over };
}

function periksaTab(judul: string, l: LamaranUntukTab, harusnya: TabLamaran) {
  const dapat = tahapLamaran(l, SEKARANG_S);
  if (dapat === harusnya) {
    lolos += 1;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal += 1;
    console.log(`  ✗ ${judul}\n      harusnya ${harusnya}, dapat ${dapat}`);
  }
}

const sesiBelumMulai: SesiUntukTahap = {
  status: 'PENDING',
  hiringDecision: null,
  attempts: [{ status: 'NOT_STARTED' }],
  progress: null,
};

console.log('Sebelum ada tautan maupun sesi:');
periksaTab('baru masuk', lam(), 'BELUM_SCREENING');
periksaTab('diputuskan lolos CV', lam({ status: 'LOLOS_CV' }), 'LOLOS_CV');
periksaTab('ditunda', lam({ status: 'ON_HOLD' }), 'TUNDA');
periksaTab('tidak lolos', lam({ status: 'IGNORED' }), 'TIDAK_LOLOS');

console.log('\nTahap screening:');
periksaTab(
  'tautan dikirim, belum dijawab',
  lam({ status: 'LOLOS_CV', screening: scr() }),
  'DIKIRIM_WA',
);
periksaTab(
  'form masuk, belum ditinjau',
  lam({ status: 'LOLOS_CV', screening: scr({ status: 'SETUJU' }) }),
  'FORM_MASUK',
);
periksaTab(
  'ditinjau lanjut, link tes belum dibuat',
  lam({ status: 'LOLOS_CV', screening: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }) }),
  'SIAP_TES',
);
periksaTab(
  'ditinjau cadangan',
  lam({ status: 'LOLOS_CV', screening: scr({ status: 'SETUJU', hasilTinjauan: 'CADANGAN' }) }),
  'CADANGAN',
);

console.log('\nSemua yang menutup proses ditampung jadi satu:');
for (const [judul, l] of [
  ['kandidat tidak bersedia', lam({ screening: scr({ status: 'TIDAK_BERSEDIA' }) })],
  [
    'gugur setelah form screening',
    lam({ screening: scr({ status: 'SETUJU', hasilTinjauan: 'TIDAK_LOLOS' }) }),
  ],
  ['tautan screening kedaluwarsa', lam({ screening: scr({ expiresAt: KEMARIN_S }) })],
  [
    'gugur setelah tes',
    lam({
      status: 'LINKED',
      sesi: { ...sesiBelumMulai, status: 'COMPLETED', hiringDecision: 'REJECTED' },
    }),
  ],
  [
    'link tes kedaluwarsa',
    lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, status: 'EXPIRED' } }),
  ],
] as const) {
  periksaTab(judul, l, 'TIDAK_LOLOS');
}

console.log('\nTahap tes dan sesudahnya:');
periksaTab(
  'link dibuat, belum dikerjakan',
  lam({ status: 'LINKED', sesi: sesiBelumMulai }),
  'DIKIRIM_TES',
);
periksaTab(
  'sedang mengerjakan',
  lam({
    status: 'LINKED',
    sesi: { ...sesiBelumMulai, status: 'IN_PROGRESS', attempts: [{ status: 'IN_PROGRESS' }] },
  }),
  'DIKIRIM_TES',
);
periksaTab(
  'tes selesai, hasil belum ditinjau',
  lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, status: 'COMPLETED' } }),
  'TES_SELESAI',
);
// Kalau yang sudah masuk tahap interview tetap dihitung "tes selesai", tab itu
// berhenti berarti "menunggu HRD meninjau hasil" dan isinya menumpuk selamanya.
periksaTab(
  'sudah lanjut interview',
  lam({
    status: 'LINKED',
    sesi: { ...sesiBelumMulai, status: 'COMPLETED', hiringDecision: 'INTERVIEW' },
  }),
  'SETELAH_TES',
);
periksaTab(
  'sudah bergabung',
  lam({
    status: 'LINKED',
    sesi: {
      ...sesiBelumMulai,
      status: 'COMPLETED',
      hiringDecision: 'INTERVIEW',
      progress: { interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'JOINED' },
    },
  }),
  'SETELAH_TES',
);

console.log('\nArah pembacaan:');
// HRD yang menandai tidak lolos sudah menutup lamaran itu. Tautan screening lama
// yang masih tercatat tidak boleh membangunkannya kembali ke tab yang menuntut
// tindakan.
periksaTab(
  'tidak lolos MENANG atas tautan screening yang masih menunggu',
  lam({ status: 'IGNORED', screening: scr() }),
  'TIDAK_LOLOS',
);
periksaTab(
  'tidak lolos menang atas jawaban yang sudah masuk',
  lam({ status: 'IGNORED', screening: scr({ status: 'SETUJU' }) }),
  'TIDAK_LOLOS',
);
// Sesi lebih jauh dari screening: kalau tidak, orang yang sedang mengerjakan tes
// tetap tampil di tab "Form masuk" dan ditinjau dua kali.
periksaTab(
  'sesi tes menang atas tautan screening',
  lam({ status: 'LINKED', screening: scr({ status: 'SETUJU' }), sesi: sesiBelumMulai }),
  'DIKIRIM_TES',
);
// Status LINKED tanpa sesi yang terbaca: dianggap sudah dikirimi tes. Kalau
// dianggap belum discreening, HRD akan membuatkan link kedua untuk orang yang
// sama.
periksaTab(
  'LINKED tanpa sesi terbaca tetap dianggap sudah dikirimi tes',
  lam({ status: 'LINKED' }),
  'DIKIRIM_TES',
);
// Tunda hanya berlaku selama belum ada tautan. Begitu tautannya terbit, yang
// benar adalah tahap tautannya — kalau tidak, orang yang sudah dikirimi form
// tetap tampil "ditunda" dan tidak pernah ditagih.
periksaTab(
  'tautan yang sudah terbit menang atas Tunda',
  lam({ status: 'ON_HOLD', screening: scr() }),
  'DIKIRIM_WA',
);

console.log('\nSatu lamaran hanya masuk satu tab:');
{
  // Semua bentuk lamaran yang mungkin diuji satu per satu; masing-masing harus
  // menghasilkan tepat satu tab, dan tab itu harus ada di daftar labelnya.
  const semua: LamaranUntukTab[] = [];
  for (const status of ['NEW', 'LOLOS_CV', 'ON_HOLD', 'IGNORED', 'LINKED'] as const) {
    for (const s of [
      null,
      scr(),
      scr({ status: 'SETUJU' }),
      scr({ status: 'TIDAK_BERSEDIA' }),
      scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }),
      scr({ status: 'SETUJU', hasilTinjauan: 'CADANGAN' }),
      scr({ status: 'SETUJU', hasilTinjauan: 'TIDAK_LOLOS' }),
      scr({ expiresAt: KEMARIN_S }),
    ]) {
      for (const sesi of [
        null,
        sesiBelumMulai,
        { ...sesiBelumMulai, status: 'COMPLETED' as const },
        { ...sesiBelumMulai, status: 'COMPLETED' as const, hiringDecision: 'INTERVIEW' as const },
      ]) {
        semua.push({ status, screening: s, sesi });
      }
    }
  }

  const daftarTab = Object.keys(tabLamaranLabel);
  const tanpaLabel = semua
    .map((l) => tahapLamaran(l, SEKARANG_S))
    .filter((t) => !daftarTab.includes(t));

  sesuai(`${semua.length} bentuk lamaran, semuanya dapat tab berlabel`, tanpaLabel.length, 0);

  // Setiap tab yang ada labelnya harus benar-benar bisa dicapai. Tab yang tidak
  // pernah terisi hanya menambah kolom kosong yang bikin orang mengira ada yang
  // hilang.
  const tercapai = new Set(semua.map((l) => tahapLamaran(l, SEKARANG_S)));
  const takTercapai = daftarTab.filter((t) => !tercapai.has(t as TabLamaran));
  sesuai('setiap tab bisa dicapai dari data yang mungkin', takTercapai.join(',') || '(tidak ada)', '(tidak ada)');
}

console.log('\nSiapa yang ditunggu tiap tab:');
sesuai('belum screening = HRD', tabMenungguHrd('BELUM_SCREENING'), true);
sesuai('lolos CV = HRD (tinggal kirim WA)', tabMenungguHrd('LOLOS_CV'), true);
sesuai('form masuk = HRD', tabMenungguHrd('FORM_MASUK'), true);
sesuai('siap tes = HRD', tabMenungguHrd('SIAP_TES'), true);
sesuai('tes selesai = HRD', tabMenungguHrd('TES_SELESAI'), true);
sesuai('dikirim WA = kandidat', tabMenungguHrd('DIKIRIM_WA'), false);
sesuai('dikirim tes = kandidat', tabMenungguHrd('DIKIRIM_TES'), false);
sesuai('tidak lolos = tidak ada', tabMenungguHrd('TIDAK_LOLOS'), false);

// Penanda "sudah lama diam" hanya masuk akal di tab yang menunggu kandidat. Di
// tab yang menunggu HRD, yang diam bukan kandidatnya melainkan kita sendiri.
sesuai('dikirim WA bisa diam terlalu lama', tabMenungguKandidat('DIKIRIM_WA'), true);
sesuai('dikirim tes bisa diam terlalu lama', tabMenungguKandidat('DIKIRIM_TES'), true);
sesuai('belum screening TIDAK ditandai diam', tabMenungguKandidat('BELUM_SCREENING'), false);
sesuai('form masuk TIDAK ditandai diam', tabMenungguKandidat('FORM_MASUK'), false);

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
