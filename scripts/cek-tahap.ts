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
  keadaanBaris,
  keadaanMenungguHrd,
  urutanKeadaan,
  TAB_PERJALANAN,
  TAB_TERTUTUP,
  type KeadaanBaris,
  tahapLamaran,
  type LamaranUntukTab,
  type TabLamaran,
  type Tahap,
} from '../src/lib/tahap';
import { tabLamaranLabel } from '../src/lib/labels';

let lolos = 0;
let gagal = 0;

/**
 * Sesi yang belum punya jadwal interview.
 *
 * Disebarkan ke tiap contoh sesi, bukan dijadikan nilai bawaan pada tipenya:
 * `SesiUntukTahap` sengaja mewajibkan kedua kolom ini supaya pemanggil yang
 * lupa memuatnya ditolak typecheck, bukan diam-diam menaruh semua orang di tab
 * penjadwalan.
 */
const TANPA_JADWAL = { interviewAt: null, interviewMinutes: 60 } as const;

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
    ...TANPA_JADWAL,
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
  { status: 'PENDING', hiringDecision: null, attempts: [{ status: 'NOT_STARTED' }], ...TANPA_JADWAL, progress: null },
  'BELUM_MULAI',
);
periksa(
  'satu test sedang dikerjakan',
  { status: 'IN_PROGRESS', hiringDecision: null, attempts: [{ status: 'IN_PROGRESS' }], ...TANPA_JADWAL, progress: null },
  'TEST_BERJALAN',
);
periksa(
  'test selesai, belum diputuskan',
  { status: 'COMPLETED', hiringDecision: null, attempts: [{ status: 'SUBMITTED' }], ...TANPA_JADWAL, progress: null },
  'TEST_SELESAI',
);
periksa(
  'link kedaluwarsa sebelum dikerjakan',
  { status: 'EXPIRED', hiringDecision: null, attempts: [{ status: 'NOT_STARTED' }], ...TANPA_JADWAL, progress: null },
  'KEDALUWARSA',
);
periksa(
  'sesi dibatalkan HRD',
  { status: 'CANCELLED', hiringDecision: null, attempts: [{ status: 'NOT_STARTED' }], ...TANPA_JADWAL, progress: null },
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
    ...TANPA_JADWAL,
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
    ...TANPA_JADWAL,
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
    sesi: { status: 'IN_PROGRESS', hiringDecision: null, attempts: [{ status: 'IN_PROGRESS' }], ...TANPA_JADWAL, progress: null },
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
      ...TANPA_JADWAL,
      progress: { interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'JOINED' },
    },
  },
  'BERGABUNG',
);
periksaKandidat(
  'link tes dibuat tanpa tautan screening sama sekali',
  {
    screening: null,
    sesi: { status: 'PENDING', hiringDecision: null, attempts: [{ status: 'NOT_STARTED' }], ...TANPA_JADWAL, progress: null },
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
  // `adaUjian: false` jadi bawaan supaya seluruh pemeriksaan yang tidak
  // berurusan dengan tes teknis membaca alur yang sama seperti sebelumnya —
  // lowongan tanpa ujian berjalan lurus dari psikotes ke penjadwalan.
  return {
    status: 'NEW',
    formKandidat: null,
    ujian: null,
    adaUjian: false,
    sesi: null,
    ...over,
  };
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
  ...TANPA_JADWAL,
  progress: null,
};

console.log('Sebelum ada tautan maupun sesi:');
periksaTab('baru masuk', lam(), 'BELUM_SCREENING');
periksaTab('diputuskan lolos CV', lam({ status: 'LOLOS_CV' }), 'LOLOS_CV');
// Ditunda di tahap CV jatuh ke CADANGAN sejak 29 Agustus 2026 — tab "Tunda"
// tersendiri dibuang. Keduanya menjawab hal yang sama: ditahan, belum ditutup.
periksaTab('ditunda di tahap CV masuk Cadangan', lam({ status: 'ON_HOLD' }), 'CADANGAN');
periksaTab('tidak lolos', lam({ status: 'IGNORED' }), 'TIDAK_LOLOS');

// Baris LAMA dari masa form screening masih dikirim di depan. Ketiganya
// dipulangkan ke tab yang menunggu link psikotes dikirimkan — bukan digugurkan,
// karena orang-orang itu tidak diputuskan siapa pun; alurnya yang berubah di
// belakang mereka.
console.log('\nTautan form kandidat tanpa sesi (baris lama, alur sebelum 29 Agu):');
periksaTab(
  'tautan dikirim, belum dijawab',
  lam({ status: 'LOLOS_CV', formKandidat: scr() }),
  'LOLOS_CV',
);
periksaTab(
  'form masuk, belum ditinjau',
  lam({ status: 'LOLOS_CV', formKandidat: scr({ status: 'SETUJU' }) }),
  'LOLOS_CV',
);
periksaTab(
  'ditinjau lanjut, psikotes belum dikirim',
  lam({ status: 'LOLOS_CV', formKandidat: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }) }),
  'LOLOS_CV',
);
periksaTab(
  'ditinjau cadangan',
  lam({ status: 'LOLOS_CV', formKandidat: scr({ status: 'SETUJU', hasilTinjauan: 'CADANGAN' }) }),
  'CADANGAN',
);

console.log('\nSemua yang menutup proses ditampung jadi satu:');
for (const [judul, l] of [
  ['kandidat tidak bersedia', lam({ formKandidat: scr({ status: 'TIDAK_BERSEDIA' }) })],
  [
    'gugur setelah form screening',
    lam({ formKandidat: scr({ status: 'SETUJU', hasilTinjauan: 'TIDAK_LOLOS' }) }),
  ],
  ['tautan screening kedaluwarsa', lam({ formKandidat: scr({ expiresAt: KEMARIN_S }) })],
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
  'PSIKOTES',
);
periksaTab(
  'sedang mengerjakan',
  lam({
    status: 'LINKED',
    sesi: { ...sesiBelumMulai, status: 'IN_PROGRESS', attempts: [{ status: 'IN_PROGRESS' }] },
  }),
  'PSIKOTES',
);
periksaTab(
  'tes selesai, hasil belum ditinjau',
  lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, status: 'COMPLETED' } }),
  'PSIKOTES',
);
// Kalau yang sudah masuk tahap interview tetap dihitung "tes selesai", tab itu
// berhenti berarti "menunggu HRD meninjau hasil" dan isinya menumpuk selamanya.
periksaTab(
  'sudah lanjut interview, keluar dari Tes selesai',
  lam({
    status: 'LINKED',
    sesi: { ...sesiBelumMulai, status: 'COMPLETED', hiringDecision: 'INTERVIEW' },
  }),
  'INTERVIEW',
);

// Tab "Setelah tes" dibuang, isinya pecah jadi lima. Yang dijaga di sini bukan
// sekadar penempatannya, melainkan bahwa tiap pecahan benar-benar menunjuk satu
// tindakan — dan itu berarti jadwal yang sudah lewat harus terbaca berbeda dari
// jadwal yang belum tiba.
console.log('\nSesudah tes — lima pecahan "Setelah tes":');

/** Sesi yang sudah diputuskan lanjut interview, jadwalnya bisa disetel. */
function sesiInterview(over: Partial<SesiUntukTahap> = {}): SesiUntukTahap {
  return {
    ...sesiBelumMulai,
    status: 'COMPLETED',
    hiringDecision: 'INTERVIEW',
    attempts: [{ status: 'SUBMITTED' }],
    ...over,
  };
}

periksaTab(
  'diputuskan interview, belum dijadwalkan',
  lam({ status: 'LINKED', sesi: sesiInterview() }),
  'INTERVIEW',
);
periksaTab(
  'sudah dijadwalkan, harinya belum tiba',
  lam({ status: 'LINKED', sesi: sesiInterview({ interviewAt: BESOK_S }) }),
  'INTERVIEW',
);

// Langsung dari Lolos CV ke interview, TANPA psikotes (22 September 2026):
// sesinya tidak punya satu pun attempt. Lowongan yang punya ujian teknis tidak
// boleh menyangkutkannya di Tes teknis — HRD sudah melewati seluruh tahap tes.
const sesiTanpaTes = (over: Partial<SesiUntukTahap> = {}) =>
  sesiInterview({ status: 'PENDING', attempts: [], ...over });
periksaTab(
  'tanpa psikotes, dijadwalkan → Interview',
  lam({ status: 'LINKED', sesi: sesiTanpaTes({ interviewAt: BESOK_S }) }),
  'INTERVIEW',
);
periksaTab(
  'tanpa psikotes, lowongan berujian → tetap Interview, bukan Tes teknis',
  lam({ status: 'LINKED', sesi: sesiTanpaTes({ interviewAt: BESOK_S }), adaUjian: true }),
  'INTERVIEW',
);
periksaTab(
  'tanpa psikotes, lowongan berujian, belum dijadwalkan → Interview',
  lam({ status: 'LINKED', sesi: sesiTanpaTes(), adaUjian: true }),
  'INTERVIEW',
);
periksaTab(
  'dengan psikotes, lowongan berujian → tetap Tes teknis (tidak berubah)',
  lam({ status: 'LINKED', sesi: sesiInterview(), adaUjian: true }),
  'TES_TEKNIS',
);
// Kalau ini jatuh ke PENJADWALAN, interview yang sudah berlangsung tidak akan
// pernah menuntut hasilnya dicatat — dan tidak ada error yang muncul.
periksaTab(
  'jadwalnya sudah lewat, hasilnya belum dicatat',
  lam({ status: 'LINKED', sesi: sesiInterview({ interviewAt: KEMARIN_S }) }),
  'HASIL_INTERVIEW',
);
// Batasnya akhir interview, bukan awalnya: pukul 09.00 selama 60 menit belum
// menuntut apa pun pada pukul 09.30, selagi orangnya masih duduk di ruangan.
periksaTab(
  'sedang berlangsung — belum menuntut hasil',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      interviewAt: new Date(SEKARANG_S.getTime() - 10 * 60_000),
      interviewMinutes: 60,
    }),
  }),
  'INTERVIEW',
);
periksaTab(
  'baru saja selesai — sudah menuntut hasil',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      interviewAt: new Date(SEKARANG_S.getTime() - 61 * 60_000),
      interviewMinutes: 60,
    }),
  }),
  'HASIL_INTERVIEW',
);
periksaTab(
  'lolos interview, penawaran belum disiapkan',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      interviewAt: KEMARIN_S,
      progress: { interviewOutcome: 'PASSED', offerStatus: null, onboardingStatus: null },
    }),
  }),
  'HASIL_INTERVIEW',
);
// Putaran kedua butuh jadwal BARU. Jadwal lama yang masih tercatat sudah lewat,
// jadi tanpa cabangnya sendiri orang ini tersangkut di "Hasil interview"
// padahal hasilnya justru sudah dicatat.
periksaTab(
  'perlu putaran kedua — kembali menunggu dijadwalkan',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      interviewAt: KEMARIN_S,
      progress: { interviewOutcome: 'NEXT_ROUND', offerStatus: null, onboardingStatus: null },
    }),
  }),
  'INTERVIEW',
);
periksaTab(
  'penawaran disiapkan',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'PREPARED', onboardingStatus: null },
    }),
  }),
  'OFFERING',
);
periksaTab(
  'penawaran dikirim, belum dijawab',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'SENT', onboardingStatus: null },
    }),
  }),
  'OFFERING',
);
// Penawaran DITERIMA tapi tanggal masuknya belum dicatat masih di tab Offering,
// bukan Bergabung. Tab Bergabung disediakan untuk orang yang benar-benar sudah
// masuk kerja; menaruh yang baru menerima penawaran di sana membuat angka
// "berapa yang sudah bergabung" terbaca lebih besar daripada kenyataannya.
periksaTab(
  'penawaran diterima, tanggal masuk belum dicatat',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: null },
    }),
  }),
  'OFFERING',
);
periksaTab(
  'sudah bergabung',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'JOINED' },
    }),
  }),
  'BERGABUNG',
);

// Yang MENOLAK penawaran terpisah dari yang KITA gugurkan. Kalau dicampur,
// angka yang paling perlu dibaca HRD — berapa yang kita tawari lalu menolak —
// tidak bisa dihitung lagi.
periksaTab(
  'kandidat menolak penawaran',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'DECLINED', onboardingStatus: null },
    }),
  }),
  'MENGUNDURKAN_DIRI',
);
// Sebaliknya: penawaran yang DITARIK perusahaan tetap di Tidak lolos. Kalau
// ikut ke "Mengundurkan diri", angka penolakan kandidat memuat keputusan kita
// sendiri.
periksaTab(
  'penawaran ditarik perusahaan tetap Tidak lolos',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'WITHDRAWN', onboardingStatus: null },
    }),
  }),
  'TIDAK_LOLOS',
);

console.log('\nArah pembacaan:');
// HRD yang menandai tidak lolos sudah menutup lamaran itu. Tautan screening lama
// yang masih tercatat tidak boleh membangunkannya kembali ke tab yang menuntut
// tindakan.
periksaTab(
  'tidak lolos MENANG atas tautan screening yang masih menunggu',
  lam({ status: 'IGNORED', formKandidat: scr() }),
  'TIDAK_LOLOS',
);
periksaTab(
  'tidak lolos menang atas jawaban yang sudah masuk',
  lam({ status: 'IGNORED', formKandidat: scr({ status: 'SETUJU' }) }),
  'TIDAK_LOLOS',
);
// Sesi lebih jauh dari formKandidat: kalau tidak, orang yang sedang mengerjakan tes
// tetap tampil di tab "Form masuk" dan ditinjau dua kali.
periksaTab(
  'sesi tes menang atas tautan screening',
  lam({ status: 'LINKED', formKandidat: scr({ status: 'SETUJU' }), sesi: sesiBelumMulai }),
  'PSIKOTES',
);
// Status LINKED tanpa sesi yang terbaca: dianggap sudah dikirimi tes. Kalau
// dianggap belum discreening, HRD akan membuatkan link kedua untuk orang yang
// sama.
periksaTab(
  'LINKED tanpa sesi terbaca tetap dianggap sudah dikirimi tes',
  lam({ status: 'LINKED' }),
  'PSIKOTES',
);
// Tunda hanya berlaku selama belum ada tautan. Begitu tautannya terbit, yang
// benar adalah tahap tautannya — kalau tidak, orang yang sudah dikirimi form
// tetap tampil "ditunda" dan tidak pernah ditagih.
periksaTab(
  'tautan yang sudah terbit menang atas Tunda',
  lam({ status: 'ON_HOLD', formKandidat: scr() }),
  'LOLOS_CV',
);

// ============================================================
// TES TEKNIS — tahap baru 29 Agustus 2026
//
// Duduk di antara "lolos psikotes" dan "dijadwalkan". Yang menentukan bukan
// kolom keputusan tersendiri melainkan keadaan tautan ujiannya:
// `hiringDecision = INTERVIEW` sekarang berarti "lolos psikotes".
// ============================================================
console.log('\nTahap tes teknis:');

/** Sesi yang psikotesnya sudah selesai dan diputuskan lolos. */
const lolosPsikotes = sesiInterview();

periksaTab(
  'lolos psikotes, tautan teknis belum dikirim',
  lam({ status: 'LINKED', sesi: lolosPsikotes, adaUjian: true }),
  'TES_TEKNIS',
);
periksaTab(
  'tautan teknis dikirim, belum dikerjakan',
  lam({ status: 'LINKED', sesi: lolosPsikotes, adaUjian: true, ujian: scr() }),
  'TES_TEKNIS',
);
periksaTab(
  'jawaban teknis masuk, belum dibaca',
  lam({
    status: 'LINKED',
    sesi: lolosPsikotes,
    adaUjian: true,
    ujian: scr({ status: 'SETUJU' }),
  }),
  'TES_TEKNIS',
);
periksaTab(
  'lolos teknis, lanjut dijadwalkan',
  lam({
    status: 'LINKED',
    sesi: lolosPsikotes,
    adaUjian: true,
    ujian: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }),
  }),
  'INTERVIEW',
);
periksaTab(
  'ditahan setelah teknis',
  lam({
    status: 'LINKED',
    sesi: lolosPsikotes,
    adaUjian: true,
    ujian: scr({ status: 'SETUJU', hasilTinjauan: 'CADANGAN' }),
  }),
  'CADANGAN',
);
periksaTab(
  'gugur setelah teknis',
  lam({
    status: 'LINKED',
    sesi: lolosPsikotes,
    adaUjian: true,
    ujian: scr({ status: 'SETUJU', hasilTinjauan: 'TIDAK_LOLOS' }),
  }),
  'TIDAK_LOLOS',
);

// Lowongan tanpa ujian teknis MELEWATI tahap ini seluruhnya. Tanpa cabang itu,
// kandidatnya menunggu tautan yang memang tidak akan pernah diterbitkan siapa
// pun — dan tidak ada layar yang bisa menerangkan kenapa.
periksaTab(
  'lowongan tanpa ujian langsung ke penjadwalan',
  lam({ status: 'LINKED', sesi: lolosPsikotes, adaUjian: false }),
  'INTERVIEW',
);
periksaTab(
  'lowongan tanpa ujian: tautan ujian yang terlanjur ada TIDAK menyangkutkan',
  lam({ status: 'LINKED', sesi: lolosPsikotes, adaUjian: false, ujian: scr() }),
  'INTERVIEW',
);

// Yang sudah DIWAWANCARA tidak boleh ditarik kembali ke tahap teknis. Kalau
// bisa, orang yang interviewnya diulang muncul lagi di "Siap kirim teknis" —
// dan tombol di sana menerbitkan tautan ujian kedua untuk orang yang sudah
// mengerjakannya.
periksaTab(
  'putaran interview kedua TIDAK kembali ke teknis',
  lam({
    status: 'LINKED',
    adaUjian: true,
    sesi: sesiInterview({
      interviewAt: KEMARIN_S,
      progress: { interviewOutcome: 'NEXT_ROUND', offerStatus: null, onboardingStatus: null },
    }),
  }),
  'INTERVIEW',
);
periksaTab(
  'sudah lolos interview TIDAK kembali ke teknis',
  lam({
    status: 'LINKED',
    adaUjian: true,
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: null, onboardingStatus: null },
    }),
  }),
  'HASIL_INTERVIEW',
);

// Psikotes belum diputuskan: tahap teknis belum boleh terbaca sama sekali,
// walau tautan ujiannya entah bagaimana sudah ada.
periksaTab(
  'psikotes belum ditinjau, teknis belum berlaku',
  lam({
    status: 'LINKED',
    adaUjian: true,
    ujian: scr(),
    sesi: { ...sesiBelumMulai, status: 'COMPLETED' },
  }),
  'PSIKOTES',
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
      // Bentuk sesi yang mungkin. Diperluas 22 Agustus 2026 supaya kelima tab
      // pecahan "Setelah tes" ikut terwakili — kalau tidak, pemeriksaan
      // "setiap tab bisa dicapai" di bawah lolos tanpa pernah menyentuhnya.
      for (const sesi of [
        null,
        sesiBelumMulai,
        { ...sesiBelumMulai, status: 'COMPLETED' as const },
        sesiInterview(),
        sesiInterview({ interviewAt: BESOK_S }),
        sesiInterview({ interviewAt: KEMARIN_S }),
        sesiInterview({
          interviewAt: KEMARIN_S,
          progress: { interviewOutcome: 'NEXT_ROUND' as const, offerStatus: null, onboardingStatus: null },
        }),
        sesiInterview({
          progress: { interviewOutcome: 'PASSED' as const, offerStatus: null, onboardingStatus: null },
        }),
        sesiInterview({
          progress: { interviewOutcome: 'PASSED' as const, offerStatus: 'SENT' as const, onboardingStatus: null },
        }),
        sesiInterview({
          progress: { interviewOutcome: 'PASSED' as const, offerStatus: 'ACCEPTED' as const, onboardingStatus: null },
        }),
        sesiInterview({
          progress: {
            interviewOutcome: 'PASSED' as const,
            offerStatus: 'ACCEPTED' as const,
            onboardingStatus: 'JOINED' as const,
          },
        }),
        sesiInterview({
          progress: { interviewOutcome: 'PASSED' as const, offerStatus: 'DECLINED' as const, onboardingStatus: null },
        }),
        sesiInterview({
          progress: { interviewOutcome: 'FAILED' as const, offerStatus: null, onboardingStatus: null },
        }),
        sesiInterview({ hiringDecision: 'RESERVE' as const }),
      ]) {
        // Bentuk tautan UJIAN TEKNIS ikut disilangkan (29 Agustus 2026).
        // `adaUjian` ikut dua-duanya: lowongan yang memakai ujian dan yang
        // tidak menempuh jalur yang berbeda, dan yang TIDAK memakai ujian
        // itulah yang paling mudah menyangkutkan orang — kalau tahap teknis
        // tidak dilewati, ia menunggu tautan yang memang tidak akan pernah ada.
        for (const adaUjian of [false, true]) {
          for (const u of [
            null,
            scr(),
            scr({ status: 'SETUJU' }),
            scr({ status: 'TIDAK_BERSEDIA' }),
            scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }),
            scr({ status: 'SETUJU', hasilTinjauan: 'CADANGAN' }),
            scr({ status: 'SETUJU', hasilTinjauan: 'TIDAK_LOLOS' }),
            scr({ expiresAt: KEMARIN_S }),
          ]) {
            semua.push({ status, formKandidat: s, ujian: u, adaUjian, sesi });
          }
        }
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

  /**
   * Syarat yang membuat halaman Progress boleh memuat dua kueri (24 Agu 2026).
   *
   * `page.tsx` memuat kotak masuk yang dibatasi 300 baris, DITAMBAH seluruh
   * lamaran yang cocok `SUDAH_MASUK_CORONG` — punya sesi tes, punya tautan
   * screening, atau statusnya sudah disentuh HRD (apa pun selain `NEW` dan
   * `IGNORED`). Pembagian itu hanya aman kalau berlaku satu hal: **tab selain
   * "Belum screening" dan "Tidak lolos" tidak pernah bisa dicapai lamaran yang
   * tidak memenuhi salah satu dari ketiganya.**
   *
   * Kalau syarat itu suatu hari dilanggar — misalnya ada tab baru yang bisa
   * dicapai dari lamaran berstatus NEW tanpa apa-apa — orang di tab itu akan
   * HILANG dari layar begitu lamarannya lebih tua dari 300 terbaru. Tidak ada
   * error, tidak ada tanda apa pun; angkanya cuma kurang.
   *
   * Kedua tab yang dikecualikan memang sengaja dibatasi: "Belum screening" itu
   * kotak masuk mentah yang tak terbatas, dan "Tidak lolos" tanpa sesi maupun
   * tautan berarti digugurkan di screening CV — tidak ada yang menunggu di sana.
   */
  const BOLEH_TANPA_JEJAK: TabLamaran[] = ['BELUM_SCREENING', 'TIDAK_LOLOS'];
  const bocor = semua
    .filter((l) => {
      const masukCorong =
        l.sesi !== null ||
        l.formKandidat !== null ||
        (l.status !== 'NEW' && l.status !== 'IGNORED');
      if (masukCorong) return false;
      return !BOLEH_TANPA_JEJAK.includes(tahapLamaran(l, SEKARANG_S));
    })
    .map((l) => tahapLamaran(l, SEKARANG_S));

  sesuai(
    'tab yang menunggu tindakan selalu punya jejak (sesi/tautan/status) — syarat pemuatan dua kueri',
    [...new Set(bocor)].join(',') || '(tidak ada)',
    '(tidak ada)',
  );
}

// ============================================================
// KEADAAN PER BARIS — pengganti penanda tingkat tab
//
// Sejak tabnya digabung jadi delapan (29 Agustus 2026), satu tab memuat orang
// yang sedang mengerjakan tesnya DAN orang yang hasilnya menunggu dibaca.
// Penanda tingkat tab tidak bisa membedakan keduanya; inilah yang bisa.
// ============================================================
console.log('\nKeadaan tiap baris:');

function periksaKeadaan(judul: string, l: LamaranUntukTab, harusnya: KeadaanBaris) {
  sesuai(judul, keadaanBaris(l, SEKARANG_S), harusnya);
}

periksaKeadaan('CV belum dibaca', lam(), 'PERLU_TINDAKAN');
periksaKeadaan('lolos CV, psikotes belum dikirim', lam({ status: 'LOLOS_CV' }), 'BELUM_DIKIRIM');

// INILAH yang membuat penggabungan tab tidak menghilangkan keterangan: dua
// baris di tab PSIKOTES yang sama, dua keadaan yang berbeda.
periksaKeadaan(
  'psikotes dikirim, sedang dikerjakan',
  lam({ status: 'LINKED', sesi: sesiBelumMulai }),
  'MENUNGGU_KANDIDAT',
);
periksaKeadaan(
  'psikotes selesai, menunggu ditinjau',
  lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, status: 'COMPLETED' } }),
  'SIAP_DITINJAU',
);

periksaKeadaan(
  'teknis belum dikirim',
  lam({ status: 'LINKED', sesi: sesiInterview(), adaUjian: true }),
  'BELUM_DIKIRIM',
);
periksaKeadaan(
  'teknis dikirim, sedang dikerjakan',
  lam({ status: 'LINKED', sesi: sesiInterview(), adaUjian: true, ujian: scr() }),
  'MENUNGGU_KANDIDAT',
);
periksaKeadaan(
  'teknis selesai, menunggu dibaca',
  lam({
    status: 'LINKED',
    sesi: sesiInterview(),
    adaUjian: true,
    ujian: scr({ status: 'SETUJU' }),
  }),
  'SIAP_DITINJAU',
);

// Sudah dijadwalkan tapi harinya belum tiba: TIDAK ditandai menunggu HRD.
// Inilah yang selama ini salah — seluruh tab penjadwalan ditandai menunggu
// HRD, padahal sebagian isinya cuma menunggu tanggalnya tiba.
periksaKeadaan(
  'interview belum dijadwalkan',
  lam({ status: 'LINKED', sesi: sesiInterview() }),
  'PERLU_TINDAKAN',
);
periksaKeadaan(
  'interview sudah dijadwalkan, harinya belum tiba',
  lam({ status: 'LINKED', sesi: sesiInterview({ interviewAt: BESOK_S }) }),
  'TERJADWAL',
);

periksaKeadaan(
  'penawaran dikirim, menunggu jawaban kandidat',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'SENT', onboardingStatus: null },
    }),
  }),
  'MENUNGGU_KANDIDAT',
);
periksaKeadaan(
  'penawaran diterima, tanggal masuk belum dicatat',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: null },
    }),
  }),
  'PERLU_TINDAKAN',
);
periksaKeadaan(
  'sudah bergabung = tertutup',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'ACCEPTED', onboardingStatus: 'JOINED' },
    }),
  }),
  'TERTUTUP',
);
periksaKeadaan('tidak lolos = tertutup', lam({ status: 'IGNORED' }), 'TERTUTUP');

console.log('\nPenanda menunggu HRD & urutan tampil:');
sesuai('belum dikirim = menunggu HRD', keadaanMenungguHrd('BELUM_DIKIRIM'), true);
sesuai('siap ditinjau = menunggu HRD', keadaanMenungguHrd('SIAP_DITINJAU'), true);
sesuai('perlu tindakan = menunggu HRD', keadaanMenungguHrd('PERLU_TINDAKAN'), true);
sesuai('menunggu kandidat BUKAN menunggu HRD', keadaanMenungguHrd('MENUNGGU_KANDIDAT'), false);
// Sudah dijadwalkan bukan pekerjaan yang menumpuk: tidak ada yang bisa
// dikerjakan siapa pun sampai harinya tiba.
sesuai('terjadwal BUKAN menunggu HRD', keadaanMenungguHrd('TERJADWAL'), false);
sesuai('tertutup BUKAN menunggu HRD', keadaanMenungguHrd('TERTUTUP'), false);

// Yang sudah dikerjakan kandidat harus naik ke ATAS. Tanpa itu, penggabungan
// tab menyembunyikan pekerjaan: hasil yang sudah masuk tenggelam di antara
// orang-orang yang tesnya masih berjalan.
sesuai(
  'yang siap ditinjau naik di atas yang masih dikerjakan',
  urutanKeadaan('SIAP_DITINJAU') < urutanKeadaan('MENUNGGU_KANDIDAT'),
  true,
);
sesuai(
  'yang menunggu HRD naik di atas yang sudah terjadwal',
  urutanKeadaan('BELUM_DIKIRIM') < urutanKeadaan('TERJADWAL'),
  true,
);
sesuai(
  'yang tertutup turun paling bawah',
  urutanKeadaan('TERTUTUP') > urutanKeadaan('MENUNGGU_KANDIDAT'),
  true,
);

// Delapan tab perjalanan + empat tab tertutup = seluruh TabLamaran, tanpa
// tumpang tindih. Kalau ada satu tab yang tidak masuk salah satunya, ia tidak
// akan pernah tergambar di bilah mana pun — dan orang di dalamnya hilang dari
// layar tanpa satu pun tanda.
console.log('\nPembagian bilah tab:');
sesuai('delapan tab perjalanan', TAB_PERJALANAN.length, 8);
// Tiga sejak tab "Tunda" dilebur ke Cadangan (29 Agustus 2026).
sesuai('tiga tab tertutup', TAB_TERTUTUP.length, 3);
{
  const gabungan = [...TAB_PERJALANAN, ...TAB_TERTUTUP];
  sesuai('tidak ada tab yang masuk dua-duanya', new Set(gabungan).size, gabungan.length);
  sesuai(
    'seluruh tab berlabel terwakili di salah satu bilah',
    gabungan.length,
    Object.keys(tabLamaranLabel).length,
  );
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
