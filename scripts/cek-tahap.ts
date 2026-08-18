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

import { tahapRekrutmen, tahapSudahSelesai, type SesiUntukTahap, type Tahap } from '../src/lib/tahap';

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

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
