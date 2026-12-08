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

import { bunyiPernahMelamar, calonUtama, kalimatGanda, kalimatRiwayatLamaran, pilahRiwayat, susunRiwayatLamaran, lamaranPemegangLink, lamaranSebelumnya, kunciEmail, kunciNomorPendek, kunciPosisi, lainBerjalan, pasanganGanda, catatanGanda, pernahMelamar, posisiSama, sebabTidakBolehGanda, type LamaranIni, type LamaranLain } from '../src/lib/lamaran-ganda';
import { JARAK, LEBAR_STATUS, lebarDeret, lebarLencana, susunPenanda, type Penanda as PenandaStatus } from '../src/lib/penanda-status';
import { kalimatSudahDiputuskan } from '../src/lib/sudah-diputuskan';
import { keadaanBarisLabel } from '../src/lib/labels';
import {
  tahapKandidat,
  tahapMenungguHrd,
  tahapRekrutmen,
  tahapSudahSelesai,
  punyaTautanTeknisLama,
  tidakLolosKarenaTautanTeknisLewat,
  PESAN_TAUTAN_TEKNIS_LAMA,
  bolehTambahTesTeknisDiPsikotes,
  PESAN_PAKAI_TAMBAH_TES_TEKNIS,
  type ScreeningUntukTahap,
  type SesiUntukTahap,
  keadaanBaris,
  keadaanMenungguHrd,
  urutanKeadaan,
  bolehKirimPsikotes,
  modePrescreeningKandidat,
  tujuanSetelahLolosCv,
  perjalananLowongan,
  memakaiPrescreening,
  templatePrescreeningKurang,
  masihBerjalan,
  KEADAAN_BERCHIP,
  TAB_BERCHIP,
  KEADAAN_BERCHIP_INTERVIEW,
  bacaTabTersimpan,
  urutanJadwalInterview,
  type PaketTahap,
  TAB_PERJALANAN,
  TAB_TERTUTUP,
  type KeadaanBaris,
  tahapLamaran,
  type LamaranUntukTab,
  type TabLamaran,
  type Tahap,
} from '../src/lib/tahap';
import { tabLamaranLabel } from '../src/lib/labels';
import { bolehHapusTidakHadir, bolehHasilInterview, bolehPindahOffering, bolehTandaiTidakHadir, bolehTolakTawaran, mundurLewatTolakTawaran, type DasarAksiInterview } from '../src/lib/interview-aksi';
import { isiKolomKhusus, JUDUL_KHUSUS, KOLOM_PAKEM, kolomTab, LEBAR_DASAR, TAB_TANPA_KHUSUS, TAB_TANPA_STATUS, TINGGI_BARIS, TINGGI_BILAH, type BahanKolomKhusus } from '../src/lib/kerangka-tabel';
import { dasarTidakLolos } from '../src/lib/hitung-tab';
import { bolehKirimTesTeknisLama, bolehTambahTesTeknis, bunyiUndanganTesTeknis, linkBaruBerbunyiTesTeknis, tesTeknisLamaMenungguKeputusan, tinggalTesTeknis, undanganSesudahTesTeknis } from '../src/lib/alur-gabung';
import { readFileSync } from './_baca-sumber';
/** Isi berkas sumber — pengunci susunan (27 Nov 2026). */
function baca(f: string): string {
  return readFileSync(f, 'utf8');
}
import {
  adaHasilDitinjau,
  sebutanHasil,
  bolehBatalMundur,
  bolehCadangan,
  bolehPindahPsikotes,
  bolehTidakLolosMassal,
  jalurLolosTes,
  keputusanHasilTes,
  kabarTidakLolosUntuk,
  peringatanTidakLolos,
  pilihTidakLolos,
  type DasarTidakLolos,
} from '../src/lib/tidak-lolos';
import { kanalKirim, LABEL_LENCANA, LENCANA_BERCHIP, lencanaPsikotes, lencanaPsikotesLamaran, lencanaTautan } from '../src/lib/lencana-tes';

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
const TANPA_JADWAL = {
  interviewAt: null,
  interviewMinutes: 60,
  // Masa berlaku link tes (20 Oktober 2026). Jauh di depan supaya seluruh
  // contoh lama tetap membaca "link masih hidup"; kedaluwarsa diuji tersendiri.
  expiresAt: new Date('2099-01-01T00:00:00Z'),
  // H7c: keputusan lama (sebelum kolomnya ada) dan link yang belum pernah diganti.
  ujianSaatLolos: null,
  linkBaruSejak: null,
  // Sesi lama (9i Tahap 6) — alur gabung diuji tersendiri.
  alur: null,
  dataDiri: false,
  // 9j: tanpa tanda tidak hadir; tanda diuji tersendiri.
  tidakHadir: false,
} as const;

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

/**
 * Satu lamaran contoh.
 *
 * `adaUjian` dipertahankan sebagai jalan pintas untuk contoh-contoh lama
 * (20 Oktober 2026, sesudah `LamaranUntukTab.adaUjian` diganti `paket`):
 * kalau disebut, ia jadi pemetaan "lowongan dengan psikotes, tanpa SoW &
 * prescreening, ujian = adaUjian" — persis arti lamanya. Kalau tidak disebut,
 * `paket` bawaannya NULL (belum dipetakan), yang memang tidak melewati tahap
 * apa pun, jadi seluruh contoh lama membaca alur yang sama seperti sebelumnya.
 */
function lam(over: Partial<LamaranUntukTab> & { adaUjian?: boolean } = {}): LamaranUntukTab {
  const { adaUjian, ...sisa } = over;
  return {
    status: 'NEW',
    tahapCadangan: null,
    suratTertahan: [],
    formKandidat: null,
    ujian: null,
    prescreening: null,
    sesi: null,
    paket:
      adaUjian === undefined
        ? null
        : { prescreening: false, modePrescreening: 'APLIKASI', tes: true, ujian: adaUjian },
    ...sisa,
  };
}

/** Pemetaan lowongan contoh — bawaannya memakai keempat tahap. */
function paket(over: Partial<PaketTahap> = {}): PaketTahap {
  return { prescreening: true, modePrescreening: 'APLIKASI', tes: true, ujian: true, ...over };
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
// DIUBAH DENGAN SADAR 20 Oktober 2026: yang sudah diputuskan LANJUT di tautan
// lama diteruskan ke tab Psikotes. Tombol link psikotes pindah ke sana, dan
// ditahan di Lolos CV berarti orang yang sudah diloloskan HRD tidak punya
// tombol apa pun lagi.
periksaTab(
  'ditinjau lanjut (tautan lama) → Psikotes, belum dikirim link',
  lam({ status: 'LOLOS_CV', formKandidat: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }) }),
  'PSIKOTES',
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
    'link tes dibatalkan HRD',
    lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, status: 'CANCELLED' } }),
  ],
] as const) {
  periksaTab(judul, l, 'TIDAK_LOLOS');
}

// DIUBAH DENGAN SADAR 20 Oktober 2026 (keputusan HRD): link psikotes yang
// kedaluwarsa tanpa keputusan pindah dari Tidak lolos ke Psikotes, keadaan
// "Kedaluwarsa". Tidak ada yang memutuskan orang ini gagal, dan tombol
// "Buka kembali" memang ada di tab Psikotes.
periksaTab(
  'link tes kedaluwarsa (EXPIRED) → Psikotes, bukan Tidak lolos',
  lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, status: 'EXPIRED' } }),
  'PSIKOTES',
);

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
// B7 (audit 4 November 2026): "Batalkan sesi" pada sesi tanpa tes dulu tidak
// memindahkan apa pun — keputusan INTERVIEW diperiksa sebelum status batal.
periksaTab(
  'B7: tanpa psikotes, DIBATALKAN (berjadwal) → Tidak lolos',
  lam({ status: 'LINKED', sesi: sesiTanpaTes({ status: 'CANCELLED', interviewAt: BESOK_S }) }),
  'TIDAK_LOLOS',
);
periksaTab(
  'B7: tanpa psikotes, DIBATALKAN (belum dijadwalkan) → Tidak lolos',
  lam({ status: 'LINKED', sesi: sesiTanpaTes({ status: 'CANCELLED' }) }),
  'TIDAK_LOLOS',
);
periksaTab(
  'B7: sesi BERTES diputuskan interview lalu dibatalkan → tetap Interview (aturan lama)',
  lam({ status: 'LINKED', sesi: sesiInterview({ status: 'CANCELLED' }) }),
  'INTERVIEW',
);
periksaTab(
  'dengan psikotes, lowongan berujian → tetap Tes teknis (tidak berubah)',
  lam({ status: 'LINKED', sesi: sesiInterview(), adaUjian: true }),
  'TES_TEKNIS',
);
// 9j (4 November 2026): tab Interview & Hasil interview DIGABUNG. Yang dulu ke
// "Hasil interview" kini tetap di Interview dengan keadaan Perlu keputusan;
// kalau keadaannya jatuh ke Terjadwal, interview yang sudah berlangsung tidak
// pernah menuntut keputusan — tanpa satu pun error.
const diInterview = (judul: string, sesi: SesiUntukTahap, keadaan: KeadaanBaris) => {
  periksaTab(judul, lam({ status: 'LINKED', sesi }), 'INTERVIEW');
  periksaKeadaan(`${judul} — keadaan`, lam({ status: 'LINKED', sesi }), keadaan);
};
diInterview('9j: diputuskan interview, belum dijadwalkan', sesiInterview(), 'BELUM_DIJADWALKAN');
diInterview('9j: jadwalnya sudah lewat → Perlu keputusan (dulu tab Hasil interview)', sesiInterview({ interviewAt: KEMARIN_S }), 'PERLU_KEPUTUSAN');
// Batasnya akhir interview, bukan awalnya: pukul 09.00 selama 60 menit belum
// menuntut apa pun pada pukul 09.30, selagi orangnya masih duduk di ruangan.
diInterview(
  '9j: sedang berlangsung — masih Terjadwal',
  sesiInterview({ interviewAt: new Date(SEKARANG_S.getTime() - 10 * 60_000), interviewMinutes: 60 }),
  'TERJADWAL',
);
diInterview(
  '9j: baru saja selesai — Perlu keputusan',
  sesiInterview({ interviewAt: new Date(SEKARANG_S.getTime() - 61 * 60_000), interviewMinutes: 60 }),
  'PERLU_KEPUTUSAN',
);
diInterview('9j: jadwal besok — Terjadwal', sesiInterview({ interviewAt: BESOK_S }), 'TERJADWAL');
// Tanda tidak hadir menang atas jam — termasuk jadwal yang belum berakhir
// (penilai bisa menandainya selagi interview berlangsung).
diInterview('9j: bertanda tidak hadir, jadwal lewat → Tidak hadir', sesiInterview({ interviewAt: KEMARIN_S, tidakHadir: true }), 'TIDAK_HADIR');
diInterview('9j: bertanda tidak hadir, jadwal belum berakhir → Tidak hadir', sesiInterview({ interviewAt: BESOK_S, tidakHadir: true }), 'TIDAK_HADIR');
// Tanpa jadwal tidak ada yang bisa ditandai tidak hadir — Belum dijadwalkan menang.
diInterview('9j: tanda tanpa jadwal → Belum dijadwalkan', sesiInterview({ tidakHadir: true }), 'BELUM_DIJADWALKAN');
// Hasil "Lolos" = Pindahkan ke Offering (9j butir 9): keadaan "lolos, penawaran
// belum disiapkan" hilang — orangnya di Offering, menunggu HRD menyiapkan penawaran.
periksaTab(
  '9j: lolos interview, penawaran belum disiapkan → Offering',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      interviewAt: KEMARIN_S,
      progress: { interviewOutcome: 'PASSED', offerStatus: null, onboardingStatus: null },
    }),
  }),
  'OFFERING',
);
periksaKeadaan(
  '9j: Offering tanpa penawaran menunggu HRD (Perlu tindakan)',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      interviewAt: KEMARIN_S,
      progress: { interviewOutcome: 'PASSED', offerStatus: null, onboardingStatus: null },
    }),
  }),
  'PERLU_TINDAKAN',
);
// Hasil lama "Perlu interview lanjutan" (pilihan yang dihapus 9j butir 1): tetap
// di Interview, menunggu keputusan HRD — bukan terjadwal ulang diam-diam.
diInterview(
  '9j: hasil lama "Perlu interview lanjutan" → Perlu keputusan',
  sesiInterview({ interviewAt: KEMARIN_S, progress: { interviewOutcome: 'NEXT_ROUND', offerStatus: null, onboardingStatus: null } }),
  'PERLU_KEPUTUSAN',
);
diInterview(
  '9j: hasil lama "Perlu interview lanjutan" dengan jadwal yang belum lewat → tetap Perlu keputusan',
  sesiInterview({ interviewAt: BESOK_S, progress: { interviewOutcome: 'NEXT_ROUND', offerStatus: null, onboardingStatus: null } }),
  'PERLU_KEPUTUSAN',
);
// Hasil lama Tidak hadir / Tidak lolos sudah diputuskan — tetap Tidak lolos.
for (const hasil of ['NO_SHOW', 'FAILED'] as const) {
  periksaTab(
    `9j: hasil lama ${hasil} → tetap Tidak lolos`,
    lam({ status: 'LINKED', sesi: sesiInterview({ interviewAt: KEMARIN_S, progress: { interviewOutcome: hasil, offerStatus: null, onboardingStatus: null } }) }),
    'TIDAK_LOLOS',
  );
}
sesuai('9j: tidak ada tab HASIL_INTERVIEW lagi', (TAB_PERJALANAN as readonly string[]).includes('HASIL_INTERVIEW'), false);
sesuai('9j: alamat/riwayat lama HASIL_INTERVIEW dibaca Interview', bacaTabTersimpan('HASIL_INTERVIEW'), 'INTERVIEW');
sesuai('9j: kunci tab lain dibaca apa adanya', bacaTabTersimpan('OFFERING'), 'OFFERING');
sesuai('9j: kunci karangan ditolak', bacaTabTersimpan('ngawur'), null);
sesuai(
  '9j: urutan tab Interview — belum dijadwalkan dulu, lalu jadwal terdekat',
  JSON.stringify([BESOK_S, null, KEMARIN_S].sort(urutanJadwalInterview).map((d) => (d ? d.toISOString() : null))),
  JSON.stringify([null, KEMARIN_S.toISOString(), BESOK_S.toISOString()]),
);
sesuai(
  '9j: keadaan tab Interview menunggu HRD kecuali Terjadwal',
  KEADAAN_BERCHIP_INTERVIEW.map((k) => keadaanMenungguHrd(k)).join(),
  'true,false,true,true,true',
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
// Tunda (ON_HOLD LAMA, tanpa `tahapCadangan`) hanya berlaku selama belum ada tautan. Begitu tautannya terbit, yang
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
  // 9j: lolos = Offering (dulu Hasil interview).
  'OFFERING',
);

// H7c (temuan P10): lowongan yang MENAMBAH tes teknis sesudah orangnya
// melewati tahap itu tidak menariknya mundur dari Interview. Aturannya sama
// dengan paket tes — pemetaan baru hanya berlaku untuk yang belum melewatinya.
periksaTab(
  'P10 · sudah DIJADWALKAN, lowongan lalu menambah tes teknis → tetap Interview',
  lam({ status: 'LINKED', adaUjian: true, sesi: sesiInterview({ interviewAt: BESOK_S }) }),
  'INTERVIEW',
);
periksaTab(
  'P10 · dijadwalkan & sudah lewat jamnya, ujian ditambah → Interview (Perlu keputusan), bukan Tes teknis',
  lam({ status: 'LINKED', adaUjian: true, sesi: sesiInterview({ interviewAt: KEMARIN_S }) }),
  'INTERVIEW',
);
periksaTab(
  'P10 · diputuskan lanjut saat lowongan TANPA tes teknis, belum dijadwalkan, ujian ditambah → tetap Interview',
  lam({ status: 'LINKED', adaUjian: true, sesi: sesiInterview({ ujianSaatLolos: false }) }),
  'INTERVIEW',
);
periksaTab(
  'P10 · diputuskan lanjut saat lowongan SUDAH bertes teknis, belum dijadwalkan → Tes teknis',
  lam({ status: 'LINKED', adaUjian: true, sesi: sesiInterview({ ujianSaatLolos: true }) }),
  'TES_TEKNIS',
);
periksaTab(
  'P10 · keputusan lama (ujianSaatLolos kosong), belum dijadwalkan → Tes teknis seperti dulu',
  lam({ status: 'LINKED', adaUjian: true, sesi: sesiInterview() }),
  'TES_TEKNIS',
);
periksaTab(
  'P10 · tautan ujian SUDAH dikirim tetap menang walau dijadwalkan (jejak menang)',
  lam({ status: 'LINKED', adaUjian: true, sesi: sesiInterview({ interviewAt: BESOK_S }), ujian: scr() }),
  'TES_TEKNIS',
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

// ============================================================
// GERBANG LOLOS CV & TAHAP YANG DILEWATI (20 Oktober 2026)
// ============================================================
console.log('\nGerbang Lolos CV (prescreening + SoW):');
periksaTab(
  // SoW tidak lagi menentukan (20 Oktober 2026, siang) — dulu Lolos CV.
  'lolos CV, lowongan memakai SoW tanpa prescreening, belum dikirim → Psikotes',
  lam({ status: 'LOLOS_CV', paket: paket({ prescreening: false }) }),
  'PSIKOTES',
);
periksaTab(
  'lolos CV, lowongan memakai prescreening saja → Lolos CV',
  lam({ status: 'LOLOS_CV', paket: paket() }),
  'LOLOS_CV',
);
periksaTab(
  'prescreening dikirim, belum dijawab → Lolos CV',
  lam({ status: 'LOLOS_CV', paket: paket(), prescreening: scr() }),
  'LOLOS_CV',
);
periksaTab(
  'prescreening dijawab, SoW disetujui → Lolos CV (perlu ditinjau)',
  lam({ status: 'LOLOS_CV', paket: paket(), prescreening: scr({ status: 'SETUJU' }) }),
  'LOLOS_CV',
);
// "SoW tidak disetujui" cuma keterangan — keputusannya tetap di HRD.
periksaTab(
  'prescreening dijawab, SoW TIDAK disetujui → tetap Lolos CV, bukan Tidak lolos',
  lam({ status: 'LOLOS_CV', paket: paket(), prescreening: scr({ status: 'TIDAK_BERSEDIA' }) }),
  'LOLOS_CV',
);
periksaTab(
  'tautan prescreening kedaluwarsa → tetap Lolos CV (Buka kembali ada di sana)',
  lam({ status: 'LOLOS_CV', paket: paket(), prescreening: scr({ expiresAt: KEMARIN_S }) }),
  'LOLOS_CV',
);
periksaTab(
  'prescreening LANJUT → Psikotes, belum dikirim link',
  lam({
    status: 'LOLOS_CV',
    paket: paket(),
    prescreening: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }),
  }),
  'PSIKOTES',
);
periksaTab(
  'prescreening CADANGAN → Cadangan',
  lam({
    status: 'LOLOS_CV',
    paket: paket(),
    prescreening: scr({ status: 'SETUJU', hasilTinjauan: 'CADANGAN' }),
  }),
  'CADANGAN',
);
periksaTab(
  'prescreening TIDAK_LOLOS → Tidak lolos',
  lam({
    status: 'LOLOS_CV',
    paket: paket(),
    prescreening: scr({ status: 'TIDAK_BERSEDIA', hasilTinjauan: 'TIDAK_LOLOS' }),
  }),
  'TIDAK_LOLOS',
);

console.log('\nTahap yang tidak dipakai lowongan dilewati otomatis:');
periksaTab(
  'tanpa SoW & prescreening → langsung Psikotes',
  lam({ status: 'LOLOS_CV', paket: paket({ prescreening: false }) }),
  'PSIKOTES',
);
periksaTab(
  'tanpa SoW, prescreening, psikotes; ada ujian → tab Psikotes & Tes teknis (alur gabung 9i)',
  lam({ status: 'LOLOS_CV', paket: paket({ prescreening: false, tes: false }) }),
  'PSIKOTES',
);
periksaTab(
  'tanpa apa pun → langsung Interview (pengganti "Jadwalkan interview langsung")',
  lam({
    status: 'LOLOS_CV',
    paket: { prescreening: false, modePrescreening: 'APLIKASI', tes: false, ujian: false },
  }),
  'INTERVIEW',
);
periksaTab(
  'prescreening LANJUT, lowongan tanpa psikotes → tab Psikotes & Tes teknis (alur gabung 9i)',
  lam({
    status: 'LOLOS_CV',
    paket: paket({ tes: false }),
    prescreening: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }),
  }),
  'PSIKOTES',
);
periksaTab(
  'tanpa psikotes, ujian LANJUT → Interview',
  lam({
    status: 'LOLOS_CV',
    paket: paket({ prescreening: false, tes: false }),
    ujian: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }),
  }),
  'INTERVIEW',
);
periksaTab(
  'belum dipetakan (paket null) → tidak ada yang dilewati, tetap Lolos CV',
  lam({ status: 'LOLOS_CV', paket: null }),
  'LOLOS_CV',
);

console.log('\nJejak pengiriman menang atas pemetaan:');
periksaTab(
  'prescreening sudah dikirim, lowongan kemudian membuang SoW & prescreening → tetap Lolos CV',
  lam({
    status: 'LOLOS_CV',
    paket: paket({ prescreening: false }),
    prescreening: scr(),
  }),
  'LOLOS_CV',
);
periksaTab(
  'tautan ujian sudah dikirim, lowongan kemudian memasang SoW → tetap Tes teknis',
  lam({ status: 'LOLOS_CV', paket: paket({ tes: false }), ujian: scr() }),
  'TES_TEKNIS',
);
periksaTab(
  'tautan ujian sudah dikirim, lowongan kemudian membuang ujian → tetap Tes teknis',
  lam({
    status: 'LOLOS_CV',
    paket: { prescreening: false, modePrescreening: 'APLIKASI', tes: false, ujian: false },
    ujian: scr(),
  }),
  'TES_TEKNIS',
);
periksaTab(
  'link psikotes sudah dikirim, lowongan kemudian memasang prescreening → tetap Psikotes',
  lam({ status: 'LINKED', paket: paket(), sesi: sesiBelumMulai }),
  'PSIKOTES',
);
periksaTab(
  'sesi tanpa tes yang SUDAH ADA (22 Sep 2026) tetap Interview walau lowongan memakai segalanya',
  lam({ status: 'LINKED', paket: paket(), sesi: sesiTanpaTes() }),
  'INTERVIEW',
);

console.log('\nMengundurkan diri di tahap mana pun:');
for (const [judul, l] of [
  ['dari Inbox', lam({ status: 'MENGUNDURKAN_DIRI' })],
  ['dari Lolos CV, prescreening dijawab', lam({ status: 'MENGUNDURKAN_DIRI', prescreening: scr({ status: 'SETUJU' }) })],
  ['dari Psikotes, sedang mengerjakan', lam({ status: 'MENGUNDURKAN_DIRI', sesi: sesiBelumMulai })],
  ['dari Interview', lam({ status: 'MENGUNDURKAN_DIRI', sesi: sesiInterview({ interviewAt: BESOK_S }) })],
] as const) {
  periksaTab(judul, l, 'MENGUNDURKAN_DIRI');
}
periksaTab(
  'menolak penawaran tetap Mengundurkan diri (jalur lama)',
  lam({
    status: 'LINKED',
    sesi: sesiInterview({
      progress: { interviewOutcome: 'PASSED', offerStatus: 'DECLINED', onboardingStatus: null },
    }),
  }),
  'MENGUNDURKAN_DIRI',
);

console.log('\nTujuan di jendela "Pindahkan ke Lolos CV" = tab sesungguhnya:');
{
  const semuaPaket: (PaketTahap | null)[] = [null];
  for (let m = 0; m < 16; m++) {
    semuaPaket.push({
      prescreening: !!(m & 1),
      modePrescreening: m & 8 ? 'WHATSAPP' : 'APLIKASI',
      tes: !!(m & 2),
      ujian: !!(m & 4),
    });
  }
  const selisih = semuaPaket.filter(
    (p) => tujuanSetelahLolosCv(p, SEKARANG_S) !== tahapLamaran(lam({ status: 'LOLOS_CV', paket: p }), SEKARANG_S),
  );
  sesuai('17 pemetaan, jendela dan tab sepakat', selisih.length, 0);

  // Kartu "Perjalanan pelamar" di Rincian lowongan (Tahap H2): tahap PERTAMA
  // yang dipakai sesudah Inbox harus sama dengan tab tempat pelamar baru jatuh.
  // Kalau berselisih, kartu menjanjikan satu tahap dan corong menampilkan
  // tahap lain — tanpa satu pun error.
  const bedaKartu = semuaPaket.filter((p) => {
    if (p === null) return false;
    const langkah = perjalananLowongan(p, SEKARANG_S);
    const pertama = langkah.slice(1).find((x) => x.dipakai)?.tahap;
    // Kartu menyebut ISI (Psikotes, Tes teknis); tabnya satu — 'Psikotes & Tes teknis' (9i).
    const tab = pertama === 'TES_TEKNIS' ? 'PSIKOTES' : pertama;
    return tab !== tujuanSetelahLolosCv(p, SEKARANG_S);
  });
  sesuai('16 pemetaan, kartu perjalanan dan corong sepakat', bedaKartu.length, 0);
  sesuai(
    'perjalanan: tanpa prescreening, tes, & ujian → Lolos CV/Psikotes/Tes teknis dilewati',
    perjalananLowongan({ prescreening: false, modePrescreening: 'WHATSAPP', tes: false, ujian: false }, SEKARANG_S)
      .filter((x) => !x.dipakai)
      .map((x) => x.tahap)
      .join(','),
    'LOLOS_CV,PSIKOTES,TES_TEKNIS',
  );
}

console.log('\nGerbang link psikotes (dijaga server):');
sesuai('lowongan tanpa SoW & prescreening → boleh', bolehKirimPsikotes({ paket: paket({ prescreening: false }), prescreening: null, formKandidat: null }), true);
// SoW BUKAN syarat lagi (20 Oktober 2026, siang) — sebelumnya baris ini DITOLAK.
sesuai('lowongan ber-SoW tanpa prescreening → boleh (SoW bukan syarat)', bolehKirimPsikotes({ paket: paket({ prescreening: false }), prescreening: null, formKandidat: null }), true);
sesuai('lowongan berprescreening, belum dikirim → DITOLAK', bolehKirimPsikotes({ paket: paket(), prescreening: null, formKandidat: null }), false);
sesuai(
  'prescreening WhatsApp LANJUT → boleh (satu kolom keputusan untuk kedua mode)',
  bolehKirimPsikotes({
    paket: paket({ modePrescreening: 'WHATSAPP' }),
    prescreening: { hasilTinjauan: 'LANJUT' },
    formKandidat: null,
  }),
  true,
);
sesuai(
  'prescreening WhatsApp belum diputuskan → DITOLAK',
  bolehKirimPsikotes({ paket: paket({ modePrescreening: 'WHATSAPP' }), prescreening: { hasilTinjauan: null }, formKandidat: null }),
  false,
);
sesuai('prescreening belum diputuskan → DITOLAK', bolehKirimPsikotes({ paket: paket(), prescreening: { hasilTinjauan: null }, formKandidat: null }), false);
sesuai('prescreening CADANGAN → DITOLAK', bolehKirimPsikotes({ paket: paket(), prescreening: { hasilTinjauan: 'CADANGAN' }, formKandidat: null }), false);
sesuai('prescreening LANJUT → boleh', bolehKirimPsikotes({ paket: paket(), prescreening: { hasilTinjauan: 'LANJUT' }, formKandidat: null }), true);
sesuai('tautan form lama LANJUT → boleh', bolehKirimPsikotes({ paket: paket(), prescreening: null, formKandidat: { hasilTinjauan: 'LANJUT' } }), true);

console.log('\nKeadaan kedaluwarsa:');
sesuai(
  'link psikotes lewat masa berlaku, belum dibuka (masih PENDING) → Kedaluwarsa',
  keadaanBaris(lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, expiresAt: KEMARIN_S } }), SEKARANG_S),
  'KEDALUWARSA',
);
sesuai(
  'link psikotes EXPIRED → Kedaluwarsa',
  keadaanBaris(lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, status: 'EXPIRED' } }), SEKARANG_S),
  'KEDALUWARSA',
);
sesuai(
  'psikotes selesai walau linknya sudah lewat → tetap Perlu ditinjau',
  keadaanBaris(
    lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, status: 'COMPLETED', expiresAt: KEMARIN_S } }),
    SEKARANG_S,
  ),
  'SIAP_DITINJAU',
);
sesuai(
  'prescreening belum dijawab, kedaluwarsa → Kedaluwarsa',
  keadaanBaris(lam({ status: 'LOLOS_CV', paket: paket(), prescreening: scr({ expiresAt: KEMARIN_S }) }), SEKARANG_S),
  'KEDALUWARSA',
);
sesuai(
  'SoW tidak disetujui (berjawaban) → Perlu ditinjau',
  keadaanBaris(lam({ status: 'LOLOS_CV', paket: paket(), prescreening: scr({ status: 'TIDAK_BERSEDIA' }) }), SEKARANG_S),
  'SIAP_DITINJAU',
);
sesuai(
  'dipindah ke Psikotes, link belum dikirim → Belum dikirim',
  keadaanBaris(lam({ status: 'LOLOS_CV', paket: paket({ prescreening: false }) }), SEKARANG_S),
  'BELUM_DIKIRIM',
);
sesuai('kedaluwarsa = menunggu HRD', keadaanMenungguHrd('KEDALUWARSA'), true);

// H7c: link diganti lewat Sesuaikan tes, yang baru belum terkirim.
{
  const ganti = new Date('2026-08-20T09:00:00Z');
  const psi = (sesi: SesiUntukTahap) => lam({ status: 'LINKED', paket: paket({ prescreening: false }), sesi });
  sesuai(
    'link baru belum dikirim → keadaan sendiri, tetap di Psikotes',
    [tahapLamaran(psi({ ...sesiBelumMulai, linkBaruSejak: ganti }), SEKARANG_S), keadaanBaris(psi({ ...sesiBelumMulai, linkBaruSejak: ganti }), SEKARANG_S)].join(' · '),
    'PSIKOTES · LINK_BARU_BELUM_DIKIRIM',
  );
  sesuai(
    'link baru belum dikirim, kandidat sedang mengerjakan → tetap ditandai',
    keadaanBaris(psi({ ...sesiBelumMulai, status: 'IN_PROGRESS', attempts: [{ status: 'SUBMITTED' }, { status: 'NOT_STARTED' }], linkBaruSejak: ganti }), SEKARANG_S),
    'LINK_BARU_BELUM_DIKIRIM',
  );
  sesuai(
    'tanda link baru + seluruh tes selesai → Perlu ditinjau (link apa pun tidak ditunggu lagi)',
    keadaanBaris(psi({ ...sesiBelumMulai, status: 'COMPLETED', attempts: [{ status: 'SUBMITTED' }], linkBaruSejak: ganti }), SEKARANG_S),
    'SIAP_DITINJAU',
  );
  sesuai(
    'tanda link baru + kedaluwarsa → Kedaluwarsa',
    keadaanBaris(psi({ ...sesiBelumMulai, expiresAt: KEMARIN_S, linkBaruSejak: ganti }), SEKARANG_S),
    'KEDALUWARSA',
  );
  sesuai('link baru belum dikirim = menunggu HRD', keadaanMenungguHrd('LINK_BARU_BELUM_DIKIRIM'), true);
  sesuai('link baru belum dikirim punya chip', (KEADAAN_BERCHIP as readonly string[]).includes('LINK_BARU_BELUM_DIKIRIM'), true);
  sesuai(
    'link baru belum dikirim diurutkan paling atas',
    urutanKeadaan('LINK_BARU_BELUM_DIKIRIM') < urutanKeadaan('SIAP_DITINJAU'),
    true,
  );
}

console.log('\nSatu lamaran hanya masuk satu tab:');
{
  // Semua bentuk lamaran yang mungkin diuji satu per satu; masing-masing harus
  // menghasilkan tepat satu tab, dan tab itu harus ada di daftar labelnya.
  const semua: LamaranUntukTab[] = [];
  // Pemetaan lowongan: belum dipetakan + seluruh 16 kombinasi (20 Oktober 2026).
  const semuaPaket: (PaketTahap | null)[] = [null];
  for (let m = 0; m < 16; m++) {
    semuaPaket.push({
      prescreening: !!(m & 1),
      modePrescreening: m & 8 ? 'WHATSAPP' : 'APLIKASI',
      tes: !!(m & 2),
      ujian: !!(m & 4),
    });
  }
  const bentukTautan = [
    null,
    scr(),
    scr({ status: 'SETUJU' }),
    scr({ status: 'TIDAK_BERSEDIA' }),
    scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }),
    scr({ status: 'SETUJU', hasilTinjauan: 'CADANGAN' }),
    scr({ status: 'SETUJU', hasilTinjauan: 'TIDAK_LOLOS' }),
    scr({ expiresAt: KEMARIN_S }),
  ];
  // Prescreening punya bentuk tambahan: baris WhatsApp (tanpa jawaban, tanpa
  // masa berlaku yang dibaca), belum diputuskan maupun sudah.
  const bentukPre = [
    ...bentukTautan,
    scr({ lewatWa: true, expiresAt: KEMARIN_S }),
    scr({ lewatWa: true, hasilTinjauan: 'LANJUT' }),
    scr({ lewatWa: true, hasilTinjauan: 'CADANGAN' }),
    scr({ lewatWa: true, hasilTinjauan: 'TIDAK_LOLOS' }),
  ];
  for (const status of ['NEW', 'LOLOS_CV', 'ON_HOLD', 'IGNORED', 'LINKED', 'MENGUNDURKAN_DIRI'] as const) {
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
        // 20 Oktober 2026: sesi tanpa tes yang sudah ada, dan link psikotes
        // yang lewat masa berlakunya tanpa pernah dibuka.
        sesiTanpaTes(),
        { ...sesiBelumMulai, expiresAt: KEMARIN_S },
        // H7c (P10): keputusan lanjut yang mencatat ada-tidaknya tes teknis.
        sesiInterview({ ujianSaatLolos: false }),
        sesiInterview({ ujianSaatLolos: true }),
        // H7c: link diganti, yang baru belum terkirim — belum mulai, sedang
        // mengerjakan, selesai, kedaluwarsa.
        { ...sesiBelumMulai, linkBaruSejak: KEMARIN_S },
        { ...sesiBelumMulai, status: 'IN_PROGRESS' as const, attempts: [{ status: 'IN_PROGRESS' as const }], linkBaruSejak: KEMARIN_S },
        { ...sesiBelumMulai, status: 'COMPLETED' as const, attempts: [{ status: 'SUBMITTED' as const }], linkBaruSejak: KEMARIN_S },
        { ...sesiBelumMulai, expiresAt: KEMARIN_S, linkBaruSejak: KEMARIN_S },
      ]) {
        // Bentuk tautan UJIAN TEKNIS ikut disilangkan (29 Agustus 2026).
        // `adaUjian` ikut dua-duanya: lowongan yang memakai ujian dan yang
        // tidak menempuh jalur yang berbeda, dan yang TIDAK memakai ujian
        // itulah yang paling mudah menyangkutkan orang — kalau tahap teknis
        // tidak dilewati, ia menunggu tautan yang memang tidak akan pernah ada.
        for (const p of semuaPaket) {
          for (const u of bentukTautan) {
            for (const pre of bentukPre) {
              semua.push({ status, tahapCadangan: null, suratTertahan: [], formKandidat: s, ujian: u, prescreening: pre, paket: p, sesi });
            }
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
      // Sejalan dengan `SUDAH_MASUK_CORONG`: tautan JENIS APA PUN dihitung
      // jejak (20 Oktober 2026 — sebelumnya cuma tautan form).
      const masukCorong =
        l.sesi !== null ||
        l.formKandidat !== null ||
        l.ujian !== null ||
        l.prescreening !== null ||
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

  /**
   * JEJAK MENANG ATAS PEMETAAN (20 Oktober 2026). Jejak pengiriman menentukan
   * tab SAMPAI tahap yang sudah dikirim; tahap sesudahnya memang dihitung dari
   * pemetaan, karena di sana belum ada yang dikirim. Yang dikunci di sini:
   * mengganti pemetaan lowongan TIDAK PERNAH menarik orang MUNDUR ke tahap
   * sebelum jejaknya — kalau bisa, HRD yang mengubah paket satu lowongan
   * memindahkan orang yang sedang mengerjakan tesnya, tanpa satu pun error.
   *
   *  - ada sesi tes → tidak pernah kembali ke Inbox / Lolos CV;
   *  - tautan ujian tanpa sesi → tidak pernah kembali ke Inbox / Lolos CV / Psikotes;
   *  - tautan prescreening yang BELUM diputuskan lanjut → tabnya sama persis
   *    untuk pemetaan apa pun.
   */
  const SEBELUM_SESI = new Set(["BELUM_SCREENING", "LOLOS_CV"]);
  const mundur: string[] = [];
  for (const l of semua) {
    if (l.status === "IGNORED" || l.status === "MENGUNDURKAN_DIRI") continue;
    const tabPer = semuaPaket.map((p) => tahapLamaran({ ...l, paket: p }, SEKARANG_S));
    if (l.sesi !== null && l.formKandidat === null) {
      if (tabPer.some((t) => SEBELUM_SESI.has(t))) mundur.push("sesi→" + tabPer.join("/"));
    // Tautan ujian tanpa sesi hanya bisa terbit untuk lamaran berstatus
    // LOLOS_CV (lowongan tanpa psikotes); bentuk lain tidak pernah ada di data.
    } else if (l.sesi === null && l.ujian !== null && l.formKandidat === null && l.status === "LOLOS_CV") {
      if (tabPer.some((t) => SEBELUM_SESI.has(t) || t === "PSIKOTES")) mundur.push("ujian→" + tabPer.join("/"));
    // Prescreening yang belum lanjut, tanpa jejak lain sesudahnya. Bersama
    // tautan ujian atau tautan form lama berkeputusan LANJUT, gerbangnya
    // memang sudah dilewati lewat jalur itu.
    } else if (
      l.sesi === null &&
      l.ujian === null &&
      l.formKandidat === null &&
      l.prescreening !== null &&
      l.prescreening.hasilTinjauan !== "LANJUT"
    ) {
      if (new Set(tabPer).size !== 1) mundur.push("prescreening→" + [...new Set(tabPer)].join("/"));
    }
  }
  sesuai("mengganti pemetaan tidak pernah menarik orang mundur dari jejaknya", [...new Set(mundur)].slice(0, 3).join(" | ") || "(tidak ada)", "(tidak ada)");

  /**
   * H7c (temuan P10): yang sudah MELEWATI tahap tes teknis — dijadwalkan
   * interview, atau diputuskan lanjut saat lowongannya tanpa tes teknis — tidak
   * pernah ditarik ke Tes teknis oleh pemetaan apa pun, selama belum ada tautan
   * ujian (jejak tetap menang).
   */
  const mundurTeknis = semua.filter(
    (l) =>
      l.sesi !== null &&
      l.ujian === null &&
      l.formKandidat === null &&
      l.sesi.hiringDecision === "INTERVIEW" &&
      (l.sesi.interviewAt !== null || l.sesi.ujianSaatLolos === false) &&
      tahapLamaran(l, SEKARANG_S) === "TES_TEKNIS",
  );
  sesuai("P10 · sesi yang sudah melewati tes teknis tidak pernah mundur ke Tes teknis", mundurTeknis.length, 0);

  /** Tanpa pemetaan (paket null) tidak pernah ada tahap yang dilewati. */
  const lompat = semua.filter(
    (l) =>
      l.paket === null &&
      l.status === 'LOLOS_CV' &&
      l.sesi === null &&
      l.prescreening === null &&
      l.ujian === null &&
      l.formKandidat === null &&
      tahapLamaran(l, SEKARANG_S) !== 'LOLOS_CV',
  );
  sesuai('lolos CV tanpa pemetaan tidak melompati tahap apa pun', lompat.length, 0);

  /** Setiap baris di Lolos CV & Psikotes punya chip keadaan. */
  const tanpaChip = semua.filter((l) => {
    const tab = tahapLamaran(l, SEKARANG_S);
    if (!(TAB_BERCHIP as readonly string[]).includes(tab)) return false;
    return !(KEADAAN_BERCHIP as readonly string[]).includes(keadaanBaris(l, SEKARANG_S));
  });
  sesuai(
    'setiap baris Lolos CV & Psikotes masuk salah satu chip keadaan',
    [...new Set(tanpaChip.map((l) => `${tahapLamaran(l, SEKARANG_S)}:${keadaanBaris(l, SEKARANG_S)}`))].join(',') || '(tidak ada)',
    '(tidak ada)',
  );

  /** 9j: setiap baris di tab Interview gabungan masuk TEPAT satu chip keadaannya. */
  const diTabInterview = semua.filter((l) => tahapLamaran(l, SEKARANG_S) === 'INTERVIEW');
  const tanpaChipInterview = diTabInterview.filter(
    (l) => !(KEADAAN_BERCHIP_INTERVIEW as readonly string[]).includes(keadaanBaris(l, SEKARANG_S)),
  );
  sesuai('9j: seluruh bentuk punya baris di tab Interview (pemeriksaan tidak kosong)', diTabInterview.length > 0, true);
  sesuai(
    '9j: setiap baris tab Interview masuk salah satu chip (Belum dijadwalkan · Terjadwal · Perlu keputusan · Tidak hadir)',
    [...new Set(tanpaChipInterview.map((l) => keadaanBaris(l, SEKARANG_S)))].join(',') || '(tidak ada)',
    '(tidak ada)',
  );
  sesuai(
    '9j: tanda tidak hadir pada setiap bentuk tab Interview yang berjadwal → chip Tidak hadir',
    diTabInterview
      .filter((l) => l.sesi?.interviewAt)
      .every((l) => keadaanBaris({ ...l, sesi: { ...l.sesi!, tidakHadir: true } }, SEKARANG_S) === 'TIDAK_HADIR'),
    true,
  );

  /**
   * "N kandidat masih berjalan" (lowongan ditutup, 21 Oktober 2026) memakai
   * `masihBerjalan()` — WAJIB sama dengan keadaan baris yang bukan TERTUTUP,
   * supaya angka di kartu lowongan tidak berselisih dengan isi tab.
   */
  const berselisih = semua.filter(
    (l) => masihBerjalan(tahapLamaran(l, SEKARANG_S)) !== (keadaanBaris(l, SEKARANG_S) !== 'TERTUTUP'),
  );
  sesuai(
    'masihBerjalan() sepakat dengan keadaanBaris() !== TERTUTUP untuk seluruh bentuk lamaran',
    [...new Set(berselisih.map((l) => tahapLamaran(l, SEKARANG_S)))].join(',') || '(tidak ada)',
    '(tidak ada)',
  );
  sesuai('Bergabung tidak dihitung berjalan', masihBerjalan('BERGABUNG'), false);
  sesuai('Cadangan tidak dihitung berjalan', masihBerjalan('CADANGAN'), false);
  sesuai('Inbox dihitung berjalan', masihBerjalan('BELUM_SCREENING'), true);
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
periksaKeadaan('lolos CV, prescreening belum dikirim', lam({ status: 'LOLOS_CV' }), 'BELUM_DIKIRIM');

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
  'interview belum dijadwalkan (9j: keadaan sendiri, bukan Perlu tindakan)',
  lam({ status: 'LINKED', sesi: sesiInterview() }),
  'BELUM_DIJADWALKAN',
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
// Tujuh sejak tab Hasil interview digabung ke Interview (9j, 4 November 2026).
sesuai('tujuh tab perjalanan', TAB_PERJALANAN.length, 7);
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

// ============================================================
// CADANGAN UMUM & TIDAK LOLOS DI TAB MANA PUN — 21 Oktober 2026
//
// Cadangan lewat jalur umum (`tahapCadangan` terisi) menang atas jejak apa
// pun; ON_HOLD lama tanpa `tahapCadangan` tetap dibaca seperti dulu. Aturan
// "Tidak lolos" (`tidak-lolos.ts`) dipakai layar DAN server — kalau keduanya
// berselisih, tombol yang tampil ditolak server tanpa ada yang tahu kenapa.
// ============================================================
console.log('\nCadangan umum:');
periksaTab(
  'dicadangkan di Interview tidak tetap tergambar di Interview',
  lam({ status: 'ON_HOLD', tahapCadangan: 'INTERVIEW', sesi: sesiInterview({ interviewAt: BESOK_S }) }),
  'CADANGAN',
);
periksaTab(
  'dicadangkan di Psikotes selagi linknya hidup',
  lam({ status: 'ON_HOLD', tahapCadangan: 'PSIKOTES', sesi: sesiBelumMulai }),
  'CADANGAN',
);
periksaTab(
  'ON_HOLD lama (tanpa tahapCadangan) tetap kalah dari tautan yang terbit',
  lam({ status: 'ON_HOLD', formKandidat: scr() }),
  'LOLOS_CV',
);
periksaTab('ON_HOLD lama tanpa jejak tetap Cadangan', lam({ status: 'ON_HOLD' }), 'CADANGAN');
// G1 (24 Oktober 2026): jalur sesi menulis tahap_cadangan/tahap_keluar pada
// lamaran berstatus LINKED. Kolom itu catatan saja — tab tetap dari sesinya.
periksaTab(
  'keputusan Cadangan sesudah tes (LINKED + tahapCadangan) tetap Cadangan lewat sesinya',
  lam({ status: 'LINKED', tahapCadangan: 'PSIKOTES', sesi: sesiInterview({ hiringDecision: 'RESERVE' as const }) }),
  'CADANGAN',
);
periksaTab(
  'tahapCadangan basi pada LINKED tidak menahan orang di Cadangan',
  lam({ status: 'LINKED', tahapCadangan: 'PSIKOTES', sesi: sesiBelumMulai }),
  'PSIKOTES',
);
periksaTab(
  'tidak lolos tetap menang atas cadangan',
  lam({ status: 'IGNORED', tahapCadangan: 'PSIKOTES', sesi: sesiBelumMulai }),
  'TIDAK_LOLOS',
);

console.log('\nTidak lolos di tab mana pun:');
{
  const dasar = (over: Partial<DasarTidakLolos>): DasarTidakLolos => ({
    tab: 'BELUM_SCREENING',
    keadaan: 'PERLU_TINDAKAN',
    adaSesi: false,
    bolehTolakSebelumTes: false,
    tesSelesai: 0,
    prescreeningDijawab: false,
    prescreeningWa: false,
    prescreeningAplikasi: false,
    ujianDijawab: false,
    modeWa: false,
    dipetakan: true,
    alurGabung: false,
    psikotesSelesai: false,
    ...over,
  });
  // sebutanHasil() (28 Nov 2026): kosong TEPAT saat adaHasilDitinjau() false — satu bahan, dua bentuk.
  for (const o of [{}, { prescreeningDijawab: true }, { prescreeningWa: true }, { tesSelesai: 2 }, { ujianDijawab: true }, { prescreeningDijawab: true, tesSelesai: 3 }] as Partial<DasarTidakLolos>[]) {
    sesuai(`sebutanHasil sejalan adaHasilDitinjau: ${JSON.stringify(o)}`, sebutanHasil(dasar(o)) !== null, adaHasilDitinjau(dasar(o)));
  }
  sesuai('sebutanHasil: prescreening dijawab', sebutanHasil(dasar({ prescreeningDijawab: true })), 'mengirim jawaban prescreening');
  sesuai('sebutanHasil: prescreening + psikotes', sebutanHasil(dasar({ prescreeningDijawab: true, tesSelesai: 3 })), 'mengirim jawaban prescreening dan menyelesaikan 3 psikotes');
  const jalur = (d: DasarTidakLolos) => {
    const p = pilihTidakLolos(d);
    return p.boleh ? `${p.jalur}${p.alasanWajib ? ' (alasan wajib)' : ''}` : 'DITOLAK';
  };
  sesuai('Inbox: tutup lamaran, alasan opsional', jalur(dasar({})), 'ABAIKAN');
  sesuai('Lolos CV belum menjawab: alasan opsional', jalur(dasar({ tab: 'LOLOS_CV', keadaan: 'MENUNGGU_KANDIDAT' })), 'ABAIKAN');
  sesuai(
    'Lolos CV sudah menjawab: keputusan tinjauan, alasan wajib',
    jalur(dasar({ tab: 'LOLOS_CV', keadaan: 'SIAP_DITINJAU', prescreeningDijawab: true })),
    'TOLAK_PRESCREENING (alasan wajib)',
  );
  sesuai('Psikotes belum dikirim link: alasan opsional', jalur(dasar({ tab: 'PSIKOTES', keadaan: 'BELUM_DIKIRIM' })), 'ABAIKAN');
  sesuai(
    'Psikotes belum disentuh: batalkan link, alasan wajib',
    jalur(dasar({ tab: 'PSIKOTES', keadaan: 'MENUNGGU_KANDIDAT', adaSesi: true, bolehTolakSebelumTes: true })),
    'TOLAK_SEBELUM_TES (alasan wajib)',
  );
  sesuai(
    'Psikotes SEDANG DIKERJAKAN tidak bisa ditolak',
    jalur(dasar({ tab: 'PSIKOTES', keadaan: 'MENUNGGU_KANDIDAT', adaSesi: true, tesSelesai: 1 })),
    'DITOLAK',
  );
  sesuai(
    'Psikotes SUDAH MULAI, link masih hidup: tetap tidak bisa ditolak',
    jalur(dasar({ tab: 'PSIKOTES', keadaan: 'MENUNGGU_KANDIDAT', adaSesi: true })),
    'DITOLAK',
  );
  sesuai(
    'Psikotes KEDALUWARSA setelah mulai, tanpa tes selesai: batalkan sesi (2 Nov 2026)',
    jalur(dasar({ tab: 'PSIKOTES', keadaan: 'KEDALUWARSA', adaSesi: true })),
    'TOLAK_SEBELUM_TES (alasan wajib)',
  );
  sesuai(
    'massal: Psikotes kedaluwarsa tanpa tes selesai boleh',
    bolehTidakLolosMassal(dasar({ tab: 'PSIKOTES', keadaan: 'KEDALUWARSA', adaSesi: true })),
    true,
  );
  sesuai(
    'Psikotes kedaluwarsa dengan tes selesai: keputusan hasil, bukan massal',
    jalur(dasar({ tab: 'PSIKOTES', keadaan: 'KEDALUWARSA', adaSesi: true, tesSelesai: 2 })),
    'TOLAK_HASIL_TES (alasan wajib)',
  );
  sesuai(
    'Psikotes selesai: keputusan hasil, alasan wajib',
    jalur(dasar({ tab: 'PSIKOTES', keadaan: 'SIAP_DITINJAU', adaSesi: true, tesSelesai: 5 })),
    'TOLAK_HASIL_TES (alasan wajib)',
  );
  for (const tab of ['TES_TEKNIS', 'INTERVIEW', 'OFFERING', 'BERGABUNG'] as const) {
    sesuai(`${tab}: tutup lamaran, alasan wajib`, jalur(dasar({ tab, keadaan: 'PERLU_TINDAKAN', adaSesi: true })), 'ABAIKAN (alasan wajib)');
  }
  sesuai('Cadangan tanpa hasil: alasan opsional', jalur(dasar({ tab: 'CADANGAN', keadaan: 'TERTUTUP' })), 'ABAIKAN');
  sesuai(
    'Cadangan dengan hasil: alasan wajib',
    jalur(dasar({ tab: 'CADANGAN', keadaan: 'TERTUTUP', adaSesi: true, tesSelesai: 2 })),
    'ABAIKAN (alasan wajib)',
  );
  sesuai('Tidak lolos tidak bisa ditolak lagi', jalur(dasar({ tab: 'TIDAK_LOLOS', keadaan: 'TERTUTUP' })), 'DITOLAK');
  sesuai('Mengundurkan diri tidak bisa ditolak', jalur(dasar({ tab: 'MENGUNDURKAN_DIRI', keadaan: 'TERTUTUP' })), 'DITOLAK');

  // Massal: Lolos CV termasuk yang sudah menjawab (keputusan 9g, 30 Oktober
  // 2026); Psikotes & sesudahnya masih aturan lama sampai tahapnya dibangun.
  sesuai('massal: Inbox boleh', bolehTidakLolosMassal(dasar({})), true);
  sesuai('massal: Lolos CV belum menjawab boleh', bolehTidakLolosMassal(dasar({ tab: 'LOLOS_CV', keadaan: 'MENUNGGU_KANDIDAT' })), true);
  sesuai(
    'massal: Lolos CV sudah menjawab BOLEH (9g)',
    bolehTidakLolosMassal(dasar({ tab: 'LOLOS_CV', keadaan: 'SIAP_DITINJAU', prescreeningDijawab: true })),
    true,
  );
  sesuai(
    'massal: Psikotes belum mulai boleh',
    bolehTidakLolosMassal(dasar({ tab: 'PSIKOTES', keadaan: 'MENUNGGU_KANDIDAT', adaSesi: true, bolehTolakSebelumTes: true })),
    true,
  );
  // 9g (Tahap 3 rencana 9i, 31 Oktober 2026): Psikotes yang sudah punya hasil
  // BOLEH massal; yang sedang mengerjakan tetap tidak.
  sesuai(
    'massal: Psikotes selesai BOLEH (9g)',
    bolehTidakLolosMassal(dasar({ tab: 'PSIKOTES', keadaan: 'SIAP_DITINJAU', adaSesi: true, tesSelesai: 5 })),
    true,
  );
  sesuai(
    'massal: Psikotes sedang mengerjakan TIDAK',
    bolehTidakLolosMassal(dasar({ tab: 'PSIKOTES', keadaan: 'MENUNGGU_KANDIDAT', adaSesi: true, tesSelesai: 1 })),
    false,
  );
  // Keputusan atas hasil tes (9g): Pindahkan ke Interview & Cadangkan.
  {
    const K = (o: Partial<DasarTidakLolos>) => keputusanHasilTes(dasar({ tab: 'PSIKOTES', adaSesi: true, ...o }));
    sesuai('putuskan: selesai semua → boleh pindah', K({ keadaan: 'SIAP_DITINJAU', tesSelesai: 5 }).pindah.boleh, true);
    sesuai('putuskan: selesai semua → boleh cadangkan', K({ keadaan: 'SIAP_DITINJAU', tesSelesai: 5 }).cadangkan.boleh, true);
    sesuai('putuskan: sedang mengerjakan → pindah dikunci', K({ keadaan: 'MENUNGGU_KANDIDAT', tesSelesai: 2 }).pindah.boleh, false);
    sesuai('putuskan: sedang mengerjakan → cadangkan dikunci', K({ keadaan: 'MENUNGGU_KANDIDAT', tesSelesai: 2 }).cadangkan.boleh, false);
    sesuai('putuskan: data diri diisi, belum mulai (Dibuka) → dikunci', K({ keadaan: 'MENUNGGU_KANDIDAT', tesSelesai: 0, bolehTolakSebelumTes: false }).pindah.boleh, false);
    sesuai('putuskan: link belum disentuh → tidak bisa (belum ada tes selesai)', K({ keadaan: 'MENUNGGU_KANDIDAT', tesSelesai: 0, bolehTolakSebelumTes: true }).pindah.boleh, false);
    const kosong = K({ keadaan: 'MENUNGGU_KANDIDAT', tesSelesai: 0, bolehTolakSebelumTes: true }).pindah;
    sesuai('putuskan: sebabnya "belum menyelesaikan satu tes pun"', !kosong.boleh && kosong.sebab.includes('satu tes pun'), true);
    sesuai('putuskan: kedaluwarsa dengan 1 tes selesai → boleh', K({ keadaan: 'KEDALUWARSA', tesSelesai: 1 }).pindah.boleh, true);
    sesuai('putuskan: kedaluwarsa tanpa tes selesai → tidak', K({ keadaan: 'KEDALUWARSA', tesSelesai: 0 }).pindah.boleh, false);
    sesuai('putuskan: tes teknis saja (gabung tanpa psikotes), dijawab → boleh pindah', K({ keadaan: 'SIAP_DITINJAU', tesSelesai: 0, alurGabung: true, ujianDijawab: true }).pindah.boleh, true);
    sesuai('putuskan: tes teknis saja, dijawab → boleh cadangkan', K({ keadaan: 'SIAP_DITINJAU', tesSelesai: 0, alurGabung: true, ujianDijawab: true }).cadangkan.boleh, true);
    sesuai('putuskan: tes teknis saja, belum dijawab → tidak', K({ keadaan: 'MENUNGGU_KANDIDAT', tesSelesai: 0, alurGabung: true, ujianDijawab: false, bolehTolakSebelumTes: true }).pindah.boleh, false);
    {
      const pada = new Date(Date.UTC(2026, 10, 6, 3, 32));
      sesuai('dua HRD: bunyi Offering', kalimatSudahDiputuskan({ tujuan: 'OFFERING', nama: 'Rina', pada }), 'Kandidat ini sudah dipindahkan oleh Rina pukul 10.32, sekarang di tab Offering.');
      sesuai('dua HRD: Cadangan', kalimatSudahDiputuskan({ tujuan: 'CADANGAN', nama: 'Rina', pada }).includes('sudah dicadangkan oleh Rina pukul 10.32'), true);
      sesuai('dua HRD: tanpa nama', kalimatSudahDiputuskan({ tujuan: 'TIDAK_LOLOS', nama: null, pada }).includes('sudah ditandai tidak lolos oleh HRD lain'), true);
      const pipa = readFileSync('src/lib/pipeline.ts', 'utf8');
      const fungsi = pipa.slice(pipa.indexOf('export async function pindahKeOffering'));
      sesuai('dua HRD: Pindahkan diperiksa DI BAWAH kunci, bukan sebelumnya', fungsi.includes('syarat: async') && !fungsi.slice(0, fungsi.indexOf('syarat: async')).includes('findUnique'), true);
      const tinjau = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
      sesuai('tidak hadir: jendela tetap terbuka (tanpa kabar penutup)', tinjau.includes("aksi({ action: tandai ? 'TANDAI_TIDAK_HADIR' : 'HAPUS_TIDAK_HADIR' }, null)"), true);
      const skr = new Date();
      const Lc = (o: Partial<LamaranUntukTab>) => keadaanBaris(lam({ status: 'LOLOS_CV', paket: paket(), prescreening: scr({ expiresAt: new Date(skr.getTime() + 86_400_000) }), ...o }), skr);
      sesuai('surat tertahan: Lolos CV menunggu + surat tautan tertahan', Lc({ suratTertahan: ['TAUTAN_SCREENING'] }), 'SURAT_TERTAHAN');
      sesuai('surat tertahan: tanpa surat tertahan tetap menunggu kandidat', Lc({ suratTertahan: [] }), 'MENUNGGU_KANDIDAT');
      sesuai('surat tertahan: surat tahap lain tidak mengubah baris', Lc({ suratTertahan: ['UNDANGAN_TEST'] }), 'MENUNGGU_KANDIDAT');
      sesuai('surat tertahan: sudah dijawab = tetap perlu ditinjau', Lc({ suratTertahan: ['TAUTAN_SCREENING'], prescreening: scr({ status: 'SETUJU' }) }), 'SIAP_DITINJAU');
      sesuai('surat tertahan: label', keadaanBarisLabel.SURAT_TERTAHAN?.text, 'Surat tertahan · jatah habis');
      sesuai('surat tertahan: lencana psikotes bukan Terkirim', lencanaPsikotes({ keadaan: 'SURAT_TERTAHAN', dataDiriDiisi: false, tesDimulai: false }), 'SURAT_TERTAHAN');
      sesuai('surat tertahan: lencana tautan bukan Terkirim', lencanaTautan({ keadaan: 'SURAT_TERTAHAN', dijawab: false }), 'SURAT_TERTAHAN');
      sesuai('surat tertahan: punya chip', (KEADAAN_BERCHIP as readonly string[]).includes('SURAT_TERTAHAN') && (LENCANA_BERCHIP as readonly string[]).includes('SURAT_TERTAHAN'), true);
    }
    sesuai('putuskan: tab Interview → tidak', keputusanHasilTes(dasar({ tab: 'INTERVIEW', adaSesi: true, tesSelesai: 5 })).pindah.boleh, false);
    sesuai('putuskan: Tes teknis, jawaban masuk → boleh pindah', keputusanHasilTes(dasar({ tab: 'TES_TEKNIS', adaSesi: true, ujianDijawab: true })).pindah.boleh, true);
    sesuai('putuskan: Tes teknis, jawaban belum → pindah tidak', keputusanHasilTes(dasar({ tab: 'TES_TEKNIS', adaSesi: true, ujianDijawab: false })).pindah.boleh, false);
    sesuai('putuskan: Tes teknis → cadangkan boleh', keputusanHasilTes(dasar({ tab: 'TES_TEKNIS', adaSesi: true })).cadangkan.boleh, true);
    // Satu aturan untuk tombol, massal, dan server: route DECIDE memanggilnya.
    const rDecide = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
    sesuai('route DECIDE memakai keputusanHasilTes()', rDecide.includes('keputusanHasilTes(dasar, {'), true);
    sesuai('route DECIDE REJECTED memakai pilihTidakLolos()', rDecide.includes('const p = pilihTidakLolos(dasar);'), true);
  }
  // 9j butir 3 (jawaban benturan 10): Interview kini boleh Tidak lolos massal.
  sesuai('massal: Interview boleh (9j)', bolehTidakLolosMassal(dasar({ tab: 'INTERVIEW', adaSesi: true })), true);

  // Prescreening lewat WhatsApp — "Catat keputusan" dibuang (keputusan 9g,
  // 30 Oktober 2026): Tidak lolos lewat jalur ABAIKAN biasa, alasan wajib.
  sesuai(
    'WA sudah dibuka → ABAIKAN, alasan wajib (tanpa catatan prescreening)',
    JSON.stringify(pilihTidakLolos(dasar({ tab: 'LOLOS_CV', keadaan: 'MENUNGGU_WA', prescreeningWa: true, modeWa: true }))),
    JSON.stringify({ boleh: true, jalur: 'ABAIKAN', alasanWajib: true }),
  );
  sesuai(
    'massal: WA sudah dibuka BOLEH (9g — tinjau satu per satu, putuskan massal)',
    bolehTidakLolosMassal(dasar({ tab: 'LOLOS_CV', keadaan: 'MENUNGGU_WA', prescreeningWa: true, modeWa: true })),
    true,
  );
  const pindah = (d: DasarTidakLolos) => {
    const p = bolehPindahPsikotes(d);
    return p.boleh ? p.jalur : 'DITOLAK';
  };
  sesuai(
    'Pindahkan ke Psikotes: mode WA belum dikirim boleh (HRD kirim dari ponselnya)',
    pindah(dasar({ tab: 'LOLOS_CV', keadaan: 'BELUM_DIKIRIM', modeWa: true })),
    'WA',
  );
  sesuai(
    'Pindahkan ke Psikotes: mode WA sudah dibuka boleh, tanpa "Lanjut" sebelumnya',
    pindah(dasar({ tab: 'LOLOS_CV', keadaan: 'MENUNGGU_WA', modeWa: true, prescreeningWa: true })),
    'WA',
  );
  sesuai(
    'Pindahkan ke Psikotes: posisi belum dipetakan DITOLAK',
    pindah(dasar({ tab: 'LOLOS_CV', keadaan: 'BELUM_DIKIRIM', modeWa: true, dipetakan: false })),
    'DITOLAK',
  );
  sesuai('Pindahkan ke Psikotes hanya dari Lolos CV', pindah(dasar({ tab: 'PSIKOTES', modeWa: true })), 'DITOLAK');
  // Gerbang mode aplikasi TETAP memerlukan "Lanjut" atas jawaban yang masuk (9g).
  sesuai(
    'Pindahkan ke Psikotes: mode aplikasi belum menjawab DITOLAK',
    pindah(dasar({ tab: 'LOLOS_CV', keadaan: 'MENUNGGU_KANDIDAT', prescreeningAplikasi: true })),
    'DITOLAK',
  );
  sesuai(
    'Pindahkan ke Psikotes: mode aplikasi belum dikirim DITOLAK',
    pindah(dasar({ tab: 'LOLOS_CV', keadaan: 'BELUM_DIKIRIM' })),
    'DITOLAK',
  );
  sesuai(
    'Pindahkan ke Psikotes: mode aplikasi sudah menjawab = keputusan "Lanjut"',
    pindah(dasar({ tab: 'LOLOS_CV', keadaan: 'SIAP_DITINJAU', prescreeningAplikasi: true, prescreeningDijawab: true })),
    'APLIKASI',
  );
  sesuai(
    'Pindahkan ke Psikotes: jejak /s/ menang atas mode WA lowongan',
    pindah(dasar({ tab: 'LOLOS_CV', keadaan: 'MENUNGGU_KANDIDAT', prescreeningAplikasi: true, modeWa: false })),
    'DITOLAK',
  );

  sesuai('cadangan boleh di tab perjalanan', bolehCadangan('OFFERING').boleh, true);
  sesuai('cadangan tidak bisa dua kali', bolehCadangan('CADANGAN').boleh, false);
}

console.log('\nPrescreening lewat WhatsApp (20 Oktober 2026, siang):');
{
  const wa = (over: Partial<PaketTahap> = {}) => paket({ modePrescreening: 'WHATSAPP', ...over });
  sesuai(
    'mode WA: memakai prescreening = template terisi',
    memakaiPrescreening({ modePrescreening: 'WHATSAPP', adaTemplateWa: true, adaFormPrescreening: false }),
    true,
  );
  // H7b (21 Oktober 2026, P7): form ATAU template. Form tanpa template TIDAK
  // lagi melompati Lolos CV — dibalik dari aturan Revisi A.
  sesuai(
    'mode WA: form dipasang TANPA template = TETAP memakai (H7b)',
    memakaiPrescreening({ modePrescreening: 'WHATSAPP', adaTemplateWa: false, adaFormPrescreening: true }),
    true,
  );
  sesuai(
    'mode WA: template TANPA form = memakai (soal ditulis di template)',
    memakaiPrescreening({ modePrescreening: 'WHATSAPP', adaTemplateWa: true, adaFormPrescreening: false }),
    true,
  );
  sesuai(
    'mode WA: tanpa form & tanpa template = tidak memakai',
    memakaiPrescreening({ modePrescreening: 'WHATSAPP', adaTemplateWa: false, adaFormPrescreening: false }),
    false,
  );
  sesuai(
    'mode aplikasi: template WA diabaikan',
    memakaiPrescreening({ modePrescreening: 'APLIKASI', adaTemplateWa: true, adaFormPrescreening: false }),
    false,
  );
  sesuai(
    'lencana "template belum ada": WA + form + tanpa template',
    templatePrescreeningKurang({ modePrescreening: 'WHATSAPP', adaTemplateWa: false, adaFormPrescreening: true }),
    true,
  );
  sesuai(
    'lencana tidak untuk WA bertemplate',
    templatePrescreeningKurang({ modePrescreening: 'WHATSAPP', adaTemplateWa: true, adaFormPrescreening: true }),
    false,
  );
  sesuai(
    'lencana tidak untuk mode aplikasi',
    templatePrescreeningKurang({ modePrescreening: 'APLIKASI', adaTemplateWa: false, adaFormPrescreening: true }),
    false,
  );
  {
    const tanpaTemplate = paket({
      modePrescreening: 'WHATSAPP',
      prescreening: memakaiPrescreening({ modePrescreening: 'WHATSAPP', adaTemplateWa: false, adaFormPrescreening: true }),
    });
    periksaTab('mode WA, form dipasang tanpa template → TETAP Lolos CV (H7b)', lam({ status: 'LOLOS_CV', paket: tanpaTemplate }), 'LOLOS_CV');
    sesuai(
      'gerbang psikotes tertutup untuk lowongan itu tanpa keputusan',
      bolehKirimPsikotes({ paket: tanpaTemplate, prescreening: null, formKandidat: null }),
      false,
    );
    sesuai('perjalanan pelamar: Lolos CV dipakai', tujuanSetelahLolosCv(tanpaTemplate, SEKARANG_S), 'LOLOS_CV');
  }
  periksaTab('mode WA, template ada, belum dikirim → Lolos CV', lam({ status: 'LOLOS_CV', paket: wa() }), 'LOLOS_CV');
  periksaTab(
    'mode WA tanpa form & tanpa template (prescreening false) → Psikotes',
    lam({ status: 'LOLOS_CV', paket: wa({ prescreening: false }) }),
    'PSIKOTES',
  );
  const dikirimWa = scr({ lewatWa: true, expiresAt: KEMARIN_S });
  periksaTab('WA dibuka, belum diputuskan → tetap Lolos CV (tidak kedaluwarsa)', lam({ status: 'LOLOS_CV', paket: wa(), prescreening: dikirimWa }), 'LOLOS_CV');
  sesuai(
    'WA dibuka, belum diputuskan → keadaan MENUNGGU_WA',
    keadaanBaris(lam({ status: 'LOLOS_CV', paket: wa(), prescreening: dikirimWa }), SEKARANG_S),
    'MENUNGGU_WA',
  );
  sesuai('MENUNGGU_WA bukan "menunggu HRD"', keadaanMenungguHrd('MENUNGGU_WA'), false);
  periksaTab(
    'WA LANJUT → Psikotes',
    lam({ status: 'LOLOS_CV', paket: wa(), prescreening: scr({ lewatWa: true, hasilTinjauan: 'LANJUT' }) }),
    'PSIKOTES',
  );
  periksaTab(
    'WA CADANGAN → Cadangan',
    lam({ status: 'LOLOS_CV', paket: wa(), prescreening: scr({ lewatWa: true, hasilTinjauan: 'CADANGAN' }) }),
    'CADANGAN',
  );
  periksaTab(
    'WA TIDAK_LOLOS → Tidak lolos',
    lam({ status: 'LOLOS_CV', paket: wa(), prescreening: scr({ lewatWa: true, hasilTinjauan: 'TIDAK_LOLOS' }) }),
    'TIDAK_LOLOS',
  );
  periksaTab(
    'jejak WA menang: template dihapus sesudah WA dibuka → tetap Lolos CV',
    lam({ status: 'LOLOS_CV', paket: wa({ prescreening: false }), prescreening: dikirimWa }),
    'LOLOS_CV',
  );
  periksaTab(
    'data lama: tautan /s/ di lowongan yang kini mode WA → tetap terbaca mode aplikasi',
    lam({ status: 'LOLOS_CV', paket: wa(), prescreening: scr() }),
    'LOLOS_CV',
  );
  sesuai(
    'data lama: tautan /s/ belum dijawab → keadaan aplikasi, bukan MENUNGGU_WA',
    keadaanBaris(lam({ status: 'LOLOS_CV', paket: wa(), prescreening: scr() }), SEKARANG_S),
    'MENUNGGU_KANDIDAT',
  );
  periksaTab(
    'SoW tanpa prescreening (mode aplikasi) → Lolos CV DILEWATI',
    lam({ status: 'LOLOS_CV', paket: paket({ prescreening: false }) }),
    'PSIKOTES',
  );
}

console.log('\nJejak prescreening menentukan mode & gerbang (K3, 22 Oktober 2026 — P2, P6):');
{
  const dikirimWa = scr({ lewatWa: true });
  const dikirimS = scr();
  const tanpaPre = paket({ prescreening: false, modePrescreening: 'WHATSAPP' });
  // P6: prescreening dilepas selagi menunggu jawaban → gerbang TETAP tertutup.
  sesuai(
    'P6: WA dikirim, prescreening dilepas, belum diputuskan → DITOLAK',
    bolehKirimPsikotes({ paket: tanpaPre, prescreening: dikirimWa, formKandidat: null }),
    false,
  );
  sesuai(
    'P6: /s/ dikirim, prescreening dilepas, belum diputuskan → DITOLAK',
    bolehKirimPsikotes({ paket: paket({ prescreening: false }), prescreening: dikirimS, formKandidat: null }),
    false,
  );
  sesuai(
    'P6: jejak + CADANGAN, prescreening dilepas → DITOLAK',
    bolehKirimPsikotes({ paket: tanpaPre, prescreening: scr({ lewatWa: true, hasilTinjauan: 'CADANGAN' }), formKandidat: null }),
    false,
  );
  sesuai(
    'P6: jejak + LANJUT, prescreening dilepas → boleh',
    bolehKirimPsikotes({ paket: tanpaPre, prescreening: scr({ lewatWa: true, hasilTinjauan: 'LANJUT' }), formKandidat: null }),
    true,
  );
  sesuai(
    'jejak belum diputuskan, lowongan belum dipetakan → DITOLAK',
    bolehKirimPsikotes({ paket: null, prescreening: dikirimWa, formKandidat: null }),
    false,
  );
  sesuai(
    'tanpa jejak, lowongan belum dipetakan → boleh (seperti dulu)',
    bolehKirimPsikotes({ paket: null, prescreening: null, formKandidat: null }),
    true,
  );
  // Tab dan gerbang membaca hal yang sama: yang ditahan di Lolos CV tidak bisa dikirimi psikotes.
  const l6 = lam({ status: 'LOLOS_CV', paket: tanpaPre, prescreening: dikirimWa });
  sesuai('P6: tab Lolos CV DAN gerbang tertutup — sepakat', [tahapLamaran(l6, SEKARANG_S), bolehKirimPsikotes(l6)].join(), 'LOLOS_CV,false');

  // P2: mode kandidat dibaca dari jejaknya.
  sesuai(
    'P2: jejak WA, lowongan kini mode aplikasi → WHATSAPP',
    modePrescreeningKandidat({ paket: paket({ modePrescreening: 'APLIKASI' }), prescreening: dikirimWa }),
    'WHATSAPP',
  );
  sesuai(
    'jejak /s/, lowongan kini mode WA → APLIKASI',
    modePrescreeningKandidat({ paket: paket({ modePrescreening: 'WHATSAPP' }), prescreening: dikirimS }),
    'APLIKASI',
  );
  sesuai(
    'tanpa jejak → mode lowongan',
    modePrescreeningKandidat({ paket: paket({ modePrescreening: 'WHATSAPP' }), prescreening: null }),
    'WHATSAPP',
  );
  sesuai('tanpa jejak, belum dipetakan → null', modePrescreeningKandidat({ paket: null, prescreening: null }), null);
}

// ============================================================
// KALIMAT PERINGATAN KONFIRMASI AKHIR TIDAK LOLOS — 30 Oktober 2026 (9h)
//
// Didasarkan pada KABAR, bukan status. Pilihan massal yang mencampur keduanya
// mendapat satu kalimat per kelompok, beserta namanya.
// ============================================================
console.log('\nPeringatan konfirmasi Tidak lolos (9h):');
{
  type S = 'EMAIL' | 'WHATSAPP' | null;
  const K = (nama: string, kabar: S) => ({ nama, kabar });
  const sama = (judul: string, dapat: unknown, harusnya: unknown) =>
    sesuai(judul, JSON.stringify(dapat), JSON.stringify(harusnya));
  const EMAIL2 = 'Kabar penolakan akan langsung dikirim ke 2 kandidat dan tidak bisa ditarik kembali.';
  const WA2 = 'Pesan penolakan WhatsApp disiapkan untuk 2 kandidat. Setelah Anda kirim, pesan tidak bisa ditarik kembali.';
  sesuai('email + menyala + beralamat → EMAIL', kabarTidakLolosUntuk('EMAIL', true, true), 'EMAIL');
  sesuai('email tapi surat dimatikan → tidak dikabari', kabarTidakLolosUntuk('EMAIL', false, true), null);
  sesuai('email tanpa alamat → tidak dikabari', kabarTidakLolosUntuk('EMAIL', true, false), null);
  sesuai('WhatsApp → WHATSAPP (tanpa syarat surat menyala)', kabarTidakLolosUntuk('WHATSAPP', false, false), 'WHATSAPP');
  sesuai('Tidak dikabari → tidak dikabari', kabarTidakLolosUntuk('TIDAK', true, true), null);
  sama(
    'email, termasuk di Inbox → kalimat email',
    peringatanTidakLolos({ tahap: 'BELUM_SCREENING', kandidat: [K('A', 'EMAIL'), K('B', 'EMAIL')] }).map((k) => k.kalimat),
    [EMAIL2],
  );
  sama(
    'WhatsApp → kalimat WhatsApp (disiapkan; setelah dikirim tidak bisa ditarik)',
    peringatanTidakLolos({ tahap: 'PSIKOTES', kandidat: [K('A', 'WHATSAPP'), K('B', 'WHATSAPP')] }).map((k) => k.kalimat),
    [WA2],
  );
  // "Buka lagi" dihapus (9i, 30 Oktober 2026): Inbox sama dengan tahap lain.
  for (const tahap of ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'TES_TEKNIS', 'CADANGAN'] as const) {
    sama(
      `tidak dikabari di ${tahap} → tidak bisa dibatalkan`,
      peringatanTidakLolos({ tahap, kandidat: [K('A', null)] }).map((k) => k.kalimat),
      ['Keputusan ini tidak bisa dibatalkan.'],
    );
  }
  sama(
    'tahap tidak diketahui (sesi tanpa lamaran), tidak dikabari → tidak bisa dibatalkan',
    peringatanTidakLolos({ tahap: null, kandidat: [K('A', null)] }).map((k) => k.jenis),
    ['TIDAK_BISA_DIBATALKAN'],
  );
  const campur = peringatanTidakLolos({ tahap: 'BELUM_SCREENING', kandidat: [K('A', 'EMAIL'), K('B', null), K('C', 'EMAIL')] });
  sama('massal campur di Inbox → dua kelompok, email dulu', campur.map((k) => k.jenis), ['DIKABARI_EMAIL', 'TIDAK_BISA_DIBATALKAN']);
  sama('massal campur → nama per kelompok', campur.map((k) => k.nama), [['A', 'C'], ['B']]);
  sesuai('massal campur → angka di kalimat email = yang dikabari email saja', campur[0].kalimat, EMAIL2);
  const ew = peringatanTidakLolos({ tahap: 'LOLOS_CV', kandidat: [K('A', 'WHATSAPP'), K('B', 'EMAIL'), K('C', 'WHATSAPP'), K('D', 'EMAIL'), K('E', null)] });
  sama('campur Email + WhatsApp + tidak dikabari → tiga kelompok berurutan', ew.map((k) => k.jenis), ['DIKABARI_EMAIL', 'DIKABARI_WA', 'TIDAK_BISA_DIBATALKAN']);
  sama('campur Email + WhatsApp → kalimat per kelompok', ew.slice(0, 2).map((k) => k.kalimat), [EMAIL2, WA2]);
  sama('campur Email + WhatsApp → nama per kelompok', ew.map((k) => k.nama), [['B', 'D'], ['A', 'C'], ['E']]);
  sama('tanpa kandidat → tanpa kalimat', peringatanTidakLolos({ tahap: 'PSIKOTES', kandidat: [] }), []);
  // Tidak ada kalimat yang menjanjikan "dibuka lagi" di tahap mana pun.
  const semuaKalimat = (['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'TES_TEKNIS', 'CADANGAN', 'INTERVIEW'] as const).flatMap((tahap) =>
    peringatanTidakLolos({ tahap, kandidat: [K('A', null), K('B', 'EMAIL'), K('C', 'WHATSAPP')] }).map((k) => k.kalimat),
  );
  sesuai('tidak ada kalimat "dibuka lagi" di tahap mana pun', semuaKalimat.some((k) => /dibuka lagi/i.test(k)), false);
  // "Buka lagi" dihapus: tombolnya tidak ada, server menolak aksinya tanpa mengubah apa pun.
  const daftar = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  const rute = readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8');
  sesuai('LamaranList tidak lagi mengirim aksi BUKA_LAGI', daftar.includes("action: 'BUKA_LAGI'"), false);
  const iBl = rute.indexOf("case 'BUKA_LAGI':");
  const blok = rute.slice(iBl, rute.indexOf('case ', iBl + 20));
  sesuai('route BUKA_LAGI menolak 409 tanpa menulis', iBl > 0 && blok.includes('status: 409') && !blok.includes('update('), true);
  // Batalkan mengundurkan diri ditutup untuk mundur dari tahap tes (9i).
  for (const t of ['PSIKOTES', 'TES_TEKNIS']) sesuai(`batal mundur dari ${t} → ditolak`, bolehBatalMundur(t).boleh, false);
  for (const t of ['BELUM_SCREENING', 'LOLOS_CV', 'INTERVIEW', 'OFFERING', null]) sesuai(`batal mundur dari ${t} → boleh`, bolehBatalMundur(t).boleh, true);
  sesuai('route BATAL_MUNDUR memakai bolehBatalMundur', rute.includes('bolehBatalMundur(lamaran.tahapKeluar)'), true);
}

// ============================================================
// JALAN "LOLOS" DI TINJAU HASIL — 9i butir 13 (30 Oktober 2026), alur lama
//
// Di tab Tes teknis keputusan sesi "lanjut interview" sudah tercatat sejak lolos
// psikotes; yang meloloskan tes teknis adalah keputusan atas jawabannya.
// ============================================================
console.log('\nJalan "Lolos" di Tinjau hasil (9i butir 13):');
{
  const jalur = (tab: TabLamaran, ujianDijawab: boolean) => {
    const j = jalurLolosTes({ tab, ujianDijawab });
    return j.boleh ? j.jalur : 'DITOLAK';
  };
  sesuai('Psikotes → keputusan sesi', jalur('PSIKOTES', false), 'KEPUTUSAN_SESI');
  sesuai('Tes teknis, jawaban masuk → keputusan atas jawaban ujian', jalur('TES_TEKNIS', true), 'JAWABAN_UJIAN');
  sesuai('Tes teknis, jawaban belum masuk → ditolak', jalur('TES_TEKNIS', false), 'DITOLAK');
  for (const tab of ['INTERVIEW', 'LOLOS_CV', 'CADANGAN', 'TIDAK_LOLOS'] as const) {
    sesuai(`${tab} → ditolak`, jalur(tab, true), 'DITOLAK');
  }
  // Rantai lengkap: kandidat di Tes teknis yang sudah menjawab, diberi LANJUT
  // atas jawabannya → Interview. Keputusan sesinya tidak disentuh.
  const diTeknis = lam({ status: 'LINKED', sesi: lolosPsikotes, adaUjian: true, ujian: scr({ status: 'SETUJU' }) });
  sesuai('rantai: kandidat ada di Tes teknis', tahapLamaran(diTeknis, SEKARANG_S), 'TES_TEKNIS');
  sesuai('rantai: tombolnya memakai jawaban ujian', jalur(tahapLamaran(diTeknis, SEKARANG_S), true), 'JAWABAN_UJIAN');
  const sesudah = { ...diTeknis, ujian: scr({ status: 'SETUJU', hasilTinjauan: 'LANJUT' }) };
  sesuai('rantai: sesudah LANJUT atas jawaban → Interview', tahapLamaran(sesudah, SEKARANG_S), 'INTERVIEW');
  sesuai('rantai: keputusan sesi tetap "lanjut interview" (tidak diulang)', sesudah.sesi?.hiringDecision, 'INTERVIEW');
}


// ============================================================
// LENCANA KEADAAN — 9h butir 6 + jawaban 4 & 9 (30 Oktober 2026)
//
// Psikotes: Belum dikirim · Terkirim · Dibuka (data diri diisi) · Mengerjakan ·
// Selesai · Kedaluwarsa. Tautan /s/: Terkirim → Dijawab (akses halaman tidak
// dihitung). Kanal hanya dari catatan pengiriman, tidak ditebak.
// ============================================================
console.log('\nLencana keadaan (9h butir 6):');
{
  const P = (keadaan: KeadaanBaris, dataDiriDiisi: boolean, tesDimulai: boolean) =>
    lencanaPsikotes({ keadaan, dataDiriDiisi, tesDimulai });
  sesuai('psikotes belum ada sesi → Belum dikirim', P('BELUM_DIKIRIM', false, false), 'BELUM_DIKIRIM');
  sesuai('link terbit, data diri belum → Terkirim', P('MENUNGGU_KANDIDAT', false, false), 'TERKIRIM');
  sesuai('data diri diisi, tes belum dimulai → Dibuka', P('MENUNGGU_KANDIDAT', true, false), 'DIBUKA');
  sesuai('ada tes dimulai → Mengerjakan', P('MENUNGGU_KANDIDAT', true, true), 'MENGERJAKAN');
  sesuai('semua tes selesai → Selesai', P('SIAP_DITINJAU', true, true), 'SELESAI');
  sesuai('kedaluwarsa menang atas Dibuka', P('KEDALUWARSA', true, false), 'KEDALUWARSA');
  sesuai('link baru belum dikirim tetap tampil', P('LINK_BARU_BELUM_DIKIRIM', true, true), 'LINK_BARU_BELUM_DIKIRIM');
  const T = (keadaan: KeadaanBaris, dijawab: boolean) => lencanaTautan({ keadaan, dijawab });
  sesuai('/s/ belum dikirim', T('BELUM_DIKIRIM', false), 'BELUM_DIKIRIM');
  sesuai('/s/ terkirim, belum dijawab → Terkirim (tanpa "Dibuka")', T('MENUNGGU_KANDIDAT', false), 'TERKIRIM');
  sesuai('/s/ dijawab → Dijawab', T('SIAP_DITINJAU', true), 'DIJAWAB');
  sesuai('/s/ dijawab menang atas kedaluwarsa', T('KEDALUWARSA', true), 'DIJAWAB');
  sesuai('/s/ kedaluwarsa belum dijawab', T('KEDALUWARSA', false), 'KEDALUWARSA');
  sesuai('kanal email', kanalKirim({ email: true, whatsapp: false }), 'Email');
  sesuai('kanal WhatsApp', kanalKirim({ email: false, whatsapp: true }), 'WhatsApp');
  sesuai('kanal keduanya', kanalKirim({ email: true, whatsapp: true }), 'Email & WhatsApp');
  sesuai('tanpa catatan kiriman → kanal kosong (tidak ditebak)', kanalKirim({ email: false, whatsapp: false }), null);
  // Label 9i jawaban 7 (Tahap 7): urutan chip = urutan lencana.
  sesuai(
    'label tindakan (13 Nov 2026, menggantikan label 9i): Perlu dikirim · Menunggu kandidat · Belum mulai tes · Mengerjakan · Tunggu tes teknis · Perlu ditinjau · Kedaluwarsa',
    LENCANA_BERCHIP.filter((k) => k !== 'LINK_BARU_BELUM_DIKIRIM' && k !== 'SURAT_TERTAHAN').map((k) => LABEL_LENCANA[k]).join(' · '),
    'Perlu dikirim · Menunggu kandidat · Belum mulai tes · Mengerjakan · Tunggu tes teknis · Perlu ditinjau · Kedaluwarsa',
  );
  // Akses halaman /s/ (firstAccessAt) tidak dipakai lencana (9h jawaban 9).
  const lencanaSumber = readFileSync('src/lib/lencana-tes.ts', 'utf8');
  sesuai('lencana tidak membaca firstAccessAt', /firstAccessAt\s*[!=:?]/.test(lencanaSumber), false);
}


// ============================================================
// TAHAP 4 RENCANA 9i (9h butir 2, 31 Oktober 2026): "Buka sesi", "Lihat link
// tes", "Buat link baru" tidak ada di layar tab Psikotes & Tes teknis. Kode
// server dan halaman sesi (Interview dan sesudahnya) tetap.
// ============================================================
console.log('\nTombol yang dibuang dari tab Psikotes & Tes teknis (9h butir 2):');
{
  const daftarTab = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  const awal = daftarTab.indexOf('const TINDAKAN_TAB');
  const isi = daftarTab.slice(awal, daftarTab.indexOf('\n};', awal));
  const daftarUntuk = (tab: string) => {
    const i = isi.indexOf(`  ${tab}: [`);
    return i < 0 ? '' : isi.slice(i, isi.indexOf(']', i));
  };
  for (const tab of ['PSIKOTES', 'TES_TEKNIS']) {
    const d = daftarUntuk(tab);
    sesuai(`${tab}: daftar tindakannya terbaca`, d.length > 0, true);
    // "Salin link" (LIHAT_LINK) KEMBALI ke menu ⋯ tab Psikotes (10 November
    // 2026, permintaan HRD); di Tes teknis tetap tidak ada.
    const dilarang = tab === 'PSIKOTES' ? ['BUKA_SESI', 'RELINK'] : ['BUKA_SESI', 'LIHAT_LINK', 'RELINK'];
    for (const kunci of dilarang) {
      sesuai(`${tab}: tanpa ${kunci}`, d.includes(`'${kunci}'`), false);
    }
    if (tab === 'PSIKOTES') sesuai('PSIKOTES: ada LIHAT_LINK (Salin link)', d.includes("'LIHAT_LINK'"), true);
    sesuai(`${tab}: Perpanjang link ada (pengganti Lihat link)`, d.includes("'PERPANJANG'"), true);
    sesuai(`${tab}: Tinjau hasil ada (pengganti Buka sesi)`, d.includes("'TINJAU_HASIL'"), true);
  }
  sesuai('PSIKOTES: Kirim ulang undangan ada (link sama, alamat terkini)', daftarUntuk('PSIKOTES').includes("'KIRIM_ULANG'"), true);
  // 9j (jawaban benturan 16): "Buka sesinya" DIHAPUS dari menu Interview.
  sesuai('INTERVIEW: Buka sesi dibuang (9j)', daftarUntuk('INTERVIEW').includes("'BUKA_SESI'"), false);
  const rSesi = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  sesuai('server: LIHAT_LINK & RELINK tetap ada', rSesi.includes("case 'LIHAT_LINK':") && rSesi.includes("case 'RELINK':"), true);
}

// --- Tautan Hitung ulang di Tinjau hasil, hanya admin (9i butir 11) ---
{
  const th = readFileSync('src/app/hrd/_ui/TinjauHasilTes.tsx', 'utf8');
  const ll = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  // 23 November 2026: tautannya di dalam tombol "Perhitungan" — tetap hanya untuk admin.
  sesuai('Tinjau hasil: tautan Hitung ulang hanya kalau admin', th.includes('{admin && tesAktif.resultId && !tesAktif.dariLamaran && (') && th.includes('Hitung ulang ↗'), true);
  sesuai('Tinjau hasil: admin bawaan false', th.includes('admin = false,'), true);
  sesuai('Progress rekrutmen meneruskan peran dari guard', ll.includes('admin={adminSaya}'), true);
}
// --- Alur gabung psikotes + tes teknis (9i Tahap 6) ---
{
  console.log('\nAlur gabung: tab & kunci keputusan');
  const UJIAN_BELUM = { status: 'MENUNGGU' as const, expiresAt: new Date('2099-01-01T00:00:00Z'), hasilTinjauan: null };
  const UJIAN_DIJAWAB = { ...UJIAN_BELUM, status: 'SETUJU' as const };
  const gabungBerjalan: SesiUntukTahap = { ...sesiBelumMulai, alur: 'GABUNG', status: 'IN_PROGRESS', attempts: [{ status: 'SUBMITTED' }] };
  periksaTab(
    'gabung: psikotes selesai, tes teknis belum → tetap tab Psikotes (bukan Tes teknis)',
    lam({ status: 'LINKED', adaUjian: true, ujian: UJIAN_BELUM, sesi: gabungBerjalan }),
    'PSIKOTES',
  );
  periksaTab(
    'gabung tes teknis saja (sesi tanpa tes, tanpa keputusan) → tab Psikotes, BUKAN langsung Interview',
    lam({ status: 'LINKED', adaUjian: true, ujian: UJIAN_BELUM, sesi: { ...sesiBelumMulai, alur: 'GABUNG', attempts: [] } }),
    'PSIKOTES',
  );
  periksaTab(
    'gabung diputuskan interview: tes teknis yang sudah dijawab tidak menarik ke tab Tes teknis',
    lam({ status: 'LINKED', adaUjian: true, ujian: UJIAN_DIJAWAB, sesi: sesiInterview({ alur: 'GABUNG' }) }),
    'INTERVIEW',
  );
  periksaTab(
    'sesi lama diputuskan interview, lowongan bertes teknis → tetap tab Tes teknis (alur lama tidak berubah)',
    lam({ status: 'LINKED', adaUjian: true, sesi: sesiInterview() }),
    'TES_TEKNIS',
  );
  const d = (over: Partial<DasarTidakLolos>): DasarTidakLolos => ({
    tab: 'PSIKOTES', keadaan: 'MENUNGGU_KANDIDAT', adaSesi: true, bolehTolakSebelumTes: false, tesSelesai: 1,
    prescreeningDijawab: false, prescreeningWa: false, prescreeningAplikasi: false, ujianDijawab: false,
    modeWa: false, dipetakan: true, alurGabung: true, psikotesSelesai: true, ...over,
  });
  const kunci = keputusanHasilTes(d({}));
  sesuai('gabung: tes teknis belum → Pindahkan & Cadangkan dikunci "Tes teknis belum dikerjakan."', [kunci.pindah, kunci.cadangkan].map((k) => (k.boleh ? 'boleh' : k.sebab)).join(' | '), 'Tes teknis belum dikerjakan. | Tes teknis belum dikerjakan.');
  const tl = pilihTidakLolos(d({}));
  sesuai('gabung: tes teknis belum → Tidak lolos juga dikunci', tl.boleh ? 'boleh' : tl.sebab, 'Tes teknis belum dikerjakan.');
  const kd = keputusanHasilTes(d({ keadaan: 'KEDALUWARSA' }));
  sesuai('gabung kedaluwarsa: Pindahkan ditolak, Cadangkan boleh', [kd.pindah.boleh, kd.cadangkan.boleh].join(' | '), 'false | true');
  const tk = pilihTidakLolos(d({ keadaan: 'KEDALUWARSA' }));
  sesuai('gabung kedaluwarsa: Tidak lolos boleh', tk.boleh, true);
  const ok = keputusanHasilTes(d({ keadaan: 'SIAP_DITINJAU', ujianDijawab: true }));
  sesuai('gabung keduanya selesai → Pindahkan & Cadangkan boleh', [ok.pindah.boleh, ok.cadangkan.boleh].join(' | '), 'true | true');
  const lama = keputusanHasilTes(d({ alurGabung: false, keadaan: 'SIAP_DITINJAU' }));
  sesuai('sesi lama selesai → aturan lama, boleh', lama.pindah.boleh, true);
  const ll = pilihTidakLolos(d({ bolehTolakSebelumTes: true, tesSelesai: 0, psikotesSelesai: false }));
  sesuai('gabung belum disentuh → tetap boleh Tidak lolos sebelum tes', ll.boleh ? ll.jalur : 'DITOLAK', 'TOLAK_SEBELUM_TES');
  console.log('\nAlur gabung: lencana & chip tab "Psikotes & Tes teknis"');
  const kini = new Date('2026-11-01T03:00:00Z');
  const lc = (l: LamaranUntukTab) => lencanaPsikotesLamaran(l, keadaanBaris(l, kini));
  const sesiG = (over: Partial<SesiUntukTahap>): SesiUntukTahap => ({ ...sesiBelumMulai, alur: 'GABUNG', ...over });
  const L = (sesi: SesiUntukTahap, ujian: LamaranUntukTab['ujian']) => lam({ status: 'LINKED', adaUjian: true, ujian, sesi });
  sesuai('lencana: terkirim (data diri belum)', lc(L(sesiG({}), UJIAN_BELUM)), 'TERKIRIM');
  sesuai('lencana: dibuka = data diri sudah diisi', lc(L(sesiG({ dataDiri: true, status: 'PROFILE_COMPLETED' }), UJIAN_BELUM)), 'DIBUKA');
  sesuai('lencana: mengerjakan psikotes', lc(L(sesiG({ dataDiri: true, status: 'IN_PROGRESS', attempts: [{ status: 'IN_PROGRESS' }] }), UJIAN_BELUM)), 'MENGERJAKAN');
  sesuai('lencana: psikotes selesai, tes teknis belum', lc(L(sesiG({ dataDiri: true, status: 'IN_PROGRESS', attempts: [{ status: 'SUBMITTED' }] }), UJIAN_BELUM)), 'PSIKOTES_SELESAI');
  sesuai('lencana: waktu habis = selesai juga', lc(L(sesiG({ dataDiri: true, status: 'IN_PROGRESS', attempts: [{ status: 'EXPIRED' }] }), UJIAN_BELUM)), 'PSIKOTES_SELESAI');
  sesuai('lencana: selesai = psikotes DAN tes teknis', lc(L(sesiG({ dataDiri: true, status: 'COMPLETED', attempts: [{ status: 'SUBMITTED' }] }), UJIAN_DIJAWAB)), 'SELESAI');
  sesuai('lencana: kedaluwarsa', lc(L(sesiG({ dataDiri: true, status: 'EXPIRED', attempts: [{ status: 'SUBMITTED' }] }), UJIAN_BELUM)), 'KEDALUWARSA');
  sesuai('lencana: tes teknis saja, data diri diisi → dibuka (bukan psikotes selesai)', lc(L(sesiG({ dataDiri: true, status: 'PROFILE_COMPLETED', attempts: [] }), UJIAN_BELUM)), 'DIBUKA');
  sesuai('lencana: sesi lama mengerjakan tetap Mengerjakan', lc(lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, dataDiri: true, status: 'IN_PROGRESS', attempts: [{ status: 'SUBMITTED' }, { status: 'NOT_STARTED' }] } })), 'MENGERJAKAN');
  sesuai('lencana: belum dikirim', lc(lam({ status: 'LOLOS_CV', adaUjian: true })), 'BELUM_DIKIRIM');
  // Setiap baris tab Psikotes & Tes teknis punya chip (tidak hilang saat chip dipilih).
  const contohTab = [
    L(sesiG({}), UJIAN_BELUM),
    L(sesiG({ dataDiri: true, status: 'IN_PROGRESS', attempts: [{ status: 'SUBMITTED' }] }), UJIAN_BELUM),
    L(sesiG({ dataDiri: true, status: 'COMPLETED', attempts: [{ status: 'SUBMITTED' }] }), UJIAN_DIJAWAB),
    L(sesiG({ status: 'EXPIRED' }), UJIAN_BELUM),
    L(sesiG({ linkBaruSejak: new Date('2026-10-30T00:00:00Z') }), UJIAN_BELUM),
    lam({ status: 'LOLOS_CV', adaUjian: true }),
  ];
  sesuai('setiap baris tab Psikotes & Tes teknis jatuh ke salah satu chip', contohTab.every((l) => tahapLamaran(l, kini) === 'PSIKOTES' && (LENCANA_BERCHIP as readonly string[]).includes(lc(l))), true);
  sesuai('label tab gabungan', tabLamaranLabel.PSIKOTES.text, 'Psikotes & Tes teknis');
  sesuai('tab Tes teknis lama hanya digambar selama ada isinya', readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8').includes("TABS.filter((k) => k !== 'TES_TEKNIS' || jumlah(k) > 0 || tab === k)"), true);
  // Matriks keputusan tab gabungan (9i butir 2 & 17) lewat rantai yang SAMA dengan
  // layar & route: dasarTidakLolos() → keputusanHasilTes() / pilihTidakLolos().
  console.log('\nAlur gabung: matriks keputusan (psikotes × tes teknis × link)');
  type Psi = 'BELUM_MULAI' | 'MENGERJAKAN' | 'SELESAI';
  let cocokMatriks = true;
  const salahMatriks: string[] = [];
  for (const psi of ['BELUM_MULAI', 'MENGERJAKAN', 'SELESAI'] as Psi[]) {
    for (const ttDijawab of [false, true]) {
      for (const lewat of [false, true]) {
        const attempts = [{ status: psi === 'SELESAI' ? 'SUBMITTED' : psi === 'MENGERJAKAN' ? 'IN_PROGRESS' : 'NOT_STARTED' }] as SesiUntukTahap['attempts'];
        const keduanya = psi === 'SELESAI' && ttDijawab;
        const status = keduanya ? 'COMPLETED' : lewat ? 'EXPIRED' : psi === 'BELUM_MULAI' ? 'PROFILE_COMPLETED' : 'IN_PROGRESS';
        const sesi = sesiG({ dataDiri: true, status, attempts, expiresAt: lewat ? new Date('2026-10-01T00:00:00Z') : new Date('2099-01-01T00:00:00Z') });
        const l = L(sesi, ttDijawab ? UJIAN_DIJAWAB : UJIAN_BELUM);
        const tabIni = tahapLamaran(l, kini);
        const d = dasarTidakLolos(l, tabIni, keadaanBaris(l, kini), true);
        const k = keputusanHasilTes(d);
        const t = pilihTidakLolos(d);
        // Harapan dari 9i, bukan dari kode: keduanya selesai → semua boleh;
        // kedaluwarsa sebelum selesai → Cadangkan & Tidak lolos boleh, Pindahkan tidak;
        // selain itu (sedang berjalan) → semua dikunci.
        const harus = keduanya
          ? [true, true, true]
          : lewat
            ? [false, true, true]
            : [false, false, false];
        const dapat = [k.pindah.boleh, k.cadangkan.boleh, t.boleh];
        if (tabIni !== 'PSIKOTES' || dapat.join() !== harus.join()) {
          cocokMatriks = false;
          salahMatriks.push(`${psi}/${ttDijawab ? 'tt dijawab' : 'tt belum'}/${lewat ? 'kedaluwarsa' : 'hidup'} tab ${tabIni}: ${dapat.join()} ≠ ${harus.join()}`);
        }
        if (!keduanya && !lewat && psi === 'SELESAI' && !ttDijawab) {
          if (k.pindah.boleh || k.pindah.sebab !== 'Tes teknis belum dikerjakan.') { cocokMatriks = false; salahMatriks.push('pesan kunci tes teknis'); }
        }
      }
    }
  }
  sesuai('12 kombinasi: Pindahkan hanya kalau keduanya selesai; kedaluwarsa → Cadangkan & Tidak lolos; berjalan → dikunci', salahMatriks.join(' | ') || 'cocok', 'cocok');
  void cocokMatriks;
  const ss = readFileSync('src/lib/sessions.ts', 'utf8');
  const shd = ss.slice(ss.indexOf('export async function setHiringDecision('), ss.indexOf('\nexport ', ss.indexOf('export async function setHiringDecision(') + 10));
  sesuai('server: Pindahkan sesi gabung dijaga setHiringDecision() juga', shd.includes('if (gabung && decision === HiringDecision.INTERVIEW) {') && shd.includes('PESAN_TES_TEKNIS_BELUM'), true);
  sesuai('Pindahkan ke Interview sekaligus meloloskan tes teknis (LANJUT, transaksi yang sama)', shd.includes("data: { hasilTinjauan: 'LANJUT', reviewedAt: new Date(), reviewedById: olehId },"), true);
  sesuai('server: Cadangkan / Tidak lolos sesi gabung kedaluwarsa boleh tanpa tes selesai', shd.includes('(gabung && kedaluwarsa && decision !== HiringDecision.INTERVIEW)'), true);
  // Sesi lama (alur NULL): Cadangkan tetap aturan Tahap 3, tapi Tidak lolos
  // BOLEH untuk sesi kedaluwarsa tanpa tes selesai (main 0b7a788, permintaan
  // HRD; dipertahankan saat penggabungan, keputusan pemilik 11 November 2026).
  const lamaD = dasarTidakLolos(lam({ status: 'LINKED', sesi: { ...sesiBelumMulai, dataDiri: true, status: 'EXPIRED', attempts: [{ status: 'IN_PROGRESS' }] } }), 'PSIKOTES', 'KEDALUWARSA', true);
  sesuai('sesi lama kedaluwarsa tanpa tes selesai → Cadangkan tidak, Tidak lolos boleh', [keputusanHasilTes(lamaD).cadangkan.boleh, pilihTidakLolos(lamaD).boleh].join(), 'false,true');
  const th = readFileSync('src/app/hrd/_ui/TinjauHasilTes.tsx', 'utf8');
  const rh = readFileSync('src/app/api/hrd/sessions/[sessionId]/hasil/route.ts', 'utf8');
  sesuai('Tinjau hasil satu jendela: tab Tes teknis sesi gabung selalu ada (juga saat belum dijawab), sesudah tab psikotes', rh.includes('tesTeknisGabung:') && th.includes('...(hasil.tesTeknisGabung') && th.indexOf('...(hasil.tesTeknisGabung') > th.indexOf('...hasil.tes.map('), true);
  sesuai('Tinjau hasil: tes teknis belum dijawab ditulis terang, bukan kosong', th.includes("tab === TAB_UJIAN && hasil.tesTeknisGabung === 'BELUM'"), true);
  sesuai('Tinjau hasil: label versi paket tetap di kepala', th.includes('hasil.labelPaket &&'), true);
  // 9i butir 22: kalimat Pindahkan sesi gabung.
  // T086 (18 November 2026) DIBALIK 2 Desember 2026 (review lanjutan #9, permintaan pemilik):
  // Pindahkan ke Interview/Tes teknis KINI ditegaskan, pola Offering; kabar sesudahnya tetap.
  // Putaran 6: penegasannya TINGKAT 1 di kaki Tinjau hasil (TanyaKaki), bukan pop-up.
  sesuai('#9: Pindahkan dari Tinjau hasil lewat penegasan di kaki', th.includes('pertanyaan={`Pindahkan ${hasil.nama} ke ${tujuanTampil}?`}') && th.includes("if (await putuskan('INTERVIEW')) setTanyaPindah(false);") && !th.includes("onClick={() => void putuskan('INTERVIEW')}"), true);
  sesuai('T086: kabar sesudahnya menyebut tujuan & belum ada yang dikirim', th.includes('pindah ke tab “${tujuanTampil}”. Belum ada yang dikirim.'), true);
  sesuai('T086: Pindahkan ke Offering tetap ditegaskan (tingkat 1 di kaki, putaran 6)', th.includes('pertanyaan={`Pindahkan ${nama} ke Offering?`}'), true);
  sesuai('massal Pindahkan (bilah, putaran 6): menyebut hasil tes selesai & tidak bisa dikembalikan', readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8').includes('Hasil tesnya selesai; tahap tidak bisa dikembalikan.'), true);
  sesuai('Cabut keputusan sesi gabung ikut mengosongkan lolos tes teknis (kalimat "masih bisa dicabut" tetap benar)', shd.includes("where: { testSessionId: sessionId, jenis: JenisTautan.UJIAN, hasilTinjauan: 'LANJUT' },"), true);
  // Aksi massal tab gabungan: aturan yang sama per baris (keputusanTes dari server) + dilewati beserta sebab.
  const dPending = dasarTidakLolos(L(sesiG({ dataDiri: true, status: 'IN_PROGRESS', attempts: [{ status: 'SUBMITTED' }] }), UJIAN_BELUM), 'PSIKOTES', 'MENUNGGU_KANDIDAT', true);
  const dLewat = dasarTidakLolos(L(sesiG({ dataDiri: true, status: 'EXPIRED', attempts: [{ status: 'IN_PROGRESS' }] }), UJIAN_BELUM), 'PSIKOTES', 'KEDALUWARSA', true);
  sesuai('massal Tidak lolos: gabung yang tes teknisnya belum → dilewati', bolehTidakLolosMassal(dPending), false);
  sesuai('massal Tidak lolos: gabung kedaluwarsa → ikut', bolehTidakLolosMassal(dLewat), true);
  sesuai('massal Pindahkan/Cadangkan memakai keputusanTes per baris (dilewati beserta sebab)', readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8').includes('i.keputusanTes.pindah.boleh ?') && readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8').includes('i.keputusanTes.cadangkan.boleh ?'), true);
  const llx = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  sesuai('tab Tes teknis: tautan ujian tidak dikirim terpisah lagi (baris & massal)', llx.includes("TES_TEKNIS: ['KIRIM_TES', 'TAMBAH_TES_TEKNIS', 'PERPANJANG', 'TINJAU_HASIL'],") && llx.includes("TES_TEKNIS: ['KIRIM_TES'],") && !llx.includes("TES_TEKNIS: ['KIRIM_UJIAN'"), true);
  const ppt = readFileSync('src/lib/perpanjang-tautan.ts', 'utf8');
  sesuai('Perpanjang tautan menolak tes teknis milik sesi (diarahkan ke link psikotesnya)', ppt.includes('if (tautan.testSessionId) {'), true);
  const slx = readFileSync('src/lib/screening-link.ts', 'utf8');
  sesuai('Kirim ulang surat tautan menolak tautan tanpa token', slx.includes('if (!baris || !baris.tokenId) return null;'), true);
  sesuai('halaman /s/ menolak tautan tanpa token', /tokenHash/.test(slx.slice(slx.indexOf('export async function bukaTautan('), slx.indexOf('export async function catatAkses('))), true);
  // Cadangan dari tahap tes ditarik kembali (9i butir 6, pilihan a).
  const tarik = slx.slice(slx.indexOf('export async function tarikKeAlurGabung('), slx.indexOf('// MEMBUKA', slx.indexOf('export async function tarikKeAlurGabung(')));
  sesuai('tarik ke alur gabung: psikotes TIDAK diulang (attempt tidak disentuh)', !tarik.includes('testAttempt'), true);
  sesuai('tarik ke alur gabung: keputusan lama dikosongkan, sesi ditandai GABUNG, status dari sesiSelesai()', tarik.includes('hiringDecision: null') && tarik.includes("alur: 'GABUNG'") && tarik.includes('sesiSelesai({ gabung: true'), true);
  sesuai('tarik ke alur gabung: tes teknis lama yang belum dijawab dimatikan, yang baru tanpa token', tarik.includes('data: { expiresAt: new Date() }') && tarik.includes('await buatTesTeknisSesi(tx'), true);
  const rl = readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8');
  // 3 = Batalkan cadangan (sesi LINKED & cadangan umum) + Tambahkan tes teknis ke link (24 November 2026).
  sesuai('Batalkan cadangan & Tambahkan tes teknis memakai penarik yang sama', (rl.match(/await tarikKeAlurGabung\(tx, /g) ?? []).length, 3);
  sesuai('Tambahkan tes teknis: aturan tombol = aturan server (bolehTambahTesTeknis di route & layar)', rl.includes('bolehTambahTesTeknis({') && llx.includes('bolehTambahTesTeknis({'), true);
  sesuai('Tambahkan tes teknis: tanpa jejak cadangan (route tidak menyentuh tahapCadangan)', !rl.slice(rl.indexOf("case 'TAMBAH_TES_TEKNIS'"), rl.indexOf("case 'MUNDUR'")).includes('tahapCadangan'), true);
  sesuai('Batalkan cadangan: jendela kirim tes teknis terbuka sesudahnya (kirimTesTeknis)', rl.includes('kirimTesTeknis:') && llx.includes('j?.kirimTesTeknis'), true);
  sesuai('tarik ke alur gabung: perpanjang sampai 7 hari kalau sisa < 7 hari', tarik.includes('MASA_TES_TEKNIS_LAMA_HARI * HARI') && slx.includes('export const MASA_TES_TEKNIS_LAMA_HARI = 7;'), true);
  const dasarTT = { tab: 'TES_TEKNIS', adaSesi: true, alurGabung: false, adaTautanUjian: false, tesSelesai: 1 };
  sesuai('Tambahkan tes teknis: alur lama, lolos psikotes, tanpa tautan → boleh', bolehTambahTesTeknis(dasarTT).boleh, true);
  sesuai('Tambahkan tes teknis: sudah punya tautan /s/ → tidak', bolehTambahTesTeknis({ ...dasarTT, adaTautanUjian: true }).boleh, false);
  sesuai('Tambahkan tes teknis: sesi sudah gabung → tidak', bolehTambahTesTeknis({ ...dasarTT, alurGabung: true }).boleh, false);
  sesuai('Tambahkan tes teknis: bukan tab Tes teknis → tidak', bolehTambahTesTeknis({ ...dasarTT, tab: 'PSIKOTES' }).boleh, false);
  sesuai('Tambahkan tes teknis: tanpa tes selesai → tidak', bolehTambahTesTeknis({ ...dasarTT, tesSelesai: 0 }).boleh, false);
  // B5 (25 November 2026): tes teknis lama sudah dijawab, menunggu keputusan.
  const dasarB5 = { tab: 'TES_TEKNIS', ujianStatus: 'SETUJU' as const, alurGabung: false };
  sesuai('B5: tes teknis lama dijawab di tab Tes teknis → menunggu keputusan', tesTeknisLamaMenungguKeputusan(dasarB5), true);
  sesuai('B5: dijawab tanpa menyetujui SoW (TIDAK_BERSEDIA) → tetap menunggu keputusan', tesTeknisLamaMenungguKeputusan({ ...dasarB5, ujianStatus: 'TIDAK_BERSEDIA' }), true);
  sesuai('B5: tautan belum dijawab → tidak', tesTeknisLamaMenungguKeputusan({ ...dasarB5, ujianStatus: 'MENUNGGU' }), false);
  sesuai('B5: tanpa tautan tes teknis (B2) → tidak', tesTeknisLamaMenungguKeputusan({ ...dasarB5, ujianStatus: null }), false);
  sesuai('B5: sesi gabung → tidak', tesTeknisLamaMenungguKeputusan({ ...dasarB5, alurGabung: true }), false);
  sesuai('B5: tab lain → tidak', tesTeknisLamaMenungguKeputusan({ ...dasarB5, tab: 'INTERVIEW' }), false);
  const thB5 = readFileSync('src/app/hrd/_ui/TinjauHasilTes.tsx', 'utf8');
  sesuai('B5: baris & jendela memakai aturan yang sama', llx.includes('tesTeknisLamaMenungguKeputusan({') && thB5.includes('tesTeknisLamaMenungguKeputusan({'), true);
  sesuai('B5: baris mendapat tombol utama "Tinjau hasil"', llx.includes("|| tesTeknisLama;") && llx.includes("it.tab === 'PSIKOTES' || tesTeknisLama ? 'Tinjau hasil'"), true);
  sesuai('B5: jendela menyembunyikan lencana keputusan lama & "Keputusan sudah tercatat"', thB5.includes('keputusanLabel[hasil.keputusan] && !tesTeknisLama') && thB5.includes('hasil.keputusan && !tesTeknisLama &&'), true);
  sesuai('B5: judul jendela tidak "Hasil psikotes" saja', thB5.includes("tesTeknisLama ? 'Hasil tes teknis & psikotes'"), true);
  const krTT = readFileSync('src/app/api/hrd/kiriman/route.ts', 'utf8');
  const cabangTT = krTT.slice(krTT.indexOf("if (b.jenis === 'UJIAN') {"), krTT.indexOf("if (b.jenis === 'PRESCREENING') {"));
  sesuai('Kirim tes teknis: catatan surat menyimpan sesinya (kirim ulang di Surat belum terkirim bisa menemukannya)', /catatKirim\(\{[^}]*testSessionId: sesi\.id/.test(cabangTT), true);
  // Kirim link baru (sesudah Sesuaikan tes) punya bug yang sama sampai 24 November
  // 2026 — kini SETIAP catatan surat undangan di route kiriman wajib menyimpan sesinya.
  const catatUndangan = krTT.split('jenis: JenisSurat.UNDANGAN_TEST,').slice(1).map((s) => s.slice(0, s.indexOf('});')));
  sesuai('Semua catatan surat undangan di route kiriman menyimpan sesinya (tes teknis & Kirim link baru)', catatUndangan.length >= 2 && catatUndangan.every((s) => s.includes('testSessionId:')), true);
  const jk = readFileSync('src/app/hrd/_ui/JendelaKirim.tsx', 'utf8');
  sesuai('Jendela Kirim tes teknis menyebut tes yang akan terbuka & tetap tertutup (aturan Perpanjang link)', jk.includes('akan terbuka: {k.tesTerbuka.akanTerbuka.join') && jk.includes('tetap tertutup: ') && krTT.includes('tesTerbuka: await tesTerbukaSesi(l.testSessionId)'), true);
  const SEL = [{ status: 'SUBMITTED' as const }];
  sesuai('Undangan tes teknis: gabung, psikotes selesai, tes teknis belum → template tes teknis', tinggalTesTeknis({ alur: 'GABUNG', attempts: SEL, tesTeknis: { dijawab: false } }), true);
  sesuai('Undangan tes teknis: psikotes belum selesai → undangan psikotes', tinggalTesTeknis({ alur: 'GABUNG', attempts: [{ status: 'IN_PROGRESS' as const }], tesTeknis: { dijawab: false } }), false);
  sesuai('Undangan tes teknis: sesi lama (alur kosong) → undangan psikotes', tinggalTesTeknis({ alur: null, attempts: SEL, tesTeknis: { dijawab: false } }), false);
  sesuai('Undangan tes teknis: lowongan tes teknis saja (tanpa psikotes) → tetap template gabungan', tinggalTesTeknis({ alur: 'GABUNG', attempts: [], tesTeknis: { dijawab: false } }), false);
  sesuai('Undangan tes teknis: tes teknis sudah dijawab → tidak', tinggalTesTeknis({ alur: 'GABUNG', attempts: SEL, tesTeknis: { dijawab: true } }), false);
  // Jendela Kirim tes teknis (Putaran 2): psikotes yang belum dimulai BOLEH masih ada — jendela menyebutnya.
  const SEBAGIAN = [{ status: 'SUBMITTED' as const }, { status: 'NOT_STARTED' as const }];
  sesuai('Jendela kirim tes teknis: psikotes sebagian selesai (sisanya belum dimulai) → boleh', bolehKirimTesTeknisLama({ alur: 'GABUNG', attempts: SEBAGIAN, tesTeknis: { dijawab: false } }), true);
  sesuai('Jendela kirim tes teknis: … tapi bunyi kirim ulang tetap undangan psikotes', tinggalTesTeknis({ alur: 'GABUNG', attempts: SEBAGIAN, tesTeknis: { dijawab: false } }), false);
  sesuai('Jendela kirim tes teknis: belum ada psikotes selesai → tidak', bolehKirimTesTeknisLama({ alur: 'GABUNG', attempts: [{ status: 'NOT_STARTED' as const }], tesTeknis: { dijawab: false } }), false);
  sesuai('Jendela kirim tes teknis: sesi lama (alur kosong) → tidak', bolehKirimTesTeknisLama({ alur: null, attempts: SEL, tesTeknis: { dijawab: false } }), false);
  sesuai('Jendela kirim tes teknis: tes teknis sudah dijawab → tidak', bolehKirimTesTeknisLama({ alur: 'GABUNG', attempts: SEL, tesTeknis: { dijawab: true } }), false);
  const kr = readFileSync('src/app/api/hrd/kiriman/route.ts', 'utf8');
  sesuai('Kirim tes teknis: link /t/ lama disusun ulang, tidak ada link baru', kr.slice(kr.indexOf("if (b.jenis === 'UJIAN') {"), kr.indexOf("if (b.jenis === 'PRESCREENING') {")).includes('rebuildCandidateLink(sesi.tokenId)') && !kr.slice(kr.indexOf("if (b.jenis === 'UJIAN') {"), kr.indexOf("if (b.jenis === 'PRESCREENING') {")).includes('terbitkan'), true);
  const sr = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  sesuai('Kirim ulang undangan: bunyi tes teknis (undangan terakhir / tinggal tes teknis) memakai template tes teknis', sr.includes('naskahEmailTesTeknis({') && sr.includes('kirimUlangBerbunyiTesTeknis(params.sessionId)'), true);
  sesuai('Surat belum terkirim: undangan sesi tinggal tes teknis memakai template tes teknis', readFileSync('src/lib/pengiriman.ts', 'utf8').includes('naskahEmailTesTeknis({'), true);
  sesuai('Batalkan cadangan umum hanya menarik yang dicadangkan dari Psikotes / Tes teknis', rl.includes("if (lamaran.tahapCadangan === 'PSIKOTES' || lamaran.tahapCadangan === 'TES_TEKNIS') {"), true);
}

// ── 9j Tahap 4: aksi tab Interview (`interview-aksi.ts`) ──
{
  const jam = new Date('2026-11-05T03:00:00.000Z');
  const lalu = new Date('2026-11-05T02:00:00.000Z');
  const nanti = new Date('2026-11-05T04:00:00.000Z');
  const d = (over: Partial<DasarAksiInterview> = {}): DasarAksiInterview => ({ tab: 'INTERVIEW', interviewAt: lalu, tidakHadir: false, ...over });
  const jawab = (b: { boleh: boolean; sebab?: string }) => (b.boleh ? 'boleh' : b.sebab);
  // Jawaban benturan 7: tandai tidak hadir hanya SESUDAH jam mulai.
  sesuai('tandai tidak hadir: sudah mulai → boleh', jawab(bolehTandaiTidakHadir(d(), jam)), 'boleh');
  sesuai('tandai tidak hadir: tepat jam mulai → boleh', jawab(bolehTandaiTidakHadir(d({ interviewAt: jam }), jam)), 'boleh');
  sesuai('tandai tidak hadir: belum mulai → ditolak', jawab(bolehTandaiTidakHadir(d({ interviewAt: nanti }), jam)), 'Interviewnya belum dimulai.');
  sesuai('tandai tidak hadir: tanpa jadwal → ditolak', jawab(bolehTandaiTidakHadir(d({ interviewAt: null }), jam)), 'Belum ada jadwal interview.');
  sesuai('tandai tidak hadir: sudah bertanda → ditolak', jawab(bolehTandaiTidakHadir(d({ tidakHadir: true }), jam)), 'Sudah bertanda tidak hadir.');
  sesuai('tandai tidak hadir: di luar tab Interview → ditolak', bolehTandaiTidakHadir(d({ tab: 'OFFERING' }), jam).boleh, false);
  // Jawaban benturan 5: HRD boleh menghapus tanda (dari HRD maupun penilai).
  sesuai('hapus tanda: bertanda → boleh', bolehHapusTidakHadir(d({ tidakHadir: true })).boleh, true);
  sesuai('hapus tanda: tidak bertanda → ditolak', bolehHapusTidakHadir(d()).boleh, false);
  // Jawaban benturan 9: Pindahkan ke Offering hanya kalau jadwal sudah dimulai.
  sesuai('ke Offering: sudah mulai → boleh', jawab(bolehPindahOffering(d(), jam)), 'boleh');
  sesuai('ke Offering: belum mulai → dilewati', jawab(bolehPindahOffering(d({ interviewAt: nanti }), jam)), 'Interviewnya belum dimulai.');
  sesuai('ke Offering: belum dijadwalkan → dilewati', jawab(bolehPindahOffering(d({ interviewAt: null }), jam)), 'Belum ada jadwal interview.');
  // Keputusan pemilik 5 Nov (laporan Tahap 4, butir 1): aturan DIPERTAHANKAN; pesannya
  // menyarankan kedua jalan keluar.
  sesuai('ke Offering: bertanda tidak hadir → dilewati, pesan menyarankan Jadwalkan ulang / Hapus tanda', jawab(bolehPindahOffering(d({ tidakHadir: true }), jam)), 'Bertanda tidak hadir. Pilih “Jadwalkan ulang”, atau “Hapus tanda tidak hadir” kalau tandanya keliru.');
  sesuai('ke Offering: di luar tab Interview → dilewati', bolehPindahOffering(d({ tab: 'PSIKOTES' }), jam).boleh, false);
  // T087: hasil interview lewat INTERVIEW_OUTCOME ikut dijaga jam mulai (server).
  sesuai('T087 hasil Lolos sebelum jam mulai → ditolak', jawab(bolehHasilInterview('PASSED', nanti, jam)), 'Interviewnya belum dimulai.');
  sesuai('T087 hasil Tidak hadir sebelum jam mulai → ditolak', bolehHasilInterview('NO_SHOW', nanti, jam).boleh, false);
  sesuai('T087 hasil Lanjut putaran tanpa jadwal → ditolak', jawab(bolehHasilInterview('NEXT_ROUND', null, jam)), 'Belum ada jadwal interview.');
  sesuai('T087 hasil Lolos sesudah jam mulai → boleh', bolehHasilInterview('PASSED', d().interviewAt, jam).boleh, true);
  sesuai('T087 Tidak lolos & mencabut tidak dijaga jam', bolehHasilInterview('FAILED', nanti, jam).boleh && bolehHasilInterview(null, null, jam).boleh, true);
  // Layar & server memakai aturan yang SAMA (bukan salinan).
  const pl = readFileSync('src/lib/pipeline.ts', 'utf8');
  sesuai('T087 server: setHasilInterview memakai bolehHasilInterview()', pl.includes('bolehHasilInterview(hasil, sesi.interviewAt, new Date())'), true);
  // T065: Offering satu jalan — penawaran terkirim → Kandidat menolak tawaran; belum → Mengundurkan diri.
  sesuai('T065 menolak dari SENT → boleh', bolehTolakTawaran('DECLINED', 'SENT'), true);
  sesuai('T065 menolak dari PREPARED → ditolak', bolehTolakTawaran('DECLINED', 'PREPARED'), false);
  sesuai('T065 menolak tanpa penawaran → ditolak', bolehTolakTawaran('DECLINED', null), false);
  sesuai('T065 status lain tidak dijaga', bolehTolakTawaran('ACCEPTED', 'SENT') && bolehTolakTawaran('SENT', 'PREPARED'), true);
  sesuai('T065 menu: Offering + SENT → Kandidat menolak tawaran', mundurLewatTolakTawaran('OFFERING', 'SENT'), true);
  sesuai('T065 menu: Offering + PREPARED → Mengundurkan diri', mundurLewatTolakTawaran('OFFERING', 'PREPARED'), false);
  sesuai('T065 menu: tab lain → Mengundurkan diri', mundurLewatTolakTawaran('INTERVIEW', 'SENT'), false);
  sesuai('T065 server: setPenawaran memakai bolehTolakTawaran()', pl.includes('bolehTolakTawaran(status, p?.offerStatus ?? null)'), true);
  sesuai('T065 server: MUNDUR menolak Offering terkirim', readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8').includes('mundurLewatTolakTawaran(tahapKeluar'), true);
  sesuai('server: tanda tidak hadir memakai interview-aksi', pl.includes('bolehTandaiTidakHadir(dasar, sekarang)') && pl.includes('bolehHapusTidakHadir(dasar)'), true);
  sesuai('server: ke Offering memakai interview-aksi lalu setHasilInterview PASSED', pl.includes('bolehPindahOffering(') && pl.includes('hasil: InterviewOutcome.PASSED'), true);
  sesuai('server: tanda/hapus tercatat di riwayat beserta siapa', pl.includes("keadaan: tandai ? 'tidak_hadir' : 'tidak_hadir_dihapus',") && pl.includes('olehId,'), true);
  const pg = readFileSync('src/app/hrd/lamaran/page.tsx', 'utf8');
  sesuai('layar: boleh-tidaknya dihitung server dengan aturan yang sama', pg.includes('bolehTandaiTidakHadir(dasar, sekarang)') && pg.includes('bolehPindahOffering(dasar, sekarang)'), true);
  const ll = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  // Jawaban benturan 16 & 9j butir 2: "Ubah jadwal", "Kirim WA undangan", "Buka sesinya" dibuang dari Interview.
  sesuai('Interview: tindakan baris sesuai 9j', ll.includes("INTERVIEW: ['ATUR_JADWAL', 'INTERVIEW_LANGSUNG', 'TINJAU_HASIL', 'KIRIM_ULANG_INTERVIEW', 'TANDA_TIDAK_HADIR'],"), true);
  sesuai('Interview: "Ubah jadwal" tidak ada lagi', ll.includes("'Ubah jadwal'"), false);
  sesuai('Interview: aksi massal sesuai 9j butir 3', ll.includes("INTERVIEW: ['ATUR_JADWAL_MASSAL', 'PINDAH_OFFERING', 'TUNDA', 'TIDAK_LOLOS'],"), true);
  sesuai('Interview: chip keadaan', KEADAAN_BERCHIP_INTERVIEW.join(), 'BELUM_DIJADWALKAN,TERJADWAL,SURAT_TERTAHAN,PERLU_KEPUTUSAN,TIDAK_HADIR');
}

// ── Tabel pakem Progress rekrutmen (9j, disetujui pemilik 5 November 2026) ──
// Semua tab memakai SATU kerangka kolom; yang berubah antar tab hanya isi.
{
  sesuai(
    'tabel pakem: urutan kolom sama untuk semua tab',
    KOLOM_PAKEM.map((k) => k.kunci).join(),
    'pilih,pelamar,status,khusus,posisi,diterima,cv,tindakan',
  );
  sesuai(
    'tabel pakem: lebar disetujui (px)',
    KOLOM_PAKEM.map((k) => k.lebar).join(),
    '44,214,246,186,140,152,145,248',
  );
  sesuai('tabel pakem: jumlah lebar = ruang tabel 1440px (1375)', LEBAR_DASAR, 1375);
  sesuai('tabel pakem: hanya Pelamar & Posisi yang melebar', KOLOM_PAKEM.filter((k) => k.melebar).map((k) => k.kunci).join(), 'pelamar,posisi');
  sesuai('tabel pakem: tinggi baris 78, baris bilah 54', `${TINGGI_BARIS},${TINGGI_BILAH}`, '78,54');
  sesuai(
    'tabel pakem: kolom khusus tiap tab',
    ([...TAB_PERJALANAN, ...TAB_TERTUTUP] as TabLamaran[]).map((t) => `${t}:${JUDUL_KHUSUS[t]}`).join(),
    'BELUM_SCREENING:Sumber,LOLOS_CV:Prescreening,PSIKOTES:Progres tes,TES_TEKNIS:Progres tes,INTERVIEW:Jadwal interview,OFFERING:Penawaran,BERGABUNG:Tanggal masuk,CADANGAN:Dicadangkan,MENGUNDURKAN_DIRI:Mundur,TIDAK_LOLOS:Alasan',
  );
  const nt = (t: string) => tabLamaranLabel[t as TabLamaran]?.text ?? t;
  const B: BahanKolomKhusus = {
    sumber: 'Email', subjek: 'Lamaran - Admin Gudang - Rina', diterimaPada: '2026-11-05T01:53:00.000Z',
    prescreening: null, tes: null, jadwal: null, penawaran: null, bergabung: null,
    tahapCadangan: null, cadanganPada: null, cadanganAlasan: null, tahapKeluar: null, keluarPada: null, keluarAlasan: null, alasan: null,
  };
  const ks = (tab: TabLamaran, b: Partial<BahanKolomKhusus> = {}) => {
    const k = isiKolomKhusus(tab, { ...B, ...b }, nt);
    return [k.baris1, k.baris2, k.sorot].join(' | ');
  };
  sesuai('kolom khusus Inbox: sumber · tanggal email, subjek saat disorot', ks('BELUM_SCREENING'), 'Email | 5 Nov 2026 | Lamaran - Admin Gudang - Rina');
  sesuai('kolom khusus Lolos CV: belum dikirim', ks('LOLOS_CV'), 'Belum dikirim |  | ');
  sesuai('kolom khusus Lolos CV: template WA', ks('LOLOS_CV', { prescreening: { kanal: 'WHATSAPP', pada: '2026-11-05T03:32:00.000Z' } }), 'Template WA | 5 Nov 2026, 10.32 | Template WA · dibuka 5 Nov 2026, 10.32'); // #5: WA = jam dibuka
  sesuai('kolom khusus Lolos CV: form lewat email', ks('LOLOS_CV', { prescreening: { kanal: 'APLIKASI', pada: '2026-11-05T03:32:00.000Z', saluran: { email: true, wa: false, antrean: false } } }).split(' | ')[0], 'Form · Email');
  sesuai('kolom khusus Lolos CV: form lewat WA', ks('LOLOS_CV', { prescreening: { kanal: 'APLIKASI', pada: '2026-11-05T03:32:00.000Z', saluran: { email: false, wa: true, antrean: false } } }).split(' | ')[0], 'Form · WA');
  sesuai('kolom khusus Lolos CV: form di antrean WA = belum dikirim', ks('LOLOS_CV', { prescreening: { kanal: 'APLIKASI', pada: '2026-11-05T03:32:00.000Z', saluran: { email: false, wa: false, antrean: true } } }).split(' | ').slice(0, 2).join(' | '), 'Form · WA | belum dikirim');
  sesuai('kolom khusus Lolos CV: saluran tak tercatat → "Form" saja (tidak ditebak)', ks('LOLOS_CV', { prescreening: { kanal: 'APLIKASI', pada: '2026-11-05T03:32:00.000Z' } }).split(' | ')[0], 'Form');
  sesuai('kolom khusus Psikotes: progres + dikirim (titik di baris 2)', ks('PSIKOTES', { tes: { selesai: 3, total: 5, linkDikirimPada: '2026-11-04T03:00:00.000Z' } }), '3/5 tes selesai | Form | Form · dikirim 4 Nov 2026');
  sesuai('kolom khusus Psikotes: cara kirim di baris 2', ks('PSIKOTES', { tes: { selesai: 3, total: 5, linkDikirimPada: '2026-11-04T03:00:00.000Z', saluran: { email: true, wa: true, antrean: false } } }), '3/5 tes selesai | Form · Email & WA | Form · Email & WA · dikirim 4 Nov 2026');
  sesuai('kolom khusus Interview: jenis tidak ditebak', ks('INTERVIEW', { jadwal: { pada: '2026-11-07T03:00:00.000Z', jenis: null, lokasi: 'R. Rapat 2' } }), '7 Nov 2026, 10.00 WIB | R. Rapat 2 | R. Rapat 2');
  sesuai('kolom khusus Offering: dikirim + tanggal', ks('OFFERING', { penawaran: { status: 'SENT', dikirimPada: '2026-11-05T03:00:00.000Z', dijawabPada: null } }), 'Dikirim | 5 Nov 2026 | ');
  sesuai('kolom khusus Bergabung: belum dicatat', ks('BERGABUNG'), 'Tanggal belum dicatat |  | ');
  sesuai('kolom khusus Cadangan: tahap · tanggal, alasan disorot', ks('CADANGAN', { tahapCadangan: 'INTERVIEW', cadanganPada: '2026-11-05T03:00:00.000Z', cadanganAlasan: 'Kuota penuh' }), 'Di Interview | 5 Nov 2026 | Kuota penuh');
  sesuai('kolom khusus Tidak lolos: alasan · gugur di', ks('TIDAK_LOLOS', { alasan: 'Berkas tidak lengkap', tahapKeluar: 'BELUM_SCREENING', keluarPada: '2026-11-05T03:00:00.000Z' }), 'Berkas tidak lengkap | Gugur di Inbox · 5 Nov 2026 | ');

  // Layar memakai kerangka itu, tidak menyusun kolom sendiri per tab.
  const ll = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8').split('\r\n').join('\n');
  sesuai('tabel pakem: colgroup dari kolomTab(tab) (pakem + pengecualian Lolos CV)', ll.includes('{kolomTab(tab).map((k) => (\n            <col key={k.kunci} style={{ width: lebarCss(k) }} />'), true);
  sesuai('tabel pakem: tidak ada kolom yang muncul-hilang per tab', /adaJadwal|KOLOM_TABEL\b/.test(ll), false);
  const thead = ll.slice(ll.indexOf('<thead className="sticky top-0 z-10">'), ll.indexOf('</thead>'));
  sesuai('tabel pakem: kepala kolom = jumlah kolom kerangka', (thead.match(/<th scope="col"/g) ?? []).length, KOLOM_PAKEM.length);
  sesuai('tabel pakem: kepala tidak bersyarat tab', /\{\s*\w+\s*&&\s*\(\s*<th/.test(thead), false);
  const aBaris = ll.indexOf('className={`align-top transition-colors');
  const baris = ll.slice(aBaris, ll.indexOf('</tr>', aBaris));
  sesuai('tabel pakem: satu baris = satu <td> per kolom kerangka', (baris.match(/<td\b/g) ?? []).length, KOLOM_PAKEM.length);
  sesuai('tabel pakem: centang selalu ada (mati di tab tanpa aksi massal)', baris.includes('disabled={MASSAL_TAB[it.tab].length === 0}'), true);
  const kerangka = ll.slice(ll.indexOf('{memuat ? ('), ll.indexOf(') : (', ll.indexOf('{memuat ? (')));
  sesuai('tabel pakem: baris kerangka "sedang memuat" memakai kolom yang sama', kerangka.includes('kolomTab(tab).map((k) => (') && kerangka.includes('h-[78px]'), true);
  // Pengecualian TERTULIS (27 Nov 2026, keputusan pemilik): Lolos CV tanpa kolom khusus;
  // Status melebar selebar kolom itu — garis kolom lain & lebar tabel tidak bergeser.
  const lc = kolomTab('LOLOS_CV');
  sesuai('Lolos CV: kolom khusus dibuang, lainnya tetap', lc.map((k) => k.kunci).join(), 'pilih,pelamar,status,posisi,diterima,cv,tindakan');
  // Putaran 2 (27 Nov 2026): 186px kolom yang dibuang dibagi Status +86, Posisi +100.
  sesuai('Lolos CV: Status = 246 + 86', lc.find((k) => k.kunci === 'status')?.lebar, 332);
  sesuai('Lolos CV: Posisi = 140 + 100', lc.find((k) => k.kunci === 'posisi')?.lebar, 240);
  sesuai('Lolos CV: "Template prescreening belum ada" di Status, bukan di Posisi', ll.includes("teks: 'Template prescreening belum ada'") && !ll.includes('>template prescreening belum ada<'), true);
  sesuai('Lolos CV: lebar tabel tetap 1375', lc.reduce((n, k) => n + k.lebar, 0), LEBAR_DASAR);
  // 8 Desember 2026 (keputusan pemilik): Inbox tanpa Status & Sumber; tab tertutup tanpa Status.
  sesuai('tanpa kolom khusus: Lolos CV & Inbox saja', TAB_TANPA_KHUSUS.join(), 'LOLOS_CV,BELUM_SCREENING');
  sesuai('tanpa kolom Status: Inbox & tiga tab tertutup saja', TAB_TANPA_STATUS.join(), 'BELUM_SCREENING,CADANGAN,MENGUNDURKAN_DIRI,TIDAK_LOLOS');
  sesuai('Inbox: tanpa Status & Sumber', kolomTab('BELUM_SCREENING').map((k) => k.kunci).join(), 'pilih,pelamar,posisi,diterima,cv,tindakan');
  for (const t of ['CADANGAN', 'MENGUNDURKAN_DIRI', 'TIDAK_LOLOS'] as const) sesuai(t + ': tanpa Status, kolom alasan/tahap tetap', kolomTab(t).map((k) => k.kunci).join(), 'pilih,pelamar,khusus,posisi,diterima,cv,tindakan');
  for (const t of [...TAB_PERJALANAN, ...TAB_TERTUTUP] as TabLamaran[]) sesuai('lebar tabel tetap: ' + t, kolomTab(t).reduce((n, k) => n + k.lebar, 0), LEBAR_DASAR);
  for (const t of ['PSIKOTES', 'INTERVIEW', 'OFFERING', 'BERGABUNG'] as const) sesuai(t + ': Status & kolom khusus tetap', kolomTab(t) === KOLOM_PAKEM, true);
  sesuai('peringatan tab tanpa Status pindah ke strip', ll.includes('penandaStrip(it.tab, status)') && ll.includes('penanda={penanda}'), true);
  sesuai('tab lain memakai kerangka pakem apa adanya', kolomTab('PSIKOTES') === KOLOM_PAKEM, true);
  sesuai('Lolos CV: cara kirim + tanggal pindah ke baris 2 Status', ll.includes("if (!sub && it.tab === 'LOLOS_CV' && it.khusus.baris1 !== 'Belum dikirim') {"), true);
  sesuai('tabel pakem: tinggi area tabel tetap + ruang scrollbar', ll.includes('h-[669px] overflow-auto [container-type:inline-size] [scrollbar-gutter:stable]'), true);
  // 23 November 2026 (keputusan pemilik): satu slot 54 px — bilah massal ATAU baris saringan.
  sesuai('tabel pakem: slot 54px = bilah massal atau baris saringan', ll.includes('<div className="h-[54px]">') && ll.includes('terpilih.length > 0 ? ('), true);
  sesuai('tabel pakem: baris saringan satu baris setinggi tetap (tabel tidak turun)', ll.includes('flex h-[54px] flex-nowrap items-center gap-2 overflow-x-auto'), true);
  sesuai('tombol Offering dipendekkan ("Catat jawaban")', ll.includes("'Catat jawaban penawaran'"), false);
  sesuai('tombol utama baris memakai ukuran mockup', ll.includes("utama?.gambar(kelasTombol('utama', 'baris'))"), true);
  // Ikon catatan di samping nama (5 November 2026): di baris nama yang sama, tanpa baris tambahan.
  // 9j Tahap 5–6: jendela baru tersambung; tombol massal tidak lagi mati.
  sesuai('Interview: Atur jadwal massal aktif (jendela 9j)', !ll.includes('Jendela jadwal massal menyusul (Tahap 5)') && ll.includes('<JendelaJadwal'), true);
  sesuai('Interview: Jadwalkan ulang & Kirim ulang undangan ke jendela baru', ll.includes('? setUlangFor(it)') && ll.includes('onClick={() => setKirimUlangFor(it)}'), true);
  sesuai('ikon catatan di baris nama, tidak menambah baris', baris.includes('<IconCatatan className="h-3.5 w-3.5" />') && !/adaPanel =[^;]*it.note/.test(ll), true);
}
// ============================================================
// Lamaran ganda & kolom Status (13 November 2026) — keduanya murni, dan
// keduanya menentukan apa yang terbaca di setiap baris Progress rekrutmen.
// ============================================================
console.log('\nLamaran lain dari email yang sama:');
{
  sesuai('email disamakan huruf kecil & spasi tepi', kunciEmail('  Ainur.R@Gmail.com '), 'ainur.r@gmail.com');
  sesuai('hrd@infarm.co.id TIDAK dicocokkan (CV terusan HRD, banyak orang)', kunciEmail('HRD@infarm.co.id'), null);
  sesuai('email kosong tidak dicocokkan', kunciEmail('  '), null);
  sesuai('nomor dicocokkan 9 angka terakhir (08… = +62…)', kunciNomorPendek('0812-3456-7890'), kunciNomorPendek('+62 812 3456 7890'));
  sesuai('nomor terlalu pendek tidak dicocokkan', kunciNomorPendek('12345'), null);
  sesuai('Cadangan dihitung berjalan', lainBerjalan('CADANGAN'), true);
  for (const tab of ['TIDAK_LOLOS', 'MENGUNDURKAN_DIRI', 'BERGABUNG'] as const) {
    sesuai(`${tab} = riwayat`, lainBerjalan(tab), false);
  }
}

// ============================================================
// Lamaran ganda & Pernah melamar (27 November 2026, keputusan pemilik).
// ============================================================
console.log('\nLamaran ganda — calon utama, syarat, pernah melamar:');
{
  const kData = kunciPosisi({ positionId: 'pos-da', namaLowongan: 'Internship Data Analyst' });
  const kLain = kunciPosisi({ positionId: 'pos-tm', namaLowongan: 'Freelance Telemarketing' });
  sesuai('posisi sama dibanding id kalau keduanya dipetakan', posisiSama(kData, kunciPosisi({ positionId: 'pos-da', namaLowongan: 'nama lain' })), true);
  sesuai('posisi beda tidak sama', posisiSama(kData, kLain), false);
  sesuai('ketikan sama (huruf besar & spasi diabaikan) = posisi sama', posisiSama(kunciPosisi({ positionId: null, positionApplied: ' Data  Analyst' }), kunciPosisi({ positionId: null, positionApplied: 'data analyst' })), true);
  sesuai('ketikan kosong tidak pernah sama', posisiSama(kunciPosisi({ positionId: null }), kunciPosisi({ positionId: null })), false);
  const l = (id: string, tab: TabLamaran, tgl: string, o: Partial<LamaranLain> = {}): LamaranLain => ({
    id, tab, receivedAt: tgl, posisi: 'Internship Data Analyst', dipetakan: true, tahapKeluar: null, alasan: null, ganda: false, gandaDariId: null,
    kunciPosisi: kData, dikenali: 'email', sumber: 'Email lamaran', keluarPada: null, tahapCadangan: null, psikotes: null, adaHasil: false, ...o,
  });
  const ini = (tab: TabLamaran, o: Partial<LamaranIni> = {}): LamaranIni => ({
    id: 'ini', tab, tahapCadangan: null, receivedAt: '2026-11-20T03:00:00.000Z', kunciPosisi: kData, adaHasil: false, sedangMengerjakan: false, ...o,
  });
  const a = l('a', 'PSIKOTES', '2026-11-01T03:00:00.000Z');
  sesuai('dua lamaran, posisi sama, utama lebih jauh → calon = utama', calonUtama(ini('BELUM_SCREENING'), [a]).map((x) => x.id).join(), 'a');
  sesuai('lamaran yang paling jauh sendiri TIDAK berkapsul', calonUtama({ ...ini('PSIKOTES'), id: 'a' }, [l('ini', 'BELUM_SCREENING', '2026-11-20T03:00:00.000Z')]).length, 0);
  sesuai('posisi beda → bukan ganda', calonUtama(ini('BELUM_SCREENING'), [l('a', 'PSIKOTES', a.receivedAt, { kunciPosisi: kLain })]).length, 0);
  sesuai('lamaran lain yang sudah Tidak lolos → bukan ganda', calonUtama(ini('BELUM_SCREENING'), [l('a', 'TIDAK_LOLOS', a.receivedAt)]).length, 0);
  sesuai('lamaran lain yang GANDA tidak jadi utama', calonUtama(ini('BELUM_SCREENING'), [l('a', 'PSIKOTES', a.receivedAt, { ganda: true })]).length, 0);
  sesuai('Cadangan dihitung di tahap tempat dicadangkan', calonUtama(ini('PSIKOTES'), [l('a', 'CADANGAN', a.receivedAt, { tahapCadangan: 'LOLOS_CV' })]).length, 0);
  // Tiga lamaran: dua sama jauh di Psikotes → keduanya dikembalikan, HRD memilih.
  const tiga = [l('a', 'PSIKOTES', '2026-11-01T03:00:00.000Z'), l('b', 'PSIKOTES', '2026-10-01T03:00:00.000Z'), l('c', 'LOLOS_CV', '2026-11-10T03:00:00.000Z')];
  sesuai('tiga lamaran: yang sama jauh semuanya calon, terlama dulu', calonUtama(ini('BELUM_SCREENING'), tiga).map((x) => x.id).join(), 'b,a');
  sesuai('tahap sama jauh → keduanya berkapsul (HRD memutuskan)', calonUtama(ini('PSIKOTES'), [a]).map((x) => x.id).join(), 'a');
  // 28 Nov 2026 (keputusan pemilik): lamaran yang TERTINGGAL selalu boleh ditandai, walau
  // sudah punya hasil — hasilnya tetap tersimpan; HRD diberi catatan, bukan penghalang.
  const lebihJauh = l('j', 'PSIKOTES', '2026-11-01T03:00:00.000Z');
  sesuai('tertinggal + sudah punya hasil → BOLEH ditandai', sebabTidakBolehGanda(ini('LOLOS_CV', { adaHasil: true, sebutanHasil: 'mengirim jawaban prescreening' }), lebihJauh, [lebihJauh]), null);
  sesuai('catatan menyebut hasilnya', catatanGanda({ adaHasil: true, sebutanHasil: 'mengirim jawaban prescreening' }),
    'Kandidat sudah mengirim jawaban prescreening di lamaran ini. Hasilnya tetap tersimpan; penandaan bisa dibatalkan.');
  sesuai('belum punya hasil → tanpa catatan', catatanGanda({ adaHasil: false }), null);
  sesuai('lamaran yang lebih maju TIDAK boleh jadi yang ditandai (pasangannya bukan utama)', sebabTidakBolehGanda(ini('PSIKOTES'), l('t', 'LOLOS_CV', '2026-11-07T03:00:00.000Z'), [l('t', 'LOLOS_CV', '2026-11-07T03:00:00.000Z')]) !== null, true);
  // Kapsul di KEDUA lamaran, melompat ke pasangannya (pasanganGanda()).
  const tinggal = l('t', 'LOLOS_CV', '2026-11-07T03:00:00.000Z');
  const majuP = pasanganGanda(ini('PSIKOTES'), [tinggal]);
  sesuai('lamaran lebih maju: berkapsul, pasangan = yang tertinggal', [majuP.pasangan.map((x) => x.id).join(), majuP.lebihMaju].join('|'), 't|true');
  const tinggalP = pasanganGanda(ini('LOLOS_CV'), [lebihJauh]);
  sesuai('lamaran tertinggal: berkapsul, pasangan = yang lebih maju', [tinggalP.pasangan.map((x) => x.id).join(), tinggalP.lebihMaju].join('|'), 'j|false');
  sesuai('setara: pasangan = calon utama, bukan "lebih maju"', [pasanganGanda(ini('PSIKOTES'), [a]).pasangan.map((x) => x.id).join(), pasanganGanda(ini('PSIKOTES'), [a]).lebihMaju].join('|'), 'a|false');
  sesuai('posisi beda / tidak berjalan / GANDA → tanpa kapsul', [
    pasanganGanda(ini('PSIKOTES'), [l('x', 'LOLOS_CV', a.receivedAt, { kunciPosisi: kLain })]).pasangan.length,
    pasanganGanda(ini('PSIKOTES'), [l('x', 'TIDAK_LOLOS', a.receivedAt)]).pasangan.length,
    pasanganGanda(ini('PSIKOTES'), [l('x', 'LOLOS_CV', a.receivedAt, { ganda: true })]).pasangan.length,
    pasanganGanda(ini('TIDAK_LOLOS'), [tinggal]).pasangan.length,
  ].join(), '0,0,0,0');
  sesuai('dua lamaran tertinggal: keduanya pasangan, terlama dulu', pasanganGanda(ini('PSIKOTES'), [l('b', 'LOLOS_CV', '2026-11-10T03:00:00.000Z'), tinggal]).pasangan.map((x) => x.id).join(), 't,b');
  // 28 Nov 2026 (keputusan pemilik): pada tahap yang SAMA, lamaran yang punya hasil diutamakan.
  const sudahHasil = l('h', 'LOLOS_CV', '2026-11-27T03:00:00.000Z', { adaHasil: true });
  sesuai('tahap sama: lamaran lain punya hasil → ia utama, lamaran ini berkapsul', calonUtama(ini('LOLOS_CV'), [sudahHasil]).map((x) => x.id).join(), 'h');
  sesuai('tahap sama: lamaran ini punya hasil, yang lain belum → lamaran ini TIDAK berkapsul', calonUtama(ini('LOLOS_CV', { adaHasil: true }), [l('b', 'LOLOS_CV', '2026-11-07T03:00:00.000Z')]).length, 0);
  sesuai('tahap sama, keduanya punya hasil → keduanya berkapsul (HRD memutuskan)', calonUtama(ini('LOLOS_CV', { adaHasil: true }), [sudahHasil]).map((x) => x.id).join(), 'h');
  sesuai('hasil TIDAK mengalahkan tahap lebih jauh', calonUtama(ini('LOLOS_CV', { adaHasil: true }), [a]).map((x) => x.id).join(), 'a');
  sesuai('di antara dua calon setahap, yang punya hasil dipilih', calonUtama(ini('BELUM_SCREENING'), [l('b', 'LOLOS_CV', '2026-11-07T03:00:00.000Z'), sudahHasil]).map((x) => x.id).join(), 'h');
  sesuai('sedang mengerjakan tes → ditolak', sebabTidakBolehGanda(ini('PSIKOTES', { sedangMengerjakan: true }), a, [a])?.startsWith('Kandidat sedang mengerjakan'), true);
  sesuai('utama yang tidak memenuhi syarat ditolak server', sebabTidakBolehGanda(ini('INTERVIEW'), a, [a]) !== null, true);
  sesuai('utama sah → boleh', sebabTidakBolehGanda(ini('BELUM_SCREENING'), a, [a]), null);
  // Pernah melamar: lamaran SEBELUMNYA terbaru, posisi apa pun, GANDA tidak dihitung.
  const sebelum = [l('x', 'TIDAK_LOLOS', '2026-04-01T03:00:00.000Z', { kunciPosisi: kLain }), l('y', 'TIDAK_LOLOS', '2026-10-31T03:00:00.000Z', { ganda: true })];
  sesuai('pernah melamar: lintas posisi, GANDA dilewati', pernahMelamar(ini('BELUM_SCREENING'), sebelum)?.id, 'x');
  sesuai('lamaran SESUDAH ini tidak dihitung', pernahMelamar({ id: 'ini', receivedAt: '2026-03-01T03:00:00.000Z' }, sebelum), null);
  const kini = new Date('2026-11-27T05:00:00.000Z');
  sesuai('bunyi 20 hari lalu', bunyiPernahMelamar('2026-11-07T05:00:00.000Z', kini), 'Pernah melamar 20 hari lalu');
  sesuai('bunyi 1 bulan lalu', bunyiPernahMelamar('2026-10-27T05:00:00.000Z', kini), 'Pernah melamar 1 bulan lalu');
  sesuai('bunyi 7 bulan lalu', bunyiPernahMelamar('2026-04-20T05:00:00.000Z', kini), 'Pernah melamar 7 bulan lalu');
  sesuai('bunyi 1 tahun lalu', bunyiPernahMelamar('2025-11-20T05:00:00.000Z', kini), 'Pernah melamar 1 tahun lalu');
  // Riwayat lamaran (R-02): kalimat contoh mockup, persis.
  const teks = (ps: { teks: string }[]) => ps.map((x) => x.teks).join('');
  const gudang = l('g', 'TIDAK_LOLOS', '2026-04-18T03:00:00.000Z', {
    posisi: 'Staff Admin Gudang', tahapKeluar: 'PSIKOTES', keluarPada: '2026-05-02T03:00:00.000Z', alasan: 'Teknis belum sesuai',
    sumber: 'Email', psikotes: { sesiId: 's', selesai: 5, total: 5, pada: '2026-04-24T03:00:00.000Z' },
  });
  sesuai(
    'R-02 paragraf pertama = mockup (nama tab asli "Psikotes & Tes teknis")',
    teks(kalimatRiwayatLamaran('Agus', gudang, true)),
    'Agus pernah melamar posisi Staff Admin Gudang pada 18 April 2026 lewat email. Lamaran itu lolos CV, lalu mengerjakan psikotes pada 24 April 2026 dan menyelesaikan 5 dari 5 tes. Pada 2 Mei 2026 lamaran tersebut dinyatakan tidak lolos di tahap Psikotes & Tes teknis dengan alasan teknis belum sesuai. Kandidat dikenali dari alamat email yang sama.',
  );
  const sales = l('s', 'TIDAK_LOLOS', '2026-01-10T03:00:00.000Z', {
    posisi: 'Sales Lapangan', tahapKeluar: 'BELUM_SCREENING', keluarPada: '2026-01-12T03:00:00.000Z', alasan: 'Berkas tidak lengkap', sumber: 'Glints', dikenali: 'nomor',
  });
  sesuai(
    'R-02 paragraf berikutnya sama dengan mockup',
    teks(kalimatRiwayatLamaran('Agus', sales, false)),
    'Sebelumnya, pada 10 Januari 2026, Agus melamar posisi Sales Lapangan lewat Glints. Lamaran itu tidak lolos di tahap CV pada 12 Januari 2026 dengan alasan berkas tidak lengkap. Kandidat dikenali dari nomor HP yang sama.',
  );
  sesuai('R-02: yang masih berjalan disebut tahapnya', teks(kalimatRiwayatLamaran('Agus', l('r', 'INTERVIEW', '2026-10-01T03:00:00.000Z'), true)).includes('masih berjalan, sekarang di tahap Interview'), true);
  sesuai(
    'R-02: urutan terbaru dulu, GANDA & lamaran sesudahnya tidak ikut',
    lamaranSebelumnya(ini('BELUM_SCREENING'), [sales, gudang, l('y', 'TIDAK_LOLOS', '2026-10-31T03:00:00.000Z', { ganda: true }), l('z', 'BELUM_SCREENING', '2026-11-25T03:00:00.000Z')]).map((x) => x.id).join(),
    'g,s',
  );
  // Putaran 2 (27 Nov 2026): SATU bagian riwayat — sebelum, sesudah, dan GANDA, terbaru dulu.
  const gTanda = l('y', 'TIDAK_LOLOS', '2026-10-31T03:00:00.000Z', { ganda: true, gandaDariId: 'ini', gandaPada: '2026-11-27T03:00:00.000Z', gandaOleh: 'Ainur', posisi: 'Data Analyst', sumber: 'Email' });
  const susun = susunRiwayatLamaran(ini('BELUM_SCREENING'), [sales, gudang, gTanda, l('z', 'BELUM_SCREENING', '2026-11-25T03:00:00.000Z')]);
  sesuai('riwayat satu bagian: semua lamaran lain, terbaru dulu', susun.map((b) => `${b.l.id}:${b.jenis}`).join(), 'z:sesudah,y:ganda,g:sebelum,s:sebelum');
  sesuai('riwayat: "pernah melamar" untuk lamaran SEBELUMNYA terbaru saja', susun.filter((b) => b.pertama).map((b) => b.l.id).join(), 'g');
  sesuai('riwayat: lamaran sesudah ini dibuka "Sesudah lamaran ini"', teks(kalimatRiwayatLamaran('Agus', l('z', 'INTERVIEW', '2026-11-25T03:00:00.000Z'), false, true)).startsWith('Sesudah lamaran ini, pada 25 November 2026, Agus melamar posisi'), true);
  sesuai(
    'riwayat: kalimat singkat lamaran GANDA dari lamaran ini',
    teks(kalimatGanda(gTanda, 'ini')),
    'Lamaran 31 Oktober 2026 untuk posisi Data Analyst lewat email ditandai sebagai lamaran ganda dari lamaran ini pada 27 November 2026 oleh Ainur.',
  );
  sesuai('riwayat: penanda tanpa nama → "oleh HRD"', teks(kalimatGanda({ ...gTanda, gandaOleh: null }, 'ini')).endsWith('oleh HRD.'), true);
  // Putaran 4 (27 Nov 2026): hanya 3 lamaran SEBELUMNYA terbaru tampil, sisanya di balik tautan.
  const nSebelum = (n: number) =>
    Array.from({ length: n }, (_, i) => l(`p${i}`, 'TIDAK_LOLOS', new Date(Date.parse('2026-11-19T03:00:00.000Z') - (i + 1) * 86_400_000).toISOString()));
  for (const [n, tampil, sembunyi] of [[0, 0, 0], [1, 1, 0], [3, 3, 0], [4, 3, 1], [60, 3, 57]] as const) {
    const p = pilahRiwayat(susunRiwayatLamaran(ini('BELUM_SCREENING'), nSebelum(n)));
    sesuai(`riwayat batas 3: ${n} lamaran sebelumnya → tampil ${tampil}${sembunyi ? ` + tautan (${sembunyi})` : ''}`, `${p.tampil.length}/${p.sembunyi.length}`, `${tampil}/${sembunyi}`);
  }
  const p60 = pilahRiwayat(susunRiwayatLamaran(ini('BELUM_SCREENING'), nSebelum(60)));
  sesuai('riwayat batas 3: yang tampil = 3 TERBARU, "pernah melamar" tetap di yang pertama', p60.tampil.map((b) => `${b.l.id}${b.pertama ? '*' : ''}`).join(), 'p0*,p1,p2');
  const pCampur = pilahRiwayat(susunRiwayatLamaran(ini('BELUM_SCREENING'), [...nSebelum(5), gTanda, l('z', 'BELUM_SCREENING', '2026-11-25T03:00:00.000Z')]));
  sesuai(
    'riwayat batas 3: lamaran ganda dari lamaran ini & lamaran sesudahnya SELALU tampil (boleh lebih dari 3)',
    `${pCampur.tampil.map((b) => b.l.id).join()}|${pCampur.sembunyi.length}`,
    'z,p0,p1,p2,y|2',
  );
  const rlk = readFileSync('src/app/hrd/lamaran/RiwayatLamaranKandidat.tsx', 'utf8');
  sesuai('riwayat batas 3: tautan "Tampilkan N lamaran lainnya" ↔ "Sembunyikan", kepala tetap jumlah total', rlk.includes('`Tampilkan ${jumlahSembunyi} lamaran lainnya`') && rlk.includes("'Sembunyikan'") && rlk.includes('`${sebelum} lamaran sebelumnya`'), true);
  // Optimasi #6 (30 Nov 2026): halaman hanya mengirim butir yang TAMPIL (pilahRiwayat yang sama) +
  // jumlah lengkap; lipatan mengambil sisanya. Kapsul & Tandai ganda tetap dari daftar lengkap di server.
  const halR = readFileSync('src/app/hrd/lamaran/page.tsx', 'utf8');
  sesuai('riwayat (#6): server memotong lewat pilahRiwayat() + mengirim jumlah lengkap', halR.includes('pilahRiwayat(baris)') && halR.includes('riwayatLain: { sebelum, lainnya: baris.length - sebelum, sembunyi: sembunyi.length }'), true);
  sesuai('riwayat (#6): kapsul & Tandai ganda tetap dari daftar LENGKAP', halR.includes('const utama = calonUtama(ini, lain);') && halR.includes('const lain = lamaranLain.get(a.id) ?? [];'), true);
  sesuai('riwayat (#6): lipatan mengambil daftar lengkap sekali (muatSemua) dengan "Memuat…"', rlk.includes('await muatSemua()') && rlk.includes("'Memuat…'") && readFileSync('src/app/api/hrd/lamaran/[id]/lain/route.ts', 'utf8').includes('bacaLamaranLain('), true);
  // Bagian "Lamaran lain dari kandidat ini" DIBUANG — satu bagian saja, tindakannya di baris tautan.
  const llR = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  sesuai('Detail kandidat: bagian "Lamaran lain" tidak ada lagi', llR.includes('Lamaran lain dari kandidat ini') || llR.includes('Satu orang boleh melamar beberapa posisi'), false);
  // Uji tangan 28 Nov 2026: jendela tandai & pesan server masih menyebut "Lamaran lain".
  const jtg = readFileSync('src/app/hrd/lamaran/JendelaTandaiGanda.tsx', 'utf8');
  const rlg = readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8');
  sesuai('pembatalan ganda menyebut "Riwayat lamaran kandidat ini", bukan "Lamaran lain"', [jtg, rlg].every((t) => t.includes('Riwayat lamaran kandidat ini') && !t.includes('Lamaran lain&rdquo;') && !t.includes('→ Lamaran lain)')), true);
  // U1: link psikotes kedua — orang sama + posisi sama + lamaran lain berjalan & memegang sesi.
  const psi = { sesiId: 's1', selesai: 0, total: 3, pada: null };
  sesuai('U1: posisi sama, lamaran lain di Psikotes memegang link → ditolak', lamaranPemegangLink(kData, [l('a', 'PSIKOTES', a.receivedAt, { psikotes: psi })])?.id, 'a');
  sesuai('U1: posisi BERBEDA → tidak ditolak', lamaranPemegangLink(kData, [l('a', 'PSIKOTES', a.receivedAt, { psikotes: psi, kunciPosisi: kLain })]), null);
  sesuai('U1: lamaran lama Tidak lolos tidak menghalangi (jalannya Pakai hasil)', lamaranPemegangLink(kData, [l('a', 'TIDAK_LOLOS', a.receivedAt, { psikotes: psi })]), null);
  sesuai('U1: lamaran GANDA tidak menghalangi', lamaranPemegangLink(kData, [l('a', 'PSIKOTES', a.receivedAt, { psikotes: psi, ganda: true })]), null);
  sesuai('U1: lamaran lain tanpa sesi psikotes tidak menghalangi', lamaranPemegangLink(kData, [l('a', 'LOLOS_CV', a.receivedAt)]), null);
  sesuai('U1: dipasang di terbitkanLinkTes (semua jalur)', baca('src/lib/lamaran-aksi.ts').includes('const kembar = await halanganLinkKembar('), true);
  sesuai('U3: Input lamaran mencocokkan nomor juga', baca('src/app/api/hrd/lamaran/manual/route.ts').includes('const nomor = kunciNomorPendek(isi.phone);'), true);
}

// GANDA tidak punya tab & tidak masuk statistik/ekspor/Surat belum terkirim (27 Nov 2026).
console.log('\nLamaran GANDA di luar tab, statistik, ekspor:');
{
  const ht = baca('src/lib/hitung-tab.ts');
  sesuai('corong menolak GANDA di sumbernya', ht.includes('status: { not: ApplicationStatus.GANDA }') && ht.includes('baris.filter(bukanGanda)'), true);
  sesuai('kotak masuk (NEW/IGNORED) memang tidak memuat GANDA', /KOTAK_MASUK[\s\S]{0,400}ApplicationStatus\.NEW[\s\S]{0,80}ApplicationStatus\.IGNORED/.test(ht), true);
  sesuai('bacaTabSatuLamaran: GANDA = tanpa tab', /bacaTabSatuLamaran[\s\S]{0,1500}GANDA/.test(ht), true);
  const pg = baca('src/app/hrd/lamaran/page.tsx');
  sesuai('total lamaran (pemeriksaan diri) tanpa GANDA', pg.includes('{status:{not:ApplicationStatus.GANDA}}') || pg.includes('{ status: { not: ApplicationStatus.GANDA } }'), true);
  sesuai('statistik Kandidat tanpa GANDA', baca('src/lib/ringkasan-kandidat.ts').includes('BUKAN_GANDA'), true);
  sesuai('ekspor lama proses tanpa GANDA', baca('src/lib/laporan-lama-proses.ts').includes('BUKAN_GANDA'), true);
  // Angka menu dihitung `suratGagalSekali()` (baca-sekali.ts) sejak optimasi #1/#2 (30 Nov 2026).
  sesuai('Surat belum terkirim (daftar & angka) tanpa GANDA', baca('src/lib/pengiriman.ts').includes('SURAT_BUKAN_GANDA') && baca('src/lib/baca-sekali.ts').includes('SURAT_BUKAN_GANDA') && baca('src/app/hrd/layout.tsx').includes('suratGagalSekali()'), true);
  sesuai('Pakai lamaran ini tidak menawarkan GANDA', baca('src/lib/applications.ts').includes('notIn: [ApplicationStatus.IGNORED, ApplicationStatus.GANDA]'), true);
}

// Hasil psikotes LAMA dipakai (27 Nov 2026): RUJUKAN, bukan salinan — hasil & sidiknya tidak berubah.
console.log('\nHasil psikotes lama = rujukan, bukan salinan:');
{
  const sesiTs = baca('src/lib/sessions.ts');
  const buat = sesiTs.slice(sesiTs.indexOf('export async function createTestSession'), sesiTs.indexOf('export async function createSesiTanpaTes'));
  sesuai('attempt baru menunjuk attempt asal', buat.includes('hasilDariAttemptId: asal.id'), true);
  sesuai('pembuatan sesi tidak menulis/menyalin hasil (test_results)', /testResult|responses|summary/.test(buat), false);
  const ulang = sesiTs.slice(sesiTs.indexOf('export async function mintaPsikotesUlang'));
  sesuai('psikotes ulang tidak menyentuh hasil lama', /testResult|hasilTerkirim/.test(ulang), false);
  const rj = baca('src/lib/hasil-rujukan.ts');
  sesuai('pencari hasil lama hanya membaca', /\.(update|create|delete|upsert)(Many)?\(/.test(rj), false);
  sesuai('hanya ditawarkan kalau LENGKAP (semua tes paket)', rj.includes('if (tidakAda.length === 0) return { ada: hasil'), true);
  sesuai('diperiksa ulang di server saat link terbit', baca('src/lib/lamaran-aksi.ts').includes('const r = await rujukanUntuk('), true);
  for (const f of [
    'src/app/api/hrd/sessions/[sessionId]/hasil/route.ts',
    'src/app/api/hrd/sessions/[sessionId]/kirim-hasil/route.ts',
    'src/app/api/hrd/hasil-massal/route.ts',
    'src/app/hrd/sessions/[sessionId]/page.tsx',
    'src/app/hrd/sessions/[sessionId]/hasil/page.tsx',
    'src/app/u/[token]/page.tsx',
    'src/lib/hasil-link.ts',
  ]) {
    sesuai(`pembaca hasil mengikuti rujukan: ${f.replace('src/', '')}`, baca(f).includes('hasilAttempt(') && baca(f).includes('hasilDari:'), true);
  }
  sesuai('salinan beku /u ikut hasil yang dirujuk', baca('src/lib/hasil-beku.ts').includes('dipakaiOleh: { some: { testSessionId'), true);
  sesuai('kandidat tidak melihat tes rujukan di /t', baca('src/app/t/[token]/page.tsx').includes('session.attempts.filter((a) => !a.hasilDariAttemptId)'), true);
  sesuai('{{isi_tes}} tidak menyebut psikotes yang dirujuk', baca('src/lib/isi-tes-db.ts').includes('attempts: { where: { hasilDariAttemptId: null } }'), true);
}

console.log('\nKolom Status: tidak ada penanda yang hilang diam-diam:');
{
  const p = (teks: string): PenandaStatus => ({ kunci: teks, teks, kelas: '' });
  const kasus: [string, Parameters<typeof susunPenanda>[0]][] = [
    ['Psikotes mengerjakan + diam + cek nama', { baris1: lebarDeret(['Mengerjakan psikotes']), baris2: 0, sub: false, penanda: [p('Diam 3 hari'), p('Cek nama')] }],
    ['Lolos CV terkirim dua saluran + diam + cek nama', { baris1: lebarDeret(['Terkirim · Email & WhatsApp']), baris2: 0, sub: true, penanda: [p('Diam 8 hari'), p('Cek nama')] }],
    ['Interview terjadwal + berubah + cek nama', { baris1: lebarDeret(['Terjadwal']), baris2: lebarDeret(['Formulir interview belum diisi']), sub: true, penanda: [p('Penilaian berubah'), p('Nama & email berbeda'), p('Cek nama')] }],
  ];
  for (const [judul, o] of kasus) {
    const s = susunPenanda(o);
    sesuai(`${judul}: seluruh penanda terbaca (baris 1 + baris 2 + "+N")`, s.baris1.length + s.baris2.length + s.lebih.length, o.penanda.length);
  }
  // Perkiraan lebar TIDAK boleh di bawah lebar sebenarnya (diukur Chromium,
  // Geist 12px tebal, 13 November 2026) — kalau di bawah, penandanya terpotong lagi.
  const ukur: [string, number][] = [
    ['Menunggu balasan WA', 149.0], ['Terkirim · WhatsApp', 132.4], ['Terkirim · Email & WhatsApp', 177.7], ['Mengerjakan psikotes', 144.7],
    ['Dijawab · SoW tidak disetujui', 183.8], ['Diam 8 hari', 82.6], ['Cek nama', 75.5], ['Nama & email berbeda', 146.5],
    ['Penilai 1/2 · berubah', 133.5], ['Formulir belum diisi', 130.4], ['Formulir interview belum diisi', 186.7], ['Undangan dibuka · WhatsApp', 185.7],
    ['Menunggu jawaban kandidat', 183.0], ['Kedaluwarsa', 91.7], ['+1', 29.9],
  ];
  for (const [t, nyata] of ukur) sesuai(`perkiraan lebar "${t}" ≥ ${nyata}px`, lebarLencana(t) >= nyata - 1, true);
  for (const t of ['Terkirim · WhatsApp', 'Mengerjakan psikotes', 'Link baru belum dikirim']) {
    sesuai(`lencana utama muat satu baris: "${t}"`, lebarLencana(t) <= LEBAR_STATUS, true);
  }
  // Yang perkiraannya melewati batas tapi lebar SEBENARNYA muat (diukur): lencana
  // utama boleh mengalah "…", jadi perkiraan yang kelebihan tidak memotong apa pun.
  sesuai('lencana "Psikotes selesai, tes teknis belum" muat (212,3px nyata)', 212.3 <= LEBAR_STATUS, true);
  // Review lanjutan 2 Desember 2026 (#2): "Perlu keputusan" memuat penilai + formulir
  // bunyi pendek di baris 2 — keduanya harus muat tanpa "…".
  // Diukur Chromium 2 Desember 2026: "Penilai 0/2" 80,9 px, "Formulir belum diisi" 130,4 px.
  // (Perkiraan `lebarLencana()` sengaja di atas lebar nyata, jadi yang dipakai angka ukur.)
  // "Penilai 1/2 · berubah" + formulir tidak muat — keping formulir mengalah "…" (tooltip lengkap).
  sesuai('Perlu keputusan: "Penilai 0/2" + "Formulir belum diisi" muat satu baris (217,3 px nyata)', 80.9 + JARAK + 130.4 <= LEBAR_STATUS, true);
  for (const [t, nyata] of [['Penilai 0/2', 80.9], ['Formulir diisi', 91.9]] as const) {
    sesuai(`perkiraan lebar "${t}" ≥ ${nyata}px`, lebarLencana(t) >= nyata - 1, true);
  }
  sesuai(
    'Perlu keputusan menampilkan lencana formulir',
    baca('src/app/hrd/lamaran/SelStatus.tsx').includes("if (k === 'PERLU_KEPUTUSAN' && it.screening)"),
    true,
  );
}

// --- Perbaikan B untuk rilis 27 November 2026 (P1–P4, 24 November 2026) ---
{
  console.log('\nPerbaikan B: P1 link kedua, P2 Perpanjang kembar, P3a tautan teknis lewat, P4 bunyi penegasan');
  const LEWAT = { status: 'MENUNGGU' as const, expiresAt: new Date('2026-08-01T00:00:00Z'), hasilTinjauan: null };
  const HIDUP = { ...LEWAT, expiresAt: new Date('2099-01-01T00:00:00Z') };
  const DIJAWAB = { ...HIDUP, status: 'SETUJU' as const };

  // P1 — aturan murni.
  sesuai('P1: tanpa sesi, tanpa tautan → boleh dikirimi link', punyaTautanTeknisLama({ adaSesi: false, ujian: null }), false);
  sesuai('P1: tanpa sesi, tautan menunggu → TIDAK', punyaTautanTeknisLama({ adaSesi: false, ujian: HIDUP }), true);
  sesuai('P1: tanpa sesi, tautan sudah dijawab → TIDAK', punyaTautanTeknisLama({ adaSesi: false, ujian: DIJAWAB }), true);
  sesuai('P1: tanpa sesi, tautan kedaluwarsa → TIDAK (diperpanjang, bukan link baru)', punyaTautanTeknisLama({ adaSesi: false, ujian: LEWAT }), true);
  sesuai('P1: tautan sudah diputuskan Lanjut → TIDAK', punyaTautanTeknisLama({ adaSesi: false, ujian: { ...DIJAWAB, hasilTinjauan: 'LANJUT' } }), true);
  sesuai('P1: tautan diputuskan Tidak lolos → bukan urusan aturan ini', punyaTautanTeknisLama({ adaSesi: false, ujian: { ...DIJAWAB, hasilTinjauan: 'TIDAK_LOLOS' } }), false);
  sesuai('P1: punya sesi → bukan urusan aturan ini (link tes sudah ada)', punyaTautanTeknisLama({ adaSesi: true, ujian: HIDUP }), false);
  // P1 — tiga tempat memakai aturan yang sama.
  const ll = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  const aksi = readFileSync('src/lib/lamaran-aksi.ts', 'utf8');
  const kiriman = readFileSync('src/app/api/hrd/kiriman/route.ts', 'utf8');
  const blokKirim = ll.slice(ll.indexOf("bolehDiTab('KIRIM_TES') &&"), ll.indexOf("tambah('KIRIM_TES'"));
  sesuai('P1 layar: tombol per baris "Kirim link" mensyaratkan !tautanTeknisLama', blokKirim.includes('!it.tautanTeknisLama'), true);
  const blokMassal = ll.slice(ll.indexOf("MASSAL_TAB[tab].includes('KIRIM_TES')"), ll.indexOf('Kirim link psikotes…'));
  sesuai('P1 layar: massal "Kirim link" melewati yang memegang tautan lama', blokMassal.includes('!i.tautanTeknisLama'), true);
  sesuai('P1 server: terbitkanLinkTes menolak dengan pesan tautan lama', aksi.includes('punyaTautanTeknisLama({ adaSesi: false, ujian: ujianLama })') && aksi.includes('PESAN_TAUTAN_TEKNIS_LAMA, 409'), true);
  sesuai('P1 server: jendela kirim (SIAPKAN) menyebut halangan yang sama', kiriman.includes('halangan = PESAN_TAUTAN_TEKNIS_LAMA'), true);
  sesuai('P1: kalimat penolakan sesuai keputusan', PESAN_TAUTAN_TEKNIS_LAMA, 'Tes teknisnya sudah dikirim lewat tautan lama. Tinjau atau perpanjang tautan itu.');

  // P2 — Perpanjang SESI tidak di tab Tes teknis; tautan /s bertulisan sendiri.
  // Sejak jendela "Link tes…" (mockup M-04, 27 Nov 2026) syarat Perpanjang SESI = `bolehPerpanjangLink`.
  const blokSesi = ll.slice(ll.indexOf('const bolehPerpanjangLink'), ll.indexOf('const bolehSalinLink'));
  sesuai('P2: Perpanjang link SESI tidak ditawarkan di tab Tes teknis (alur lama)', blokSesi.includes("it.tab !== 'TES_TEKNIS'"), true);
  const blokTautan = ll.slice(ll.indexOf("tambah('PERPANJANG_TAUTAN_TEKNIS'"), ll.lastIndexOf('Perpanjang tautan tes teknis') + 40);
  sesuai('P2: butir tautan /s berkunci & bertulisan sendiri ("Perpanjang tautan tes teknis")', blokTautan.includes("sebutan: 'tautan tes teknis'") && blokTautan.includes('Perpanjang tautan tes teknis'), true);
  sesuai(
    'P2: Perpanjang SESI hanya lewat SATU butir "Link tes…"',
    `${(ll.match(/tambah\('LINK_TES',/g) ?? []).length}/${(ll.match(/tambah\('PERPANJANG',/g) ?? []).length}`,
    '1/0',
  );

  // P3a — hanya yang jatuh ke Tidak lolos karena tanggal, bukan karena keputusan.
  const tanpaSesi = (u: LamaranUntukTab['ujian'], over: Partial<LamaranUntukTab> = {}) =>
    lam({ status: 'LOLOS_CV', ujian: u, paket: paket({ prescreening: false, tes: false, ujian: true }), ...over });
  const sesiLama: SesiUntukTahap = { ...sesiBelumMulai, status: 'COMPLETED', hiringDecision: 'INTERVIEW', attempts: [{ status: 'SUBMITTED' }], ujianSaatLolos: true };
  const lamaSesi = (u: LamaranUntukTab['ujian'], sesi: SesiUntukTahap = sesiLama) => lam({ status: 'LINKED', adaUjian: true, ujian: u, sesi });
  periksaTab('P3a: tanpa sesi, tautan teknis lewat → Tidak lolos (aturan tab TIDAK diubah)', tanpaSesi(LEWAT), 'TIDAK_LOLOS');
  sesuai('P3a: tanpa sesi, tautan lewat → boleh diperpanjang', tidakLolosKarenaTautanTeknisLewat(tanpaSesi(LEWAT), SEKARANG_S), true);
  periksaTab('P3a: sesudah diperpanjang (tautan hidup) → kembali ke Tes teknis (alur lama)', tanpaSesi(HIDUP), 'TES_TEKNIS');
  sesuai('P3a: sesi lama lolos psikotes, tautan lewat → boleh', tidakLolosKarenaTautanTeknisLewat(lamaSesi(LEWAT), SEKARANG_S), true);
  periksaTab('P3a: sesi lama, tautan hidup → Tes teknis (alur lama)', lamaSesi(HIDUP), 'TES_TEKNIS');
  sesuai('P3a: lamaran ditandai Tidak lolos oleh HRD (IGNORED) → TIDAK', tidakLolosKarenaTautanTeknisLewat(tanpaSesi(LEWAT, { status: 'IGNORED' }), SEKARANG_S), false);
  sesuai('P3a: keputusan sesi Tidak lolos (REJECTED) → TIDAK', tidakLolosKarenaTautanTeknisLewat(lamaSesi(LEWAT, { ...sesiLama, hiringDecision: 'REJECTED' }), SEKARANG_S), false);
  sesuai('P3a: tautan diputuskan Tidak lolos → TIDAK', tidakLolosKarenaTautanTeknisLewat(tanpaSesi({ ...LEWAT, hasilTinjauan: 'TIDAK_LOLOS' }), SEKARANG_S), false);
  sesuai('P3a: tautan sudah dijawab → TIDAK (ditinjau, bukan diperpanjang)', tidakLolosKarenaTautanTeknisLewat(tanpaSesi({ ...DIJAWAB, expiresAt: LEWAT.expiresAt }), SEKARANG_S), false);
  sesuai('P3a: tautan masih hidup → TIDAK (bukan di Tidak lolos)', tidakLolosKarenaTautanTeknisLewat(tanpaSesi(HIDUP), SEKARANG_S), false);
  sesuai('P3a: sesi alur gabung → TIDAK', tidakLolosKarenaTautanTeknisLewat(lamaSesi(LEWAT, { ...sesiLama, alur: 'GABUNG' }), SEKARANG_S), false);
  sesuai('P3a: tanpa tautan → TIDAK', tidakLolosKarenaTautanTeknisLewat(tanpaSesi(null), SEKARANG_S), false);
  const tahapSrc = readFileSync('src/lib/tahap.ts', 'utf8');
  const tt = tahapSrc.slice(tahapSrc.indexOf('function tabTeknis('), tahapSrc.indexOf('\n}\n', tahapSrc.indexOf('function tabTeknis(')));
  sesuai('P3a: tabTeknis() tidak diubah — tautan lewat tetap Tidak lolos', tt.includes("if (u.expiresAt.getTime() <= sekarang.getTime()) return 'TIDAK_LOLOS';"), true);
  const perpanjang = readFileSync('src/lib/perpanjang-tautan.ts', 'utf8');
  sesuai('P3a server: perpanjang tautan tes teknis memeriksa tab & sebab (bukan cuma tombol)', perpanjang.includes("tab === 'TIDAK_LOLOS'") && perpanjang.includes('tidakLolosKarenaTautanTeknisLewat(posisi.lamaran, sekarang)'), true);
  const blokP3a = ll.slice(ll.indexOf('it.perpanjangTeknisLama)'), ll.lastIndexOf('Perpanjang tautan tes teknis'));
  sesuai('P3a layar: butir Perpanjang tautan tes teknis juga untuk perpanjangTeknisLama', blokP3a.length > 0, true);

  // P4 — penegasan Kirim ulang undangan mengikuti bunyi server.
  sesuai('P4: penegasan Kirim ulang undangan menyebut "undangan tes teknis" kalau tinggal tes teknis', ll.includes("it.tinggalTesTeknis ? 'undangan tes teknis' : 'undangan psikotes'"), true);
  const halaman = readFileSync('src/app/hrd/lamaran/page.tsx', 'utf8');
  sesuai('P4: tinggalTesTeknis baris dihitung server dengan tinggalTesTeknis() (aturan bunyi surat)', halaman.includes('tinggalTesTeknis: untukTab.sesi') && halaman.includes('? bunyiUndanganTesTeknis({') && halaman.includes('tinggal: tinggalTesTeknis({'), true);
}

// --- "Tambahkan tes teknis ke link" langsung di tab Psikotes (24 November 2026 sore) ---
{
  console.log('\nTambahkan tes teknis ke link di tab Psikotes & Tes teknis (sesi lama, lowongan bertes teknis)');
  const LALU = new Date('2026-08-01T00:00:00Z');
  const sesiA5: SesiUntukTahap = { ...sesiBelumMulai, status: 'COMPLETED', attempts: [{ status: 'SUBMITTED' }, { status: 'SUBMITTED' }] };
  const sesiA6: SesiUntukTahap = { ...sesiBelumMulai, status: 'EXPIRED', expiresAt: LALU, attempts: [{ status: 'SUBMITTED' }, { status: 'NOT_STARTED' }] };
  const pakai = (sesi: SesiUntukTahap, ujianLowongan = true, over: Partial<LamaranUntukTab> = {}) =>
    lam({ status: 'LINKED', sesi, paket: paket({ prescreening: false, tes: true, ujian: ujianLowongan }), ...over });
  const boleh = (l: LamaranUntukTab) => bolehTambahTesTeknisDiPsikotes(l, tahapLamaran(l, SEKARANG_S), SEKARANG_S);

  periksaTab('A5u: sesi lama, psikotes selesai, belum diputuskan → tab Psikotes', pakai(sesiA5), 'PSIKOTES');
  sesuai('A5u: tombol Tambahkan tes teknis muncul', boleh(pakai(sesiA5)), true);
  periksaTab('A6u: sesi lama kedaluwarsa, ≥1 psikotes selesai → tab Psikotes', pakai(sesiA6), 'PSIKOTES');
  sesuai('A6u: tombol Tambahkan tes teknis muncul (diperpanjang 7 hari oleh penarik)', boleh(pakai(sesiA6)), true);
  sesuai('Psikotes sedang dikerjakan (IN_PROGRESS) → TIDAK', boleh(pakai({ ...sesiA5, status: 'IN_PROGRESS', attempts: [{ status: 'SUBMITTED' }, { status: 'IN_PROGRESS' }] })), false);
  sesuai('Belum ada psikotes selesai → TIDAK', boleh(pakai({ ...sesiA6, attempts: [{ status: 'NOT_STARTED' }] })), false);
  sesuai('Sudah diputuskan (INTERVIEW → tab Tes teknis alur lama) → TIDAK di tab Psikotes', bolehTambahTesTeknisDiPsikotes(pakai({ ...sesiA5, hiringDecision: 'INTERVIEW' }), 'PSIKOTES', SEKARANG_S), false);
  sesuai('Sesi dibatalkan → TIDAK', bolehTambahTesTeknisDiPsikotes(pakai({ ...sesiA5, status: 'CANCELLED' }), 'PSIKOTES', SEKARANG_S), false);
  sesuai('Sesi gabung → TIDAK (tes teknis sudah ikut link)', boleh(pakai({ ...sesiA5, alur: 'GABUNG' })), false);
  sesuai('Sudah punya tautan tes teknis → TIDAK', bolehTambahTesTeknisDiPsikotes(pakai(sesiA5, true, { ujian: { status: 'MENUNGGU', expiresAt: new Date('2099-01-01T00:00:00Z'), hasilTinjauan: null } }), 'PSIKOTES', SEKARANG_S), false);
  periksaTab('Regresi: lowongan psikotes saja → tab Psikotes', pakai(sesiA5, false), 'PSIKOTES');
  sesuai('Regresi: lowongan psikotes saja → TANPA tombol tes teknis', boleh(pakai(sesiA5, false)), false);
  sesuai('Bukan tab Psikotes → TIDAK', bolehTambahTesTeknisDiPsikotes(pakai(sesiA5), 'TES_TEKNIS', SEKARANG_S), false);

  // "Pindahkan ke Tes teknis" tidak ditawarkan lagi untuk kandidat ini (baris/Tinjau hasil/massal/DECIDE).
  const lA5 = pakai(sesiA5);
  const dA5 = dasarTidakLolos(lA5, 'PSIKOTES', keadaanBaris(lA5, SEKARANG_S), true);
  sesuai('Tanpa opsi: Pindahkan boleh (aturan lama tidak berubah)', keputusanHasilTes(dA5).pindah.boleh, true);
  const kA5 = keputusanHasilTes(dA5, { tambahTesTeknis: true });
  sesuai('Dengan opsi: Pindahkan TIDAK, sebabnya menunjuk tombol Tambahkan', !kA5.pindah.boleh && kA5.pindah.sebab === PESAN_PAKAI_TAMBAH_TES_TEKNIS, true);
  sesuai('Dengan opsi: Cadangkan tetap boleh', kA5.cadangkan.boleh, true);
  const lPs = pakai(sesiA5, false);
  sesuai('Regresi psikotes saja: Pindahkan ke Interview tetap boleh', keputusanHasilTes(dasarTidakLolos(lPs, 'PSIKOTES', keadaanBaris(lPs, SEKARANG_S), true), { tambahTesTeknis: boleh(lPs) }).pindah.boleh, true);

  // Sesudah ditekan: tarikKeAlurGabung() menjadikan sesinya gabung + tes teknis di link yang sama.
  const sesudah = pakai(
    { ...sesiA5, status: 'IN_PROGRESS', alur: 'GABUNG', expiresAt: new Date('2099-01-01T00:00:00Z') },
    true,
    { ujian: { status: 'MENUNGGU', expiresAt: new Date('2099-01-01T00:00:00Z'), hasilTinjauan: null } },
  );
  periksaTab('Sesudah Tambahkan: kandidat TETAP di tab Psikotes & Tes teknis', sesudah, 'PSIKOTES');
  sesuai('Sesudah Tambahkan: keadaan Menunggu kandidat', keadaanBaris(sesudah, SEKARANG_S), 'MENUNGGU_KANDIDAT');
  sesuai('Sesudah Tambahkan: tombol tidak muncul lagi', boleh(sesudah), false);
  const dijawab = pakai(
    { ...sesiA5, status: 'COMPLETED', alur: 'GABUNG', expiresAt: new Date('2099-01-01T00:00:00Z') },
    true,
    { ujian: { status: 'SETUJU', expiresAt: new Date('2099-01-01T00:00:00Z'), hasilTinjauan: null } },
  );
  periksaTab('Sesudah kandidat menjawab: tetap di tab Psikotes & Tes teknis', dijawab, 'PSIKOTES');
  sesuai('Sesudah kandidat menjawab: Pindahkan ke Interview boleh', keputusanHasilTes(dasarTidakLolos(dijawab, 'PSIKOTES', keadaanBaris(dijawab, SEKARANG_S), true), { tambahTesTeknis: boleh(dijawab) }).pindah.boleh, true);
  periksaTab('Sesudah Pindahkan ke Interview → tab Interview', { ...dijawab, sesi: { ...dijawab.sesi!, hiringDecision: 'INTERVIEW' } }, 'INTERVIEW');

  // Tempat-tempat yang memakai aturan ini.
  const llT = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  const tinjau = readFileSync('src/app/hrd/_ui/TinjauHasilTes.tsx', 'utf8');
  const hal = readFileSync('src/app/hrd/lamaran/page.tsx', 'utf8');
  const rLam = readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8');
  const rSesi = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  const rHasil = readFileSync('src/app/api/hrd/sessions/[sessionId]/hasil/route.ts', 'utf8');
  const blokPs = llT.slice(llT.indexOf('  PSIKOTES: [\n'), llT.indexOf('  ],', llT.indexOf('  PSIKOTES: [\n')));
  sesuai('Layar: tab Psikotes punya tindakan TAMBAH_TES_TEKNIS', blokPs.includes("'TAMBAH_TES_TEKNIS'"), true);
  sesuai('Layar: baris tab Psikotes memakai tambahTesTeknisPsikotes', llT.includes("it.tab === 'PSIKOTES'\n        ? it.tambahTesTeknisPsikotes"), true);
  sesuai('Layar: Tinjau hasil mengganti Pindahkan dengan Tambahkan tes teknis ke link', tinjau.includes('{tambahTesTeknis ? (') && tinjau.includes('Tambahkan tes teknis ke link'), true);
  sesuai('Layar: Tinjau hasil diberi tambahTesTeknis dari aturan segar server', llT.includes('hasilKeputusan.tambahTesTeknis'), true);
  sesuai('Halaman: keputusanTes memakai opsi tambahTesTeknis (massal ikut melewati)', hal.includes('keputusanHasilTes(dasarTolak, { tambahTesTeknis: tambahTesTeknisPsikotes })'), true);
  sesuai('Server DECIDE: Pindahkan ditolak untuk kandidat ini', rSesi.includes('tambahTesTeknis: bolehTambahTesTeknisDiPsikotes(pos.lamaran, pos.tab, new Date())'), true);
  sesuai('Server hasil: aturan segar ikut menyebut tambahTesTeknis', rHasil.includes('keputusanHasilTes(dasar, { tambahTesTeknis })'), true);
  sesuai('Server TAMBAH_TES_TEKNIS: tab Psikotes diperiksa di bawah kunci baris', rLam.includes("if (posisi?.tab === 'PSIKOTES') {") && rLam.includes('bolehTambahTesTeknisDiPsikotes(pos.lamaran, pos.tab, new Date())'), true);
  sesuai('Server TAMBAH_TES_TEKNIS: penarik yang sama (tetap 3 pemanggil)', (rLam.match(/await tarikKeAlurGabung\(tx, /g) ?? []).length, 3);
}

// --- Bunyi kirim ulang = undangan TERAKHIR (25 November 2026, temuan A6u pilihan b) ---
{
  console.log('\nBunyi "Kirim ulang undangan" mengikuti undangan terakhir; halaman sesi tanpa "Lanjut interview"');
  sesuai('Undangan terakhir tes teknis → bunyi tes teknis, walau psikotes belum selesai semua (A6u)', bunyiUndanganTesTeknis({ undanganTerakhir: 'UJIAN', tinggal: false }), true);
  sesuai('Undangan terakhir psikotes → bunyi psikotes, walau tinggal tes teknis', bunyiUndanganTesTeknis({ undanganTerakhir: 'PSIKOTES', tinggal: true }), false);
  sesuai('Belum ada undangan tercatat, tinggal tes teknis → bunyi tes teknis', bunyiUndanganTesTeknis({ undanganTerakhir: null, tinggal: true }), true);
  sesuai('Belum ada undangan tercatat, psikotes belum selesai → bunyi psikotes', bunyiUndanganTesTeknis({ undanganTerakhir: null, tinggal: false }), false);

  // Penyesuaian 25 Nov: hanya surat SESUDAH tes teknis ditambahkan ke sesi.
  const TAMBAH = new Date('2026-11-25T02:00:00Z');
  const SEBELUM = new Date('2026-11-20T02:00:00Z');
  const SESUDAH = new Date('2026-11-25T02:05:00Z');
  const psikotesLama = [{ jenis: 'PSIKOTES' as const, pada: SEBELUM }];
  sesuai('Undangan psikotes SEBELUM tes teknis ditambahkan tidak dihitung', undanganSesudahTesTeknis(psikotesLama, TAMBAH), null);
  sesuai('A5u semua psikotes selesai, jendela ditutup tanpa kirim → undangan tes teknis', bunyiUndanganTesTeknis({ undanganTerakhir: undanganSesudahTesTeknis(psikotesLama, TAMBAH), tinggal: true }), true);
  sesuai('A6B masih ada psikotes, jendela ditutup tanpa kirim → undangan psikotes', bunyiUndanganTesTeknis({ undanganTerakhir: undanganSesudahTesTeknis(psikotesLama, TAMBAH), tinggal: false }), false);
  sesuai('A6u sudah dikirimi tes teknis sesudahnya → undangan tes teknis', bunyiUndanganTesTeknis({ undanganTerakhir: undanganSesudahTesTeknis([...psikotesLama, { jenis: 'UJIAN', pada: SESUDAH }], TAMBAH), tinggal: false }), true);
  sesuai('Undangan psikotes SESUDAH tes teknis ditambahkan tetap dihitung', undanganSesudahTesTeknis([{ jenis: 'UJIAN', pada: SESUDAH }, { jenis: 'PSIKOTES', pada: new Date('2026-11-25T03:00:00Z') }], TAMBAH), 'PSIKOTES');
  sesuai('Urutan masukan tidak berpengaruh (yang terbaru menang)', undanganSesudahTesTeknis([{ jenis: 'PSIKOTES', pada: new Date('2026-11-25T03:00:00Z') }, { jenis: 'UJIAN', pada: SESUDAH }], TAMBAH), 'PSIKOTES');
  sesuai('Sesi tanpa tes teknis → tidak ada undangan yang dihitung', undanganSesudahTesTeknis([{ jenis: 'UJIAN', pada: SESUDAH }], null), null);
  {
    const utS = readFileSync('src/lib/undangan-tes-teknis.ts', 'utf8');
    const halS = readFileSync('src/app/hrd/lamaran/page.tsx', 'utf8');
    sesuai('Server: batas = waktu baris tes teknis sesi (screening_submissions UJIAN createdAt)', utS.includes('return undanganSesudahTesTeknis(') && utS.includes('tt?.createdAt ?? null'), true);
    sesuai('Layar: batas yang sama (undanganSesudahTesTeknis + createdAt tes teknis per sesi)', halS.includes('undanganSesudahTesTeknis(daftar, sejak.get(sesiId) ?? null)') && halS.includes("where: { testSessionId: { in: idSesi }, jenis: 'UJIAN' }"), true);
  }

  const ut = readFileSync('src/lib/undangan-tes-teknis.ts', 'utf8');
  const rS = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  const kir = readFileSync('src/lib/pengiriman.ts', 'utf8');
  const hal = readFileSync('src/app/hrd/lamaran/page.tsx', 'utf8');
  const blokUt = ut.slice(ut.indexOf('export async function undanganTerakhirSesi('), ut.indexOf('export async function kirimUlangBerbunyiTesTeknis('));
  sesuai('Server: undangan terakhir = PSIKOTES/UJIAN, terkirim/gagal/dimatikan/WA dibuka (antrean WA belum dibuka tidak dihitung)', blokUt.includes('StatusKiriman.TERKIRIM, StatusKiriman.GAGAL, StatusKiriman.DIMATIKAN, StatusKiriman.DIBUKA_WA') && !blokUt.includes('DISIAPKAN_WA,') && blokUt.includes("orderBy: { pada: 'desc' }"), true);
  sesuai('Server: aturan bunyi = bunyiUndanganTesTeknis()', ut.includes('return bunyiUndanganTesTeknis({ undanganTerakhir, tinggal });'), true);
  // Hanya blok KIRIM_ULANG_UNDANGAN (27 November 2026): pratinjau "Ubah tes" (P6) di route yang
  // sama memang memakai sesiTinggalTesTeknis() — yang dilarang di sini aturan lama untuk kirim ulang.
  const awalKu = rS.indexOf("case 'KIRIM_ULANG_UNDANGAN'");
  const blokKu = rS.slice(awalKu, rS.indexOf('      case ', awalKu + 10));
  sesuai('Kirim ulang undangan (route sesi) memakai aturan bunyi baru', blokKu.includes('await kirimUlangBerbunyiTesTeknis(params.sessionId)') && !blokKu.includes('sesiTinggalTesTeknis('), true);
  sesuai('Surat belum terkirim (pengiriman.ts) memakai aturan bunyi baru', kir.includes('await kirimUlangBerbunyiTesTeknis(sesi.id)') && !kir.includes('sesiTinggalTesTeknis('), true);
  sesuai('Layar: penegasan memakai aturan yang sama, saringan status sama dengan server', hal.includes('? bunyiUndanganTesTeknis({') && hal.includes("status: { in: ['TERKIRIM', 'GAGAL', 'DIMATIKAN', 'DIBUKA_WA'] }"), true);

  const dp = readFileSync('src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx', 'utf8');
  const hs = readFileSync('src/app/hrd/sessions/[sessionId]/page.tsx', 'utf8');
  sesuai('Halaman sesi: "Lanjut interview" disembunyikan untuk kandidat Tambahkan tes teknis', dp.includes("PILIHAN.filter((p) => !(tambahTesTeknis && p.key === 'INTERVIEW'))"), true);
  sesuai('Halaman sesi: kalimat petunjuk persis', dp.includes('Tambahkan tes teknis lewat Tinjau hasil di Progress rekrutmen.'), true);
  sesuai('Halaman sesi: aturan = bolehTambahTesTeknisDiPsikotes() (sama dengan server DECIDE)', hs.includes('tambahTesTeknis={posisiTab ? bolehTambahTesTeknisDiPsikotes(posisiTab.lamaran, posisiTab.tab, new Date()) : false}'), true);
}

// --- P5 sisa: "Kirim link baru" & penegasan sesudah "Ubah tes" (27 November 2026) ---
{
  console.log('\nP5 sisa: Kirim link baru & penegasan sesudah Ubah tes memakai bunyi tes teknis');
  const S = 'SUBMITTED' as const;
  const N = 'NOT_STARTED' as const;
  const gabung = (attempts: ('SUBMITTED' | 'NOT_STARTED')[], tt: { dijawab: boolean } | null, undanganTerakhir: 'PSIKOTES' | 'UJIAN' | null = null) =>
    linkBaruBerbunyiTesTeknis({ undanganTerakhir, alur: 'GABUNG', attempts: attempts.map((status) => ({ status })), tesTeknis: tt });
  sesuai('Psikotes selesai semua, tes teknis menunggu → link baru = Tes teknis', gabung([S, S], { dijawab: false }), true);
  sesuai('Masih ada psikotes, belum ada undangan sesudah tes teknis → link baru psikotes', gabung([S, N], { dijawab: false }), false);
  sesuai('Undangan terakhir tes teknis, psikotes baru belum mulai → Tes teknis (sama dengan Kirim ulang)', gabung([S, N], { dijawab: false }, 'UJIAN'), true);
  sesuai('Undangan terakhir psikotes → link baru psikotes', gabung([S, S], { dijawab: false }, 'PSIKOTES'), false);
  sesuai('Tes teknis SUDAH dijawab → link baru psikotes (jalur Tes teknis menolaknya)', gabung([S, N], { dijawab: true }, 'UJIAN'), false);
  sesuai('Sesi lama (bukan gabung) → link baru psikotes', linkBaruBerbunyiTesTeknis({ undanganTerakhir: null, alur: null, attempts: [{ status: S }], tesTeknis: null }), false);

  const ll = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  const hal = readFileSync('src/app/hrd/lamaran/page.tsx', 'utf8');
  const rKir = readFileSync('src/app/api/hrd/kiriman/route.ts', 'utf8');
  const kirLib = readFileSync('src/lib/kiriman.ts', 'utf8');
  const rSesi = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  sesuai('Halaman: linkBaruTesTeknis = linkBaruBerbunyiTesTeknis()', hal.includes('linkBaruTesTeknis: untukTab.sesi') && hal.includes('? linkBaruBerbunyiTesTeknis({'), true);
  sesuai('Layar: setiap pintu link baru lewat kirimLinkBaru() (tombol baris, Ganti link, Buat link baru, antrean→email)', (ll.match(/setKirimFor\(kirimLinkBaru\(it\)\)/g) ?? []).length, 4);
  sesuai('Layar: link baru psikotes tertulis tangan hanya untuk Psikotes ulang', (ll.match(/setKirimFor\(\{ jenis: 'PSIKOTES', ids: \[it\.id\], ulang:/g) ?? []).length, 1);
  sesuai('Server: SIAPKAN & KIRIM menerima link baru jenis UJIAN', (rKir.match(/jenis !== 'PSIKOTES' && (b\.)?jenis !== 'UJIAN'/g) ?? []).length, 2);
  sesuai('Server: email Tes teknis terkirim melepas lencana link baru', rKir.includes('if (email.terkirim) await tandaiLinkBaruSampai(sesi.id);'), true);
  sesuai('Server: WA Tes teknis dibuka melepas lencana link baru (bersidik)', kirLib.includes("(b.jenis === 'PSIKOTES' || b.jenis === 'UJIAN') && b.testSessionId"), true);
  sesuai('Server: Ubah tes mengembalikan bunyi kirim ulang yang dihitung sesudahnya', rSesi.includes('tesTeknisSaja: out.sudahCocok || out.selesai ? false : await kirimUlangBerbunyiTesTeknis(params.sessionId)'), true);
  // Putaran 6: tawaran kirim ulang sesudah Ubah tes = tingkat 1 di baris; bunyinya dari baris yang sudah disegarkan server.
  sesuai('Layar: penegasan sesudah Ubah tes = pertanyaan di baris kandidat', ll.includes("setTanyaBaris({ id: it.id, jenis: 'KIRIM_ULANG' });"), true);

  // P6: keterangan di jendela Tambah tes — aturannya tinggalTesTeknis() (lewat sesiTinggalTesTeknis()).
  // 28 Nov 2026 sore: tes teknis TIDAK dikunci lagi; tes baru LANGSUNG bisa dikerjakan.
  const jst = readFileSync('src/app/hrd/_ui/JendelaSesuaikanTes.tsx', 'utf8');
  sesuai('P6: kalimat persis', jst.includes("'Tes teknis kandidat ini tetap bisa dilanjutkan. Tes baru langsung bisa dikerjakan — kabari kandidat.'"), true);
  sesuai('P6: kalimat Putaran 7 ("terbuka setelah tes teknis dikirim") tidak ada', jst.includes('Tes baru terbuka setelah tes teknis dikirim.'), false);
  sesuai('P6: kalimat lama "terkunci lagi" tidak ada', jst.includes('akan terkunci lagi'), false);
  // Putaran 2 (27 Nov 2026): DAN ada tes baru yang dicentang (bukan bawaan sesi).
  sesuai('P6: tampil hanya kalau tes teknis menunggu DAN ada tes baru dicentang', jst.includes('{data.tesTeknisMenunggu && pilih.some((k) => !data.kini.includes(k)) && <Info>{KALIMAT_TES_BARU_LANGSUNG}</Info>}'), true);
  sesuai('P6: server pratinjau = sesiTinggalTesTeknis()', rSesi.includes('tesTeknisMenunggu: await sesiTinggalTesTeknis(params.sessionId)'), true);
  sesuai('P6: tinggal tes teknis = gabung + psikotes selesai + tes teknis menunggu', [
    tinggalTesTeknis({ alur: 'GABUNG', attempts: [{ status: 'SUBMITTED' }], tesTeknis: { dijawab: false } }),
    tinggalTesTeknis({ alur: 'GABUNG', attempts: [{ status: 'SUBMITTED' }], tesTeknis: { dijawab: true } }),
    tinggalTesTeknis({ alur: 'GABUNG', attempts: [{ status: 'NOT_STARTED' }], tesTeknis: { dijawab: false } }),
  ].join(), [true, false, false].join());
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
