/**
 * Memeriksa aturan "buka kembali sesi tes" — TANPA database, tanpa .env.
 *
 *   npm run cek:sesi
 *
 * Dua hal yang dijaga di sini, dan keduanya jenis kesalahan yang tidak
 * memunculkan error apa pun:
 *
 *  - **Tes yang sudah dikerjakan tidak boleh ikut terbuka.** Kalau batas itu
 *    bocor, satu orang mendapat waktu tambahan pada IQ CFIT yang justru dibuat
 *    untuk dibandingkan dengan orang lain. Yang berubah cuma angkanya, dan tidak
 *    ada layar yang berubah warna saat itu terjadi.
 *  - **ZONA WAKTU.** Vercel berjam UTC, HRD dan kandidat hidup di UTC+7.
 *    "Berlaku sampai 28 Agustus" yang dihitung apa adanya mati pukul 07.00 pagi
 *    tanggal 28 — dan yang menemukan selisihnya adalah kandidat yang membuka
 *    linknya di hari yang disebutkan HRD.
 */

import { existsSync } from 'node:fs';
import { catatMuatan, JEDA_MUATAN_MS, lupakanMuatan, muatanBasi } from '../src/lib/muatan-halaman';
import { readFileSync } from './_baca-sumber';
import { execSync } from 'node:child_process';
import { kalimatTerputus, layakDicatat, ringkasTerputus } from '../src/lib/koneksi-terputus';
import { AttemptStatus, ScoringMethod, SessionStatus, TestType } from '@prisma/client';
import { bolehKirimAttempt, jawabanLengkap } from '../src/lib/attempt-kirim';
import { AMBANG_PESAN_KONEKSI, PESAN_KONEKSI, bacaStatusWaktu, jedaUlang } from '../src/lib/waktu-sinkron';
import { TAB_BOLEH_PUTUSKAN } from '../src/lib/tahap';
import { antreanSimpan, bacaStatusSimpan, kirimSesudahAntrean, pesanMasihDikirim } from '../src/lib/simpan-berurut';
import { antreanUrut, type HasilKirim } from '../src/lib/antrean-urut';
import { tambahWaktuDitolak } from '../src/lib/attempt-status';
import {
  BATAS_ALASAN_PERPANJANG,
  JAM_TENGGAT_BAWAAN,
  MAKS_HARI_BUKA,
  MIN_ALASAN_BUKA,
  POLA_JAM,
  POLA_TANGGAL,
  akhirHariWib,
  periksaAlasanBuka,
  periksaAlasanPerpanjang,
  periksaBukaKembali,
  periksaTanggalBuka,
  periksaTenggatBaru,
  periksaSesuaikanTes,
  berlakuTambahTes,
  PESAN_SUDAH_DIPUTUSKAN,
  periksaGantiLink,
  periksaTesKhusus,
  rencanaSesuaikanTes,
  samaIsiTes,
  statusSesudahUbahTes,
  urutkanTesKhusus,
  versiTesSesi,
  tenggatWib,
  type PengerjaanUntukBuka,
} from '../src/lib/sesi-buka';
import { susunRiwayatSesi, teksPerpanjang } from '../src/lib/riwayat-sesi';
import { buatTiket, KELONGGARAN_TIKET_MS, periksaTiket } from '../src/lib/tiket-jawaban';
import { isAttemptFinished } from '../src/lib/attempt-status';
import { KEJADIAN_KANDIDAT, tulisOleh } from '../src/lib/label-riwayat';
import { KALIMAT_BELUM_ADA_TES, keteranganKeputusan } from '../src/lib/keterangan-keputusan';
import { KEADAAN_RIWAYAT } from '../src/lib/riwayat-aturan';
import { gerbangTesTeknis, isianBakuDariDataDiri, keteranganTesTeknis, PESAN_TOLAK_TES_TEKNIS, sesiSelesai } from '../src/lib/alur-gabung';
import {
  BATAS_JENDELA_MENIT,
  kalimatDuaHrd,
  masihDibukaLain,
  type CatatanJendela,
} from '../src/lib/jendela-dibuka-aturan';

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

function benar(judul: string, nilai: boolean) {
  sama(judul, nilai, true);
}

const P = (nama: string, status: AttemptStatus): PengerjaanUntukBuka => ({ nama, status });

// ============================================================
console.log('\nSiapa yang boleh dibuka kembali:');

sama(
  'sesi kedaluwarsa, tes belum disentuh -> boleh, semuanya terbuka',
  periksaBukaKembali({
    status: SessionStatus.EXPIRED,
    pengerjaan: [P('DISC', AttemptStatus.NOT_STARTED), P('CFIT', AttemptStatus.NOT_STARTED)],
  }),
  { bisa: true, akanTerbuka: ['DISC', 'CFIT'], tetapTertutup: [] },
);

sama(
  'sebagian sudah dikirim -> boleh, HANYA yang belum',
  periksaBukaKembali({
    status: SessionStatus.EXPIRED,
    pengerjaan: [P('DISC', AttemptStatus.SUBMITTED), P('CFIT', AttemptStatus.NOT_STARTED)],
  }),
  { bisa: true, akanTerbuka: ['CFIT'], tetapTertutup: ['DISC'] },
);

sama(
  'yang waktunya habis TETAP tertutup, bukan ikut terbuka',
  periksaBukaKembali({
    status: SessionStatus.EXPIRED,
    pengerjaan: [P('CFIT', AttemptStatus.EXPIRED), P('PAPI', AttemptStatus.NOT_STARTED)],
  }),
  { bisa: true, akanTerbuka: ['PAPI'], tetapTertutup: ['CFIT'] },
);

sama(
  'yang tertutup karena waktu habis sendiri (auto-submit) juga tetap tertutup',
  periksaBukaKembali({
    status: SessionStatus.EXPIRED,
    pengerjaan: [P('KRAEPELIN', AttemptStatus.AUTO_SUBMITTED), P('BELBIN', AttemptStatus.NOT_STARTED)],
  }),
  { bisa: true, akanTerbuka: ['BELBIN'], tetapTertutup: ['KRAEPELIN'] },
);

sama(
  'yang SEDANG berjalan ikut terbuka — deadline-nya sendiri yang menjaganya',
  periksaBukaKembali({
    status: SessionStatus.EXPIRED,
    pengerjaan: [P('DISC', AttemptStatus.IN_PROGRESS)],
  }),
  { bisa: true, akanTerbuka: ['DISC'], tetapTertutup: [] },
);

// ------------------------------------------------------------
console.log('\nYang ditolak, dan alasannya harus bisa dibaca HRD:');

const semuaSelesai = periksaBukaKembali({
  status: SessionStatus.EXPIRED,
  pengerjaan: [P('DISC', AttemptStatus.SUBMITTED), P('CFIT', AttemptStatus.EXPIRED)],
});
benar('seluruh tes sudah selesai -> DITOLAK', semuaSelesai.bisa === false);
benar(
  'penolakannya menyebut sesi baru sebagai jalan yang benar',
  !semuaSelesai.bisa && semuaSelesai.pesan.includes('sesi baru'),
);

const dibatalkan = periksaBukaKembali({
  status: SessionStatus.CANCELLED,
  pengerjaan: [P('DISC', AttemptStatus.NOT_STARTED)],
});
benar('sesi yang DIBATALKAN -> ditolak, bukan diam-diam dihidupkan', dibatalkan.bisa === false);
benar(
  'penolakannya membedakan "dibatalkan" dari "kedaluwarsa"',
  !dibatalkan.bisa && dibatalkan.pesan.includes('dibatalkan'),
);

const kosong = periksaBukaKembali({ status: SessionStatus.EXPIRED, pengerjaan: [] });
benar('sesi tanpa satu tes pun -> ditolak', kosong.bisa === false);

// Sesi COMPLETED tidak diperiksa lewat statusnya, melainkan lewat attempt-nya —
// dan itu disengaja. Status adalah kolom turunan yang bisa basi; attempt-nya
// sumber. Kalau suatu hari status dan attempt berselisih, yang menang harus
// attempt, karena itulah yang benar-benar menentukan ada tidaknya yang bisa
// dikerjakan.
sama(
  'status COMPLETED tapi masih ada attempt terbuka -> tetap boleh (attempt yang menang)',
  periksaBukaKembali({
    status: SessionStatus.COMPLETED,
    pengerjaan: [P('DISC', AttemptStatus.SUBMITTED), P('CFIT', AttemptStatus.NOT_STARTED)],
  }),
  { bisa: true, akanTerbuka: ['CFIT'], tetapTertutup: ['DISC'] },
);

// ------------------------------------------------------------
console.log('\nTanggal — dibaca sebagai AKHIR hari menurut WIB:');

sama(
  '28 Agustus berarti 28 Agu 16.59 UTC = 23.59 WIB',
  akhirHariWib('2026-08-28')?.toISOString(),
  '2026-08-28T16:59:59.999Z',
);
sama('bentuk yang tidak dikenal ditolak', akhirHariWib('28-08-2026'), null);
sama('tanggal kosong ditolak', akhirHariWib(''), null);
sama('tanggal yang tidak ada di kalender ditolak', akhirHariWib('2026-02-31'), null);

/**
 * Jam server pada 24 Agustus 2026 pukul 10.00 WIB (03.00 UTC).
 *
 * Sengaja pagi hari WIB: inilah jam ketika UTC dan WIB berbeda TANGGALNYA belum,
 * tapi selisih tujuh jamnya paling mudah membuat batas meleset.
 */
const sekarang = new Date('2026-08-24T03:00:00.000Z');

sama(
  'hari INI masih boleh — batasnya akhir hari, bukan awalnya',
  periksaTanggalBuka('2026-08-24', sekarang).ok,
  true,
);
sama('kemarin ditolak', periksaTanggalBuka('2026-08-23', sekarang).ok, false);
sama('besok boleh', periksaTanggalBuka('2026-08-25', sekarang).ok, true);

const hasilBesok = periksaTanggalBuka('2026-08-25', sekarang);
sama(
  'yang dikembalikan titik waktu akhir hari WIB',
  hasilBesok.ok && hasilBesok.berlakuSampai.toISOString(),
  '2026-08-25T16:59:59.999Z',
);

/**
 * Jam 23.00 WIB tanggal 24 = 16.00 UTC tanggal 24. Kalau batasnya dihitung
 * memakai UTC apa adanya, "sampai hari ini" sudah lewat sejak pukul 07.00 pagi —
 * dan HRD yang menekan tombolnya malam hari akan ditolak tanpa mengerti kenapa.
 */
const malam = new Date('2026-08-24T16:00:00.000Z');
sama('pukul 23.00 WIB, "sampai hari ini" MASIH boleh', periksaTanggalBuka('2026-08-24', malam).ok, true);

sama(
  `tepat ${MAKS_HARI_BUKA} hari masih boleh`,
  periksaTanggalBuka('2026-11-21', sekarang).ok,
  true,
);
sama('jauh melewati batas ditolak', periksaTanggalBuka('2027-08-24', sekarang).ok, false);

// ------------------------------------------------------------
console.log('\nAlasan wajib:');

sama('kosong ditolak', periksaAlasanBuka('') !== null, true);
sama('spasi saja ditolak', periksaAlasanBuka('   ') !== null, true);
sama('satu huruf ditolak', periksaAlasanBuka('a') !== null, true);
sama(
  `tepat ${MIN_ALASAN_BUKA} huruf diterima`,
  periksaAlasanBuka('a'.repeat(MIN_ALASAN_BUKA)),
  null,
);
sama(
  'alasan sungguhan diterima',
  periksaAlasanBuka('Kandidat sakit, minta perpanjangan lewat WA'),
  null,
);
sama(
  'spasi di ujung tidak dihitung sebagai isi',
  periksaAlasanBuka(`   ${'a'.repeat(MIN_ALASAN_BUKA - 1)}   `) !== null,
  true,
);

// ------------------------------------------------------------
console.log('\nSesuaikan tes satu kandidat (21 Oktober 2026 — menerbitkan link baru):');
{
  const S = (kode: string, status: AttemptStatus) => ({ kode, nama: kode, status });
  const T = (kode: string) => ({ kode, nama: kode });

  sama(
    'paket sama persis -> sudahCocok, tidak ada yang berubah',
    rencanaSesuaikanTes(
      [S('PAPI', AttemptStatus.NOT_STARTED), S('DISC', AttemptStatus.SUBMITTED)],
      [T('PAPI'), T('DISC')],
    ).sudahCocok,
    true,
  );

  const tambah = rencanaSesuaikanTes(
    [S('PAPI', AttemptStatus.SUBMITTED), S('DISC', AttemptStatus.NOT_STARTED)],
    [T('PAPI'), T('DISC'), T('CFIT')],
  );
  sama('paket bertambah -> CFIT ditambah', tambah.ditambah.map((t) => t.kode), ['CFIT']);
  sama('tes yang sudah dikerjakan TETAP dan ditandai disentuh', tambah.tetap, [
    { kode: 'PAPI', nama: 'PAPI', disentuh: true },
    { kode: 'DISC', nama: 'DISC', disentuh: false },
  ]);
  sama('tidak ada yang tertahan', tambah.tertahan, []);

  const buangBelum = rencanaSesuaikanTes(
    [S('PAPI', AttemptStatus.SUBMITTED), S('BELBIN', AttemptStatus.NOT_STARTED)],
    [T('PAPI')],
  );
  sama('tes yang BELUM disentuh boleh dibuang', buangBelum.dibuang.map((t) => t.kode), ['BELBIN']);
  sama('...dan tidak menahan apa pun', buangBelum.tertahan, []);

  const tertahan = rencanaSesuaikanTes(
    [S('PAPI', AttemptStatus.SUBMITTED), S('BELBIN', AttemptStatus.IN_PROGRESS)],
    [T('PAPI'), T('CFIT')],
  );
  sama('tes yang SUDAH DISENTUH tapi hilang dari paket -> seluruhnya ditolak', tertahan.tertahan, [
    'BELBIN',
  ]);
  sama('...dan yang disentuh tidak pernah masuk daftar buang', tertahan.dibuang, []);
  sama(
    'tes yang habis waktunya juga dihitung disentuh',
    rencanaSesuaikanTes([S('CFIT', AttemptStatus.EXPIRED)], [T('PAPI')]).tertahan,
    ['CFIT'],
  );
}

console.log('\nPeringatan dua HRD (H7c):');
{
  const kini = new Date('2026-10-21T03:00:00Z'); // 10.00 WIB
  const c = (userId: string, menitLalu: number, applicationId = 'L1'): CatatanJendela => ({
    applicationId,
    userId,
    nama: userId === 'B' ? 'Budi' : userId === 'C' ? 'Citra' : 'Saya',
    jendela: 'KIRIM',
    dibukaPada: new Date(kini.getTime() - menitLalu * 60_000),
  });
  sama('batasnya 10 menit (keputusan HRD)', BATAS_JENDELA_MENIT, 10);
  sama('catatan saya sendiri tidak pernah memicu peringatan', masihDibukaLain([c('A', 1)], 'A', kini).length, 0);
  sama('akun lain 9 menit lalu → diperingatkan', masihDibukaLain([c('B', 9)], 'A', kini).length, 1);
  sama('akun lain tepat 10 menit lalu → masih diperingatkan', masihDibukaLain([c('B', 10)], 'A', kini).length, 1);
  sama('akun lain 11 menit lalu → kedaluwarsa', masihDibukaLain([c('B', 11)], 'A', kini).length, 0);
  sama('jam di masa depan (lebih dari semenit) dibuang', masihDibukaLain([c('B', -5)], 'A', kini).length, 0);
  sama(
    'yang terbaru disebut lebih dulu',
    masihDibukaLain([c('B', 8), c('C', 2)], 'A', kini).map((x) => x.nama),
    ['Citra', 'Budi'],
  );
  sama(
    'kalimat satu kandidat menyebut nama HRD, jam WIB, dan pop-up-nya',
    kalimatDuaHrd(masihDibukaLain([c('B', 5)], 'A', kini)),
    'Kandidat ini sedang dibuka Budi sejak 09.55 WIB (jendela kirim). Pastikan tidak mengerjakan hal yang sama dua kali.',
  );
  sama('tanpa catatan lain → tanpa kalimat', kalimatDuaHrd([]), null);
  const banyak = kalimatDuaHrd(
    masihDibukaLain([c('B', 3, 'L1'), c('C', 4, 'L2')], 'A', kini),
    new Map([
      ['L1', 'Ani'],
      ['L2', 'Bayu'],
      ['L3', 'Cici'],
    ]),
  );
  benar(
    'kalimat banyak kandidat menyebut jumlah & nama kandidatnya',
    !!banyak && banyak.startsWith('2 kandidat') && banyak.includes('Ani (Budi') && banyak.includes('Bayu (Citra'),
  );
}

// ============================================================
console.log('\nKirim (submit) kandidat — temuan I2:');
{
  const t0 = new Date(Date.UTC(2026, 9, 21, 2, 0, 0));
  const detik = (n: number) => new Date(t0.getTime() + n * 1000);
  const soal = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `S${i + 1}`, itemNumber: i + 1 }));
  const dasar = {
    rekamVideo: false,
    mulaiPada: t0,
    sekarang: detik(60),
    durasiTesDetik: null,
    bagianCfit: [] as number[],
    bagianDimulai: [] as number[],
  };
  const disc = (most: string | null, least: string | null) => ({ most, least });

  sama('DISC lengkap → boleh', bolehKirimAttempt({
    ...dasar, jenis: TestType.DISC, metode: ScoringMethod.DISC_FORCED_CHOICE, soal: soal(2),
    jawaban: [{ testItemId: 'S1', answer: disc('A', 'B') }, { testItemId: 'S2', answer: disc('C', 'D') }],
  }).boleh, true);
  sama('DISC satu blok tanpa "Tidak" → ditolak', bolehKirimAttempt({
    ...dasar, jenis: TestType.DISC, metode: ScoringMethod.DISC_FORCED_CHOICE, soal: soal(2),
    jawaban: [{ testItemId: 'S1', answer: disc('A', 'B') }, { testItemId: 'S2', answer: disc('C', null) }],
  }).boleh, false);
  sama('DISC blok belum disentuh → ditolak', bolehKirimAttempt({
    ...dasar, jenis: TestType.DISC, metode: ScoringMethod.DISC_FORCED_CHOICE, soal: soal(3),
    jawaban: [{ testItemId: 'S1', answer: disc('A', 'B') }],
  }).boleh, false);
  sama('DISC jawaban berbentuk karangan → ditolak', jawabanLengkap(TestType.DISC, { most: 'A', least: 'A' }), false);
  sama('PAPI pilihan dibatalkan (null) = belum lengkap', jawabanLengkap(TestType.PAPI_KOSTICK, { choice: null }), false);
  sama('PAPI terisi = lengkap', jawabanLengkap(TestType.PAPI_KOSTICK, { choice: 'A' }), true);
  sama('Belbin genap 10 = lengkap', jawabanLengkap(TestType.BELBIN, { allocations: { A: 7, B: 3 } }), true);
  sama('Belbin baru 9 = belum', jawabanLengkap(TestType.BELBIN, { allocations: { A: 9 } }), false);
  sama('Belbin bentuk asing = belum', jawabanLengkap(TestType.BELBIN, { A: 10 }), false);
  sama('simulasi rekam video: dihitung atas soal yang DIPOTONG', bolehKirimAttempt({
    ...dasar, rekamVideo: true, jenis: TestType.PAPI_KOSTICK, metode: ScoringMethod.PAPI_PAIRED_COMPARISON,
    soal: soal(1), jawaban: [{ testItemId: 'S1', answer: { choice: 'A' } }],
  }).boleh, true);

  const grid = {
    ...dasar, jenis: TestType.KRAEPELIN, metode: ScoringMethod.KRAEPELIN_GRID_ACCURACY,
    soal: soal(130), durasiTesDetik: 480,
  };
  sama('Kraepelin: masih ada soal, menit ke-3 → ditolak', bolehKirimAttempt({
    ...grid, sekarang: detik(180), jawaban: [{ testItemId: 'S1', answer: { angka: 4 } }],
  }).boleh, false);
  sama('Kraepelin: soal ke-130 sudah dijawab → boleh', bolehKirimAttempt({
    ...grid, sekarang: detik(300), jawaban: [{ testItemId: 'S130', answer: { pindah: true } }],
  }).boleh, true);
  sama('Kraepelin: 8 menit lewat (kirim otomatis) → boleh', bolehKirimAttempt({
    ...grid, sekarang: detik(480), jawaban: [],
  }).boleh, true);
  sama('Kraepelin: kelonggaran 5 detik menerima 7:56', bolehKirimAttempt({
    ...grid, sekarang: detik(476), jawaban: [],
  }).boleh, true);
  sama('Kraepelin: 7:50 belum boleh', bolehKirimAttempt({ ...grid, sekarang: detik(470), jawaban: [] }).boleh, false);
  sama('Kraepelin simulasi rekam video ("Selesai latihan") → boleh', bolehKirimAttempt({
    ...grid, rekamVideo: true, sekarang: detik(10), jawaban: [],
  }).boleh, true);

  const cfit = {
    ...dasar, jenis: TestType.CFIT, metode: ScoringMethod.CFIT_IQ, soal: soal(50), jawaban: [],
    bagianCfit: [1, 2, 3, 4],
  };
  sama('CFIT di bagian 2 → ditolak', bolehKirimAttempt({ ...cfit, bagianDimulai: [1, 2] }).boleh, false);
  sama('CFIT bagian terakhir sudah dimulai → boleh', bolehKirimAttempt({ ...cfit, bagianDimulai: [1, 2, 3, 4] }).boleh, true);
  sama('CFIT tanpa config bagian → ditolak', bolehKirimAttempt({ ...cfit, bagianCfit: [] }).boleh, false);

  const rute = readFileSync('src/app/api/candidate/[token]/attempt/[attemptId]/submit/route.ts', 'utf8');
  benar('route submit memanggil bolehKirimAttempt()', rute.includes('bolehKirimAttempt('));
  benar('route submit menutup attempt yang lewat waktu lewat assertAttemptOpen()', rute.includes('assertAttemptOpen('));
}

console.log('\nLink baru menyalakan lencana "link baru belum dikirim" (temuan audit 2 / N1)');
{
  // Penerbit link baru: "Terbitkan link baru" (RELINK, juga kirim ulang di
  // Surat belum terkirim). Ia WAJIB mengisi `linkBaruSejak` di perintah tulis
  // token yang sama — yang lupa membuat kandidat memegang link mati sementara
  // barisnya terbaca "menunggu kandidat". "Ubah tes" (dulu "Sesuaikan tes")
  // BUKAN penerbit lagi sejak 12 November 2026: linknya tetap sama.
  const sesi = readFileSync('src/lib/sessions.ts', 'utf8');
  const badan = (nama: string) => {
    const i = sesi.indexOf(`export async function ${nama}(`);
    const j = sesi.indexOf('\nexport ', i + 1);
    return i < 0 ? '' : sesi.slice(i, j < 0 ? undefined : j);
  };
  for (const f of ['reissueSessionLink']) {
    const b = badan(f);
    benar(`${f}() mengganti token DAN mengisi linkBaruSejak`, b.includes('tokenHash: token.tokenHash') && b.includes('linkBaruSejak: new Date()'));
    benar(`${f}() menulis bersyarat tokenId lama (dua HRD)`, /updateMany\(\{\s*where: \{ id: sessionId, tokenId:/.test(b));
  }
  const ubah = badan('sesuaikanTesDenganLowongan');
  benar('Ubah tes: link TETAP (token tidak diganti, linkBaruSejak tidak diisi)', ubah.length > 0 && !ubah.includes('issueCandidateToken') && !ubah.includes('linkBaruSejak'));
  benar('Ubah tes: baris sesi dikunci & rencana dihitung ulang dari status terkini di dalam transaksi', ubah.includes('FOR UPDATE') && /FOR UPDATE[\s\S]*rencanaSesuaikanTes\(/.test(ubah));
  // Kasus 3 (dua admin): versi yang dibaca jendela dibandingkan DI BAWAH KUNCI.
  benar('Ubah tes: versi susunan dibandingkan sesudah FOR UPDATE (dua admin tidak saling menimpa)', /FOR UPDATE[\s\S]*opsi\.versi !== versiKini/.test(ubah));
  // Kasus 3 (kedaluwarsa): diperiksa ulang di bawah kunci, bukan hanya saat pratinjau.
  benar('Ubah tes: masa berlaku/batal/selesai diperiksa ulang di dalam transaksi', /FOR UPDATE[\s\S]*periksaSesiBisaDiubah\(s\)/.test(ubah));
  // Kandidat menekan Mulai di antara baca & hapus: jumlah terhapus meleset → batal.
  benar('Ubah tes: jumlah yang terhapus diperiksa, meleset = seluruh transaksi batal', ubah.includes('hapus.count !== kodeDibuang.length'));
  // Kasus 2: status dihitung ulang dari tes tersisa.
  benar('Ubah tes: status sesi dihitung statusSesudahUbahTes() (bisa jadi SELESAI)', ubah.includes('statusSesudahUbahTes({') && ubah.includes('completedAt: status === SessionStatus.COMPLETED'));
  benar('Ubah tes: yang dibuang hanya attempt NOT_STARTED', /deleteMany\(\{\s*where: \{ testSessionId: sessionId, status: AttemptStatus\.NOT_STARTED/.test(ubah));
}

console.log('\nJawaban /time di runner: galat sementara diulang, bukan "waktu habis" (BUG-002, 28 Oktober 2026)');
sama('200 → dibaca', bacaStatusWaktu(200), 'BACA');
sama('403 (sesi tidak sah/kedaluwarsa/dibatalkan) → tutup', bacaStatusWaktu(403), 'TUTUP');
sama('404 (attempt tidak ada) → tutup', bacaStatusWaktu(404), 'TUTUP');
for (const s of [500, 502, 503, 504, 429, 408, 400]) sama(`${s} → ulang, tes TIDAK berakhir`, bacaStatusWaktu(s), 'ULANG');
sama('jeda: gagal ke-1 → 2 dtk', jedaUlang(1), 2_000);
sama('jeda: gagal ke-2 → 5 dtk', jedaUlang(2), 5_000);
sama('jeda: gagal ke-3 dst → 10 dtk (tidak tumbuh terus)', [jedaUlang(3), jedaUlang(9)], [10_000, 10_000]);
benar('pesan koneksi muncul sesudah ≥ 2 kegagalan, bukan yang pertama', AMBANG_PESAN_KONEKSI === 2);
benar('pesan koneksi tidak menyebut angka waktu', !/\d/.test(PESAN_KONEKSI));
{
  const dir = 'src/app/t/[token]/test/[attemptId]';
  for (const f of ['DiscRunner', 'PapiRunner', 'BelbinRunner', 'CfitRunner', 'KraepelinRunner', 'KraepelinGridRunner']) {
    const s = readFileSync(`${dir}/${f}.tsx`, 'utf8');
    const blok = s.slice(s.indexOf('/time`'), s.indexOf('/time`') + 600);
    benar(`${f}: jawaban /time dibaca lewat bacaStatusWaktu()`, blok.includes('bacaStatusWaktu(res.status)'));
    benar(`${f}: tidak ada lagi "!res.ok → waktu habis" pada /time`, !/if \(!res\.ok\)[^\n]*\n?[^\n]*(finish|tutup)\('timeup'\)/.test(blok));
    benar(`${f}: pesan koneksi digambar`, s.includes('<PesanKoneksi tampil={koneksi.putus} />'));
  }
}

console.log('\nRace satu lamaran satu sesi & Mulai serentak (BUG-001/004, 28 Oktober 2026)');
{
  const aksi = readFileSync('src/lib/lamaran-aksi.ts', 'utf8');
  benar(
    'penautan sesi ke lamaran bersyarat "belum punya sesi" (dua tempat)',
    (aksi.match(/updateMany\(\{\s*where: \{ id: lamaran\.id, testSessionId: null \}/g) ?? []).length === 2,
  );
  const cs = readFileSync('src/lib/candidate-session.ts', 'utf8');
  benar('startAttempt menulis bersyarat NOT_STARTED', /updateMany\(\{\s*where: \{ id: attemptId, status: AttemptStatus\.NOT_STARTED \}/.test(cs));
  benar('P2002 indeks satu-berjalan diterjemahkan, bukan galat mentah', cs.includes("e.code === 'P2002'") && cs.includes('MulaiDitolakError'));
}

console.log('\nKeputusan atas hasil tes hanya di tab Psikotes / Tes teknis (BUG-006, keputusan HRD 29 Oktober 2026)');
{
  sama('tab yang boleh memutuskan', [...TAB_BOLEH_PUTUSKAN], ['PSIKOTES', 'TES_TEKNIS']);
  const rute = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  benar('route DECIDE menolak di luar tab itu, dibaca di bawah kunci', rute.includes('if (!TAB_BOLEH_PUTUSKAN.includes(posisi.tab))'));
  const daftar = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  benar('Tinjau hasil baca-saja memakai daftar yang sama', daftar.includes('!TAB_BOLEH_PUTUSKAN.includes(hasilTab)'));
}

console.log('\n"Tidak lolos" tidak tercatat & tidak disurati dua kali (BUG-005, 28 Oktober 2026)');
{
  const rute = readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8');
  benar('jalur Tidak lolos membandingkan tab di bawah kunci dengan tab yang dibaca sebelumnya', rute.includes('riwayat.sebelum.get(lamaran.id)?.tab !== tahapKeluar'));
  const ses = readFileSync('src/lib/sessions.ts', 'utf8');
  benar(
    'setHiringDecision menulis bersyarat "keputusan belum sama"',
    /updateMany\(\{\s*where: \{ id: sessionId, OR: \[\{ hiringDecision: null \}, \{ hiringDecision: \{ not: decision \} \}\] \}/.test(ses),
  );
}

console.log('\nJawaban tidak tertulis sesudah attempt ditutup (BUG-009, 28 Oktober 2026)');
{
  const rute = readFileSync('src/app/api/candidate/[token]/attempt/[attemptId]/answer/route.ts', 'utf8');
  benar('route answer mengunci baris attempt sebelum menulis', rute.includes('FROM test_attempts WHERE id = ${attempt.id} FOR UPDATE'));
  // K05 (17 November 2026): satu pengecualian yang disengaja — attempt yang ditutup karena WAKTU menerima jawaban BERTIKET.
  benar('...dan menolak (409 CLOSED) kalau di bawah kunci sudah tidak IN_PROGRESS (kecuali bertiket & tertutup karena waktu)', rute.includes("if (kini?.status !== 'IN_PROGRESS' && !(tiketSah && tutupKarenaWaktu)) return 'TUTUP' as const;"));
  // BUG-023: urutan Kraepelin kotak, dibaca di bawah kunci yang sama, hanya attempt baru.
  const iKunci = rute.indexOf('FOR UPDATE');
  const iUrutan = rute.indexOf('if (item.itemNumber !== sudah + 1)');
  benar('BUG-023: urutan soal diperiksa di bawah kunci, sebelum menulis', iKunci > 0 && iUrutan > iKunci && iUrutan < rute.indexOf('tx.rawResponse.upsert'));
  {
    const iTerkunci = rute.indexOf("('TERKUNCI' as const)");
    benar(
      'BUG-022: jawaban Kraepelin tersimpan dibaca ulang di bawah kunci, sebelum aturan urutan',
      iTerkunci > iKunci && iTerkunci < rute.indexOf('if (attempt.urutanDijaga && gridKotak)'),
    );
    benar('BUG-022: hasil TERKUNCI dijawab 409 JAWABAN_TERKUNCI', /tertulis === 'TERKUNCI'[\s\S]{0,200}JAWABAN_TERKUNCI/.test(rute));
  }
  benar('BUG-023: hanya untuk attempt ber-urutanDijaga',rute.includes('if (attempt.urutanDijaga && gridKotak)') && rute.includes('const gridKotak = attempt.testDefinition.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY;'));
  const csu = readFileSync('src/lib/candidate-session.ts', 'utf8');
  benar('BUG-023: startAttempt mengisi urutanDijaga hanya untuk Kraepelin kotak', csu.includes('urutanDijaga: attempt.testDefinition.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY'));
  const aks = readFileSync('src/lib/lamaran-aksi.ts', 'utf8');
  benar(
    'BUG-001: kedua pembuat sesi lamaran mengisi test_sessions.application_id',
    (aks.match(/testSession\.update\(\{[\s\S]{0,90}?applicationId: lamaran\.id/g) ?? []).length === 2,
  );
  const cs = readFileSync('src/lib/candidate-session.ts', 'utf8');
  const tutup = cs.slice(cs.indexOf('export async function closeAttempt('));
  benar('closeAttempt mengunci baris yang sama', tutup.includes('FROM test_attempts WHERE id = ${attemptId} FOR UPDATE'));
  benar(
    'closeAttempt menghitung jawaban DI BAWAH kunci',
    tutup.indexOf('FOR UPDATE') < tutup.indexOf('tx.rawResponse.count({ where: { testAttemptId: attemptId } })'),
  );
}

console.log('\n"Tambah waktu" ditolak untuk tes berwaktu baku per bagian (BUG-010, keputusan HRD 29 Oktober 2026)');
for (const m of [ScoringMethod.CFIT_IQ, ScoringMethod.KRAEPELIN_GRID_ACCURACY, ScoringMethod.KRAEPELIN_SPEED_ACCURACY]) {
  benar(`${m} → ditolak, dengan alasan`, (tambahWaktuDitolak(m) ?? '').includes('waktu baku per bagian'));
}
for (const m of [ScoringMethod.DISC_FORCED_CHOICE, ScoringMethod.PAPI_PAIRED_COMPARISON]) {
  sama(`${m} → tetap boleh`, tambahWaktuDitolak(m), null);
}
benar(
  'grantExtraTime() memeriksanya di server',
  readFileSync('src/lib/sessions.ts', 'utf8').includes('tambahWaktuDitolak(attempt.testDefinition.scoringMethod)'),
);

console.log('\nPrescreening/ujian tidak diterbitkan dua kali serentak (BUG-011, 28 Oktober 2026)');
{
  const sl = readFileSync('src/lib/screening-link.ts', 'utf8');
  const i = sl.indexOf('const baruSaja = await tx.screeningSubmission.findFirst(');
  benar('terbitkanTautan menolak tautan sejenis yang baru saja terbit, di bawah kunci', i > 0 && i < sl.indexOf('await tx.screeningSubmission.updateMany({', i));
  benar('jeda kirim ulang 60 detik', sl.includes('export const JEDA_KIRIM_ULANG_DETIK = 60;'));
}

// ============================================================
// PERPANJANG LINK (9h butir 1 & jawaban 1–2, 30 Oktober 2026)
// Tanggal + jam WIB (bawaan 23.59), tidak lampau, ≤ 90 hari, alasan opsional.
// ============================================================
console.log('\nPerpanjang link (9h):');
{
  const kini = new Date('2026-10-30T05:00:00.000Z'); // 30 Okt 12.00 WIB
  sama('jam bawaan 23.59', JAM_TENGGAT_BAWAAN, '23:59');
  sama(
    '"2026-11-06" 23:59 WIB = 16:59:59.999 UTC (akhir menit, bukan awalnya)',
    tenggatWib('2026-11-06', '23:59')?.toISOString(),
    '2026-11-06T16:59:59.999Z',
  );
  sama('jam dini hari tidak menggeser tanggal: 00:30 WIB', tenggatWib('2026-11-06', '00:30')?.toISOString(), '2026-11-05T17:30:59.999Z');
  sama('31 Februari ditolak (tidak digeser diam-diam)', tenggatWib('2026-02-31', '10:00'), null);
  sama('jam 24:30 ditolak', tenggatWib('2026-11-06', '24:30'), null);
  sama('jam tanpa dua digit ditolak', tenggatWib('2026-11-06', '9:00'), null);
  sama('hari ini lebih siang → boleh', periksaTenggatBaru('2026-10-30', '13:00', kini).ok, true);
  sama('hari ini lebih pagi → ditolak (sudah lewat)', periksaTenggatBaru('2026-10-30', '11:00', kini).ok, false);
  sama('kemarin → ditolak', periksaTenggatBaru('2026-10-29', '23:59', kini).ok, false);
  sama(`${MAKS_HARI_BUKA} hari lagi → boleh`, periksaTenggatBaru('2027-01-28', '11:00', kini).ok, true);
  sama(`lebih dari ${MAKS_HARI_BUKA} hari → ditolak`, periksaTenggatBaru('2027-01-29', '23:59', kini).ok, false);
  sama('alasan kosong → boleh (opsional)', periksaAlasanPerpanjang(''), null);
  sama('alasan tidak disebut → boleh', periksaAlasanPerpanjang(undefined), null);
  sama('alasan pendek "ok" → boleh (tidak ada minimal huruf lagi)', periksaAlasanPerpanjang('ok'), null);
  benar('alasan lewat batas → ditolak', periksaAlasanPerpanjang('a'.repeat(BATAS_ALASAN_PERPANJANG + 1)) !== null);
  // Aturan sesi yang boleh diperpanjang = aturan buka yang sudah ada.
  sama(
    'sesi aktif, tes belum selesai → boleh',
    periksaBukaKembali({ status: SessionStatus.IN_PROGRESS, pengerjaan: [P('Tes A', AttemptStatus.IN_PROGRESS)] }).bisa,
    true,
  );
  sama(
    'sesi semua tes selesai → ditolak',
    periksaBukaKembali({ status: SessionStatus.COMPLETED, pengerjaan: [P('Tes A', AttemptStatus.SUBMITTED)] }).bisa,
    false,
  );
  sama(
    'sesi dibatalkan → ditolak',
    periksaBukaKembali({ status: SessionStatus.CANCELLED, pengerjaan: [P('Tes A', AttemptStatus.NOT_STARTED)] }).bisa,
    false,
  );
  // Server: kedua jalan Perpanjang bersyarat tenggat LAMA (dua HRD bersamaan) dan
  // mencatat PERPANJANG_LINK di transaksi yang sama; link dikembalikan dari tokenId.
  const ss = readFileSync('src/lib/sessions.ts', 'utf8');
  const pt = readFileSync('src/lib/perpanjang-tautan.ts', 'utf8');
  const iS = ss.indexOf('export async function perpanjangSesi(');
  benar('perpanjangSesi: updateMany bersyarat expiresAt lama', iS > 0 && ss.indexOf('where: { id: args.sessionId, expiresAt: session.expiresAt }', iS) > iS);
  benar("perpanjangSesi: catatan PERPANJANG_LINK di transaksi", ss.indexOf("jenis: 'PERPANJANG_LINK'", iS) > iS);
  benar('perpanjangSesi: link sama (rebuildCandidateLink)', ss.indexOf('link: rebuildCandidateLink(session.tokenId)', iS) > iS);
  benar('perpanjangSesi: test_attempts tidak disentuh', !ss.slice(iS, ss.indexOf('export async function reissueSessionLink')).includes('testAttempt.'));
  benar('perpanjangTautan: bersyarat expiresAt & status lama', pt.includes('where: { id: tautan.id, expiresAt: tautan.expiresAt, status: tautan.status }'));
  benar("perpanjangTautan: catatan PERPANJANG_LINK", pt.includes("jenis: 'PERPANJANG_LINK'"));
  benar('perpanjangTautan: prescreening WhatsApp ditolak', pt.includes('JenisTautan.PRESCREENING_WA'));
  // 9i: 'Perpanjang +N hari' di halaman sesi dihapus dari layar — satu-satunya jalan Perpanjang link di tab.
  const sa = readFileSync('src/app/hrd/sessions/[sessionId]/SessionActions.tsx', 'utf8');
  benar('halaman sesi tidak lagi mengirim EXTEND', !sa.includes("action: 'EXTEND'"));
  // Ubah tes khusus admin, alasan wajib (9i C7); aturan PER TES sejak 12 November 2026.
  const ALASAN = 'lowongan keliru dipetakan';
  sama('ubah tes: admin, belum mulai, beralasan → boleh', periksaSesuaikanTes({ admin: true, statusSesi: SessionStatus.PROFILE_COMPLETED, alasan: ALASAN }), null);
  sama('ubah tes: admin, SEBAGIAN tes sudah dikerjakan → tetap boleh (aturan per tes)', periksaSesuaikanTes({ admin: true, statusSesi: SessionStatus.IN_PROGRESS, alasan: ALASAN }), null);
  // T012 (16 November 2026): sesi SELESAI boleh ditambah tes selama belum diputuskan.
  sama('ubah tes: sesi SELESAI, belum diputuskan → boleh (T012)', periksaSesuaikanTes({ admin: true, statusSesi: SessionStatus.COMPLETED, alasan: ALASAN }), null);
  sama('ubah tes: sudah diputuskan → ditolak (T012)', periksaSesuaikanTes({ admin: true, statusSesi: SessionStatus.COMPLETED, alasan: ALASAN, sudahDiputuskan: true }), PESAN_SUDAH_DIPUTUSKAN);
  {
    const kini = new Date('2026-11-18T03:00:00.000Z');
    const lewat = new Date('2026-11-10T16:59:59.999Z');
    const hidup = new Date('2026-11-25T16:59:59.999Z');
    sama('T012 sesi selesai, link masih hidup → tanggal tidak diubah', berlakuTambahTes({ selesai: true, expiresAt: hidup, berlakuSampai: null, sekarang: kini }), { ok: true, berlakuSampai: null });
    benar('T012 sesi selesai, link lewat, tanpa tanggal → ditolak', !berlakuTambahTes({ selesai: true, expiresAt: lewat, berlakuSampai: null, sekarang: kini }).ok);
    const t = berlakuTambahTes({ selesai: true, expiresAt: lewat, berlakuSampai: '2026-11-25', sekarang: kini });
    sama('T012 sesi selesai, link lewat, tanggal baru → akhir hari WIB', t.ok ? t.berlakuSampai?.toISOString() : null, '2026-11-25T16:59:59.999Z');
    benar('T012 tanggal yang sudah lewat → ditolak', !berlakuTambahTes({ selesai: true, expiresAt: lewat, berlakuSampai: '2026-11-17', sekarang: kini }).ok);
    sama('T012 sesi belum selesai → aturan lama (tidak diminta tanggal)', berlakuTambahTes({ selesai: false, expiresAt: lewat, berlakuSampai: null, sekarang: kini }), { ok: true, berlakuSampai: null });
  }
  benar('ubah tes: HRD biasa → ditolak', periksaSesuaikanTes({ admin: false, statusSesi: SessionStatus.PENDING, alasan: ALASAN }) !== null);
  benar('ubah tes: alasan kosong → ditolak', periksaSesuaikanTes({ admin: true, statusSesi: SessionStatus.PENDING, alasan: '' }) !== null);
  benar('ubah tes: alasan terlalu pendek → ditolak', periksaSesuaikanTes({ admin: true, statusSesi: SessionStatus.PENDING, alasan: 'salah' }) !== null);
  const rS = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  benar('route: Sesuaikan tes memakai periksaSesuaikanTes() dengan peran dari guard', rS.includes("admin: user.role === 'ADMIN'") && rS.includes('periksaSesuaikanTes({'));
  const ll = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  benar('layar: tombol Ubah tes untuk admin; sesi selesai jadi "Tambah tes" (T012)', /adminSaya &&\s*\(semuaSelesai \|\| it\.keadaan !== 'KEDALUWARSA'\) &&\s*bolehDiTab\('SESUAIKAN_TES'\)/.test(ll) && ll.includes("semuaSelesai ? 'Tambah tes'"));
  // Ganti link di Detail kandidat (9i butir 9): khusus admin, alasan wajib.
  sama('ganti link: admin beralasan → boleh', periksaGantiLink({ admin: true, alasan: 'link bocor ke grup WA' }), null);
  benar('ganti link: HRD biasa → ditolak', periksaGantiLink({ admin: false, alasan: 'link bocor ke grup WA' }) !== null);
  benar('ganti link: alasan kosong → ditolak', periksaGantiLink({ admin: true, alasan: '' }) !== null);
  benar('ganti link: alasan pendek → ditolak', periksaGantiLink({ admin: true, alasan: 'bocor' }) !== null);
  benar('route: GANTI_LINK diperiksa peran guard sebelum menulis', rS.includes("periksaGantiLink({ admin: user.role === 'ADMIN'") && rS.indexOf('periksaGantiLink({') < rS.indexOf("case 'GANTI_LINK'"));
  { const g = rS.slice(rS.indexOf("case 'GANTI_LINK'"), rS.indexOf("case 'LIHAT_LINK'")); benar('route: GANTI_LINK memakai reissueSessionLink (link lama mati, lencana menyala) dan mencatat alasan', g.includes('reissueSessionLink(') && g.includes('Alasan:')); }
  // Detail kandidat dirombak (mockup M-02, 27 Nov 2026): GantiLink diserahkan sebagai
  // `gantiLink`, tetap hanya kalau `adminSaya` dan ada sesi.
  benar('Detail kandidat: Ganti link hanya untuk admin', /gantiLink=\{\s*adminSaya && sesi \? \(/.test(ll) && ll.includes('<GantiLink'));
  // Kirim ulang link yang SAMA lewat WhatsApp (jendela "Link tes", 27 Nov 2026):
  // jalur `ulang` server, tapi tercatat KIRIM_ULANG dan tidak pernah berbunyi "link baru".
  {
    const rk = readFileSync('src/app/api/hrd/kiriman/route.ts', 'utf8');
    const jk = readFileSync('src/app/hrd/_ui/JendelaKirim.tsx', 'utf8');
    const kr = readFileSync('src/lib/kiriman.ts', 'utf8');
    benar('kirim ulang WA (sama): dicatat TAHAP_KIRIM_ULANG, lencana link baru tidak disentuh', (rk.match(/b\.sama \? TAHAP_KIRIM_ULANG : TAHAP_LINK_BARU/g) ?? []).length === 2 && rk.includes('email.terkirim && !b.sama'));
    benar('kirim ulang WA (sama): antrean memperlakukannya seperti link baru (kandidat boleh sudah mulai)', kr.includes('b.tahap === TAHAP_LINK_BARU || b.tahap === TAHAP_KIRIM_ULANG'));
    benar('kirim ulang WA (sama): jendela kirim tidak menyebut link lama mati', jk.includes("sama\n                          ? 'Link yang sama dengan yang dipegang kandidat") || /sama\s*\?\s*'Link yang sama dengan yang dipegang kandidat/.test(jk));
    benar('kirim ulang WA (sama): kabar "link lamanya sudah mati" hanya untuk link baru', ll.includes('if (kirimFor.ulang && !kirimFor.sama)'));
    // Ditemukan uji 27 Nov 2026: jalur WhatsApp sempat tidak membawa `sama` → tercatat LINK_BARU.
    benar('kirim ulang WA (sama): penanda ikut di KEDUA badan KIRIM (email & WhatsApp)', (jk.match(/\.\.\.\(sama \? \{ sama: true \} : \{\}\)/g) ?? []).length === 2);
  }
  // Garis waktu lamaran di Detail kandidat (mockup M-05, 27 Nov 2026): dari riwayat_tahap,
  // jam "menjawab" ketikan HRD tetap tersembunyi (9g). NAMA HRD tampil sejak 27 Nov 2026
  // (keputusan pemilik — 9d hanya melarang ANGKA per HRD): "oleh {nama}", baris perkiraan
  // tanpa nama, dan tidak ada hitungan per HRD.
  {
    const rr = readFileSync('src/app/api/hrd/lamaran/[id]/riwayat/route.ts', 'utf8');
    const gw = readFileSync('src/app/hrd/lamaran/GarisWaktuLamaran.tsx', 'utf8');
    const pl = readFileSync('src/app/hrd/_kandidat/Pipeline.tsx', 'utf8');
    const pk = readFileSync('src/lib/pipeline-kandidat.ts', 'utf8');
    benar('garis waktu: route mengirim nama lewat namaPengguna(), baris perkiraan tanpa nama', rr.includes('await namaPengguna(') && rr.includes("oleh: r.sumber !== 'perkiraan' && r.olehId ? (nama.get(r.olehId) ?? null) : null"));
    benar('halaman Kandidat: rincian riwayat ikut mengirim nama (perkiraan tanpa nama)', pk.includes("oleh: r.sumber !== 'perkiraan' && r.olehId ? (namaHrd.get(r.olehId) ?? null) : null"));
    benar('garis waktu & halaman Kandidat menulis pelaku lewat tulisOleh() yang sama', gw.includes('{tulisOleh(b)}') && pl.includes('{tulisOleh(x)}'));
    benar('tulisOleh: nama → "oleh {nama}"', tulisOleh({ keadaan: 'diterima', olehHrd: true, oleh: 'Ulfa' }) === 'oleh Ulfa');
    benar('tulisOleh: HRD tanpa nama (akun terhapus) → "oleh HRD"', tulisOleh({ keadaan: 'lolos_cv', olehHrd: true, oleh: null }) === 'oleh HRD');
    // 28 Nov 2026 (keputusan pemilik): "kandidat / sistem" dipisah per jenis kejadian.
    for (const k of ['menjawab', 'mulai', 'selesai', 'penawaran_dijawab', 'mundur']) {
      benar(`tulisOleh: ${k} tanpa pelaku → "oleh kandidat"`, tulisOleh({ keadaan: k, olehHrd: false, oleh: null }) === 'oleh kandidat');
    }
    for (const k of ['diterima', 'link_terbit', 'link_terkirim', 'pemetaan_berubah', 'tidak_hadir', 'diputuskan']) {
      benar(`tulisOleh: ${k} tanpa pelaku → "oleh sistem"`, tulisOleh({ keadaan: k, olehHrd: false, oleh: null }) === 'oleh sistem');
    }
    benar('tulisOleh: kejadian kandidat yang ADA pelaku HRD tetap menyebut HRD', tulisOleh({ keadaan: 'mundur', olehHrd: true, oleh: 'Ulfa' }) === 'oleh Ulfa');
    benar('KEJADIAN_KANDIDAT hanya berisi jenis kejadian yang dikenal (KEADAAN_RIWAYAT)', KEJADIAN_KANDIDAT.every((k) => (KEADAAN_RIWAYAT as readonly string[]).includes(k)));
    // 28 November 2026 (keputusan pemilik): lamaran dari "Tarik email" = "oleh sistem",
    // sama dengan tarik terjadwal; ketik manual & impor CSV tetap menyebut HRD-nya.
    const mb = readFileSync('src/lib/mailbox.ts', 'utf8');
    const ap = readFileSync('src/lib/applications.ts', 'utf8');
    benar('Tarik email: riwayat "diterima" tanpa pelaku (oleh sistem)', /riwayatDiterima\(\{[^}]*olehId: null \}\)/.test(mb) && !/riwayatDiterima\(\{[^}]*olehId: olehId/.test(mb));
    benar('Tarik email: siapa yang menekan tetap tercatat di importedById', mb.includes('importedById: olehId ?? null'));
    benar('Ketik manual & impor CSV: riwayat "diterima" tetap membawa pelaku HRD', (ap.match(/riwayatDiterima\(/g) ?? []).length === 2 && !/riwayatDiterima\(\{[^}]*olehId: null/.test(ap));
    benar('tidak ada lagi tulisan gabungan "kandidat / sistem" di garis waktu', !/kandidat \/ sistem/.test(readFileSync('src/lib/label-riwayat.ts', 'utf8').replace(/^\s*(\/\/|\*).*$/gm, '')));
    benar('tidak ada hitungan per HRD (groupBy olehId) di route & rincian', !/groupBy[\s\S]{0,80}olehId/.test(rr + pk));
    benar('garis waktu: baris "menjawab" ber-oleh tetap disembunyikan', rr.includes("NOT: { keadaan: 'menjawab', olehId: { not: null } }"));
    benar('halaman Kandidat: baris "menjawab" ber-oleh ikut disembunyikan (saringan yang sama)', pk.includes("where: { NOT: { keadaan: 'menjawab', olehId: { not: null } } }"));
    benar('garis waktu: kalimat kejadian SATU sumber (label-riwayat) untuk Detail & Pipeline', gw.includes("from '@/lib/label-riwayat'") && pl.includes("from '@/lib/label-riwayat'") && !pl.includes('const LABEL_RIWAYAT'));
  }
  // Skala huruf S-05 (27 Nov 2026): satu tempat, dan Detail kandidat / Link tes memakainya —
  // judul bagian Montserrat 16/700, bukan label kapital kecil.
  {
    const sk = readFileSync('src/app/hrd/_ui/SkalaHuruf.ts', 'utf8');
    const dk = readFileSync('src/app/hrd/lamaran/DetailKandidat.tsx', 'utf8');
    const lt = readFileSync('src/app/hrd/_ui/JendelaLinkTes.tsx', 'utf8');
    benar('skala huruf: lima tingkat di SATU berkas (22/700 · 16/700 · 15/600 · 14/500 · 12,5/400)', sk.includes("text-[22px] font-bold") && sk.includes("text-[16px] font-bold") && sk.includes("text-[15px] font-semibold") && sk.includes("text-[14px] font-medium") && sk.includes("text-[12.5px] font-normal"));
    benar('skala huruf: Detail kandidat & Link tes memakai HURUF, judul bagian bukan kapital kecil', dk.includes('HURUF.judulBagian') && lt.includes('HURUF.judulBagian') && !dk.includes('tracking-label'));
    benar('skala huruf: tanpa hex mentah di Detail kandidat / Link tes / SkalaHuruf', !/#[0-9a-fA-F]{6}\b/.test(dk + lt + sk.replace(/\/\*[\s\S]*?\*\//g, '')));
  }
  const gl = readFileSync('src/app/hrd/_ui/GantiLink.tsx', 'utf8');
  benar('Ganti link: konfirmasi sebelum jalan, Salin, kirim ulang', gl.includes('Ya, ganti link') && gl.includes("'Salin'") && gl.includes('Kirim ulang ke kandidat'));
  // Riwayat per sesi di Detail kandidat (9i butir 10).
  const rw = susunRiwayatSesi({
    log: [
      { pada: '2026-10-30T02:00:00.000Z', oleh: 'Ani', action: 'COMMENT', note: 'Menampilkan ulang link tes.' },
      { pada: '2026-10-31T02:00:00.000Z', oleh: 'Budi', action: 'RECALCULATED', note: null },
    ],
    perpanjang: [{ pada: '2026-10-30T09:00:00.000Z', oleh: 'Ani', sasaran: 'sesi:x', sebelum: { tenggat: '2026-10-31T16:59:59.999Z' }, sesudah: { tenggat: '2026-11-07T16:59:59.999Z', alasan: 'sakit', linkDitampilkan: true } }],
  });
  sama('riwayat: terbaru dulu, dua sumber digabung', rw.map((b) => b.oleh + ':' + b.sumber), ['Budi:TINDAKAN', 'Ani:PERPANJANG', 'Ani:TINDAKAN']);
  sama('riwayat: aksi tanpa catatan pakai labelnya', rw[0].teks, 'Menghitung ulang hasil.');
  benar('riwayat: perpanjang menyebut tenggat baru, link tampil, alasan', rw[1].teks.includes('sampai 7 Nov 2026') && rw[1].teks.includes('Link ditampilkan') && rw[1].teks.includes('Alasan: sakit'));
  sama('riwayat: perpanjang tautan disebut tautan', teksPerpanjang('tautan:y', {}, {}), 'Memperpanjang tautan.');
  const rr = readFileSync('src/app/api/hrd/sessions/[sessionId]/riwayat/route.ts', 'utf8');
  benar('route riwayat: semua HRD (getApiHrdUser), baca saja', rr.includes('getApiHrdUser()') && !['.create(', '.update(', '.delete(', '.upsert('].some((x) => rr.includes(x)));
  benar('Detail kandidat: bagian Riwayat untuk semua HRD', ll.includes('<RiwayatSesi'));
}

async function ujiAntreanSimpan() {
  console.log('\nPenyimpanan jawaban berurut per soal (BUG-008, 28 Oktober 2026)');
  const tunda = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const terkirim: Array<[string, string]> = [];
  let serentakMaks = 0;
  let serentak = 0;
  // Permintaan PERTAMA tiap soal sengaja lambat — meniru lambda yang tertinggal.
  const sudahLambat = new Set<string>();
  const opsi = { tunggu: () => Promise.resolve(), jeda: jedaUlang };
  const simpan = antreanSimpan<string>(async (kunci, nilai) => {
    serentak++;
    serentakMaks = Math.max(serentakMaks, serentak);
    await tunda(sudahLambat.has(kunci) ? 5 : 60);
    sudahLambat.add(kunci);
    terkirim.push([kunci, nilai]);
    serentak--;
    return 'ok' as const;
  }, opsi);
  await Promise.all([simpan('A', 'paling'), simpan('A', 'paling+kurang'), simpan('B', 'b1')]);
  const terakhirA = terkirim.filter(([k]) => k === 'A').at(-1)?.[1];
  sama('soal A: yang tersimpan TERAKHIR adalah pilihan terakhir', terakhirA, 'paling+kurang');
  sama('soal A: dua pilihan → dua kiriman berurutan, bukan serentak', terkirim.filter(([k]) => k === 'A').length, 2);
  benar('soal berbeda tetap dikirim serentak', serentakMaks === 2);

  terkirim.length = 0;
  await Promise.all(['1', '2', '3', '4', '5'].map((v) => simpan('C', v)));
  sama('lima tekanan cepat: yang di antaranya dilewati, yang terakhir tetap terkirim', terkirim.map(([, v]) => v), ['1', '5']);

  terkirim.length = 0;
  let pertama = true;
  const simpanGagal = antreanSimpan<string>(async (_, v) => {
    await tunda(10);
    if (pertama) {
      pertama = false;
      throw new Error('jaringan putus');
    }
    terkirim.push(['D', v]);
    return 'ok' as const;
  }, opsi);
  await Promise.all([simpanGagal('D', 'x'), simpanGagal('D', 'y')]);
  sama('pengirim yang melempar tidak menghentikan antrean; yang terbaru yang dikirim ulang', terkirim.map(([, v]) => v), ['y']);

  console.log('\nBUG-035 — jawaban yang gagal karena koneksi DIULANG sampai tersimpan');
  {
    // Server tiruan: tiga permintaan pertama putus (melempar / 503), lalu pulih.
    const tersimpan = new Map<string, string>();
    let putus = 3;
    const jejak: string[] = [];
    const jeda: number[] = [];
    const q = antreanSimpan<string>(
      async (kunci, v) => {
        await tunda(2);
        if (putus > 0) {
          putus--;
          if (putus % 2 === 0) throw new Error('jaringan putus');
          return bacaStatusSimpan(503);
        }
        tersimpan.set(kunci, v);
        return 'ok';
      },
      {
        tunggu: () => Promise.resolve(),
        jeda: (n) => {
          const ms = jedaUlang(n);
          jeda.push(ms);
          return ms;
        },
        padaGagal: (n) => jejak.push(`gagal${n}`),
        padaPulih: () => jejak.push('pulih'),
      },
    );
    await Promise.all([q('7', 'B'), q('8', 'D'), q('9', 'A')]);
    sama('tiga jawaban yang dipilih saat offline semuanya tersimpan', [...tersimpan.entries()].sort(), [['7', 'B'], ['8', 'D'], ['9', 'A']]);
    benar('kegagalan dilaporkan lalu pulih', jejak.includes('gagal1') && jejak.includes('pulih'));
    benar('diulang berjeda (2 dtk lalu naik), bukan langsung', jeda.length >= 1 && jeda.every((ms) => ms >= 2_000));
    sama('tidak ada yang tertinggal di antrean', q.sisa(), 0);

    // Pilihan baru selama menunggu ulang menggantikan yang gagal.
    const dikirim: string[] = [];
    let gagalSekali = true;
    let lepaskan: () => void = () => undefined;
    const q2 = antreanSimpan<string>(
      async (_, v) => {
        dikirim.push(v);
        if (gagalSekali) {
          gagalSekali = false;
          return 'ulang';
        }
        return 'ok';
      },
      { tunggu: () => new Promise<void>((ok) => (lepaskan = ok)), jeda: jedaUlang },
    );
    const jalan = q2('X', 'lama');
    await tunda(5);
    void q2('X', 'baru');
    lepaskan();
    await jalan;
    sama('yang dikirim ulang adalah pilihan TERBARU, bukan yang gagal', dikirim, ['lama', 'baru']);

    // `lewati` (mis. BAGIAN_LEWAT) tidak diulang; `berhenti` menghentikan semuanya.
    let n = 0;
    const q3 = antreanSimpan<string>(async () => (n++, 'lewati'), opsi);
    await q3('Y', 'a');
    sama('keputusan server (lewati) tidak diulang', n, 1);
    let m = 0;
    const q4 = antreanSimpan<string>(async () => (m++, 'berhenti'), opsi);
    await q4('Z', 'a');
    await q4('Z2', 'b');
    sama('attempt tertutup (berhenti): kiriman berikutnya tidak dikirim', m, 1);

    sama('status 503/429/408 diulang, 400/403/404 tidak', ['503', '429', '408', '400', '403', '404', '200'].map((s) => bacaStatusSimpan(Number(s))), ['ulang', 'ulang', 'ulang', 'lewati', 'lewati', 'lewati', 'ok']);

    // Tombol kirim menunggu antrean; yang masih tertahan koneksi dilaporkan.
    let tersambung = false;
    const q5 = antreanSimpan<string>(async () => (tersambung ? 'ok' : 'ulang'), {
      tunggu: () => tunda(20).then(() => undefined),
      jeda: jedaUlang,
    });
    void q5('W', 'a');
    benar('selesai() melapor belum beres selagi jawaban masih diulang', !(await q5.selesai(60)));
    tersambung = true;
    benar('selesai() beres begitu koneksi pulih', await q5.selesai(1_000));
  }

  // Keempat runner memakai antrean berulang dan menahan tombol kirim.
  const { readFileSync } = await import('node:fs');
  for (const f of ['DiscRunner', 'PapiRunner', 'BelbinRunner', 'CfitRunner']) {
    const s = readFileSync(`src/app/t/[token]/test/[attemptId]/${f}.tsx`, 'utf8');
    benar(`${f}: antrean memakai jeda ulang`, /antreanSimpan<[^]*?jeda: jedaUlang/.test(s));
    // T041: DISC/PAPI/Belbin menunggu sampai antrean KOSONG lewat kirimSesudahAntrean();
    // CFIT tetap menunggu 10 dtk (bagian waktunya sendiri).
    benar(
      `${f}: kirim menunggu jawaban yang belum tersimpan`,
      f === 'CfitRunner' ? s.includes('.selesai(10_000)') : s.includes('kirimSesudahAntrean({') && s.includes('antrean: simpanBerurut,'),
    );
    benar(`${f}: tidak lagi menelan galat jaringan sendiri`, !s.includes("'Jawaban terakhir gagal tersimpan. Periksa koneksi Anda.'"));
  }
}

async function ujiAntreanUrut() {
  console.log('\nBUG-023 — antrean kirim Kraepelin kotak: berurutan, yang gagal diulang');
  const tunggu = () => Promise.resolve();
  // Server tiruan yang hanya menerima soal BERIKUTNYA (aturan route answer).
  const tersimpan: number[] = [];
  let putus = 2; // dua permintaan pertama untuk soal 2 gagal (koneksi putus)
  let serentak = 0;
  let maksSerentak = 0;
  const jejak: string[] = [];
  const a = antreanUrut<number>(
    async (n): Promise<HasilKirim> => {
      serentak++;
      maksSerentak = Math.max(maksSerentak, serentak);
      await new Promise((ok) => setTimeout(ok, 5));
      serentak--;
      if (n === 2 && putus-- > 0) throw new Error('jaringan putus');
      if (n !== tersimpan.length + 1) return 'lewati';
      tersimpan.push(n);
      return 'ok';
    },
    { tunggu, jeda: () => 0, padaGagal: (g) => jejak.push(`gagal${g}`), padaPulih: () => jejak.push('pulih') },
  );
  for (let n = 1; n <= 6; n++) a.tambah(n);
  await a.kosong();
  sama('semua jawaban tersimpan berurutan walau koneksi putus di tengah', tersimpan, [1, 2, 3, 4, 5, 6]);
  benar('tidak pernah dua permintaan serentak', maksSerentak === 1);
  sama('gagal berturut diberi tahu, lalu pulih', jejak, ['gagal1', 'gagal2', 'pulih']);

  const dikirim: number[] = [];
  const b = antreanUrut<number>(
    async (n) => {
      dikirim.push(n);
      return n === 2 ? 'berhenti' : 'ok';
    },
    { tunggu, jeda: () => 0 },
  );
  for (let n = 1; n <= 4; n++) b.tambah(n);
  await b.kosong();
  b.tambah(9);
  await b.kosong();
  sama('attempt tertutup: sisa antrean dibuang, tambahan diabaikan', dikirim, [1, 2]);

  const c: number[] = [];
  const d = antreanUrut<number>(
    async (n) => {
      c.push(n);
      return n === 1 ? 'lewati' : 'ok';
    },
    { tunggu, jeda: () => 0 },
  );
  d.tambah(1);
  d.tambah(2);
  await d.kosong();
  sama('keputusan server (lewati) tidak diulang, antrean jalan terus', c, [1, 2]);

  const runner = readFileSync('src/app/t/[token]/test/[attemptId]/KraepelinGridRunner.tsx', 'utf8');
  benar('runner Kraepelin kotak mengirim jawaban lewat antreanUrut', runner.includes('antreanUrut(') && runner.includes('antrean.current?.tambah('));
  benar('kirim menunggu antrean habis sebelum submit', runner.includes('antrean.current?.kosong()'));
}

/** T041: tombol kirim DISC/PAPI/Belbin — tunggu antrean kosong, ulangi galat sementara. */
async function ujiKirimSesudahAntrean() {
  console.log('\nT041 — kirim sesudah antrean kosong');
  const tanpaTunggu = async () => {};
  // Antrean yang baru kosong pada pengecekan ketiga.
  let cek = 0;
  const antrean = { selesai: async () => ++cek >= 3, sisa: () => 2 };
  const kabar: (string | null)[] = [];
  const r1 = await kirimSesudahAntrean({
    antrean,
    kirim: async () => new Response(null, { status: 200 }),
    kabar: (p) => kabar.push(p),
    tunggu: tanpaTunggu,
    jeda: () => 0,
  });
  sama('antrean belum kosong → ditunggu, lalu terkirim', r1, 'ok');
  benar('jumlah yang masih dikirim disebut selama menunggu', kabar.includes(pesanMasihDikirim(2)));
  // Server 503 dua kali lalu berhasil.
  let n = 0;
  const r2 = await kirimSesudahAntrean({
    antrean: { selesai: async () => true, sisa: () => 0 },
    kirim: async () => new Response(null, { status: ++n < 3 ? 503 : 200 }),
    kabar: () => {},
    tunggu: tanpaTunggu,
    jeda: () => 0,
  });
  sama('503 diulang sampai berhasil', [r2, n], ['ok', 3]);
  const r3 = await kirimSesudahAntrean({
    antrean: { selesai: async () => true, sisa: () => 0 },
    kirim: async () => new Response(null, { status: 409 }),
    kabar: () => {},
    tunggu: tanpaTunggu,
    jeda: () => 0,
  });
  sama('409 (sudah tertutup) = selesai', r3, 'ok');
  let m = 0;
  const r4 = await kirimSesudahAntrean({
    antrean: { selesai: async () => true, sisa: () => 0 },
    kirim: async () => {
      m++;
      return new Response(null, { status: 403 });
    },
    kabar: () => {},
    tunggu: tanpaTunggu,
    jeda: () => 0,
  });
  sama('403 (keputusan server) tidak diulang', [r4, m], ['gagal', 1]);
}

void ujiAntreanSimpan().then(ujiAntreanUrut).then(ujiKirimSesudahAntrean).then(() => {
  // --- Alur gabung psikotes + tes teknis (9i Tahap 6) ---
{
  console.log('\nAlur gabung: gerbang tes teknis');
  const A = AttemptStatus;
  const kini = new Date('2026-11-01T03:00:00Z');
  const besok = new Date('2026-11-02T03:00:00Z');
  const kemarin = new Date('2026-10-31T03:00:00Z');
  const dasar = { sesiStatus: SessionStatus.IN_PROGRESS, sesiExpiresAt: besok, dataDiri: true, tautan: { dijawab: false }, sekarang: kini };
  const semua = [A.NOT_STARTED, A.IN_PROGRESS, A.SUBMITTED, A.AUTO_SUBMITTED, A.EXPIRED];
  // Semua kombinasi dua attempt: terbuka hanya kalau KEDUANYA selesai.
  let cocok = true;
  for (const x of semua) for (const y of semua) {
    const g = gerbangTesTeknis({ ...dasar, attempts: [{ status: x }, { status: y }] });
    const harus = isAttemptFinished(x) && isAttemptFinished(y);
    if (g.boleh !== harus) cocok = false;
    if (!g.boleh && !harus && g.alasan !== 'PSIKOTES_BELUM_SELESAI') cocok = false;
  }
  benar('gerbang: 25 kombinasi status — terbuka hanya kalau semua psikotes selesai (waktu habis = selesai)', cocok);
  sama('gerbang: tanpa psikotes (tes teknis saja) → terbuka', gerbangTesTeknis({ ...dasar, attempts: [] }), { boleh: true });
  sama('gerbang: data diri belum', gerbangTesTeknis({ ...dasar, dataDiri: false, attempts: [] }), { boleh: false, alasan: 'BELUM_DATA_DIRI' });
  sama('gerbang: masa berlaku SESI lewat → terkunci', gerbangTesTeknis({ ...dasar, sesiExpiresAt: kemarin, attempts: [{ status: A.SUBMITTED }] }), { boleh: false, alasan: 'KEDALUWARSA' });
  sama('gerbang: status EXPIRED → terkunci', gerbangTesTeknis({ ...dasar, sesiStatus: SessionStatus.EXPIRED, attempts: [] }), { boleh: false, alasan: 'KEDALUWARSA' });
  sama('gerbang: dibatalkan', gerbangTesTeknis({ ...dasar, sesiStatus: SessionStatus.CANCELLED, attempts: [] }), { boleh: false, alasan: 'DIBATALKAN' });
  sama('gerbang: sudah dijawab → satu kali kirim', gerbangTesTeknis({ ...dasar, tautan: { dijawab: true }, attempts: [] }), { boleh: false, alasan: 'SUDAH_DIJAWAB' });
  sama('gerbang: tanpa tautan', gerbangTesTeknis({ ...dasar, tautan: null, attempts: [] }), { boleh: false, alasan: 'TIDAK_ADA' });

  // 28 Nov 2026 sore (keputusan pemilik, menggantikan "tes teknis dulu, psikotes
  // menyusul"): tes teknis TETAP terbuka, psikotes tambahan LANGSUNG bisa dimulai.
  console.log('\nAlur gabung: psikotes ditambah sesudah tes teknis terbuka');
  const jam = (h: number, m = 0) => new Date(Date.UTC(2026, 10, 1, h, m));
  const awal = [
    { status: A.SUBMITTED, createdAt: jam(1), submittedAt: jam(2) },
    { status: A.AUTO_SUBMITTED, createdAt: jam(1), submittedAt: jam(3) },
  ];
  const tambah = { status: A.NOT_STARTED, createdAt: jam(5), submittedAt: null };
  sama('psikotes awal selesai, lalu ditambah → tes teknis TETAP terbuka', gerbangTesTeknis({ ...dasar, attempts: [...awal, tambah] }), { boleh: true });
  sama(
    'psikotes tambahan SEDANG DIKERJAKAN → tes teknis menunggu (aturan psikotes biasa: satu tes berwaktu berjalan)',
    gerbangTesTeknis({ ...dasar, attempts: [...awal, { ...tambah, status: A.IN_PROGRESS }] }),
    { boleh: false, alasan: 'PSIKOTES_BERJALAN' },
  );
  sama(
    'psikotes tambahan selesai, tes teknis belum → tes teknis terbuka lagi',
    gerbangTesTeknis({ ...dasar, attempts: [...awal, { ...tambah, status: A.SUBMITTED, submittedAt: jam(6) }] }),
    { boleh: true },
  );
  benar('kalimat PSIKOTES_BERJALAN = kalimat penolakan psikotes biasa (tanpa nama tes)', PESAN_TOLAK_TES_TEKNIS.PSIKOTES_BERJALAN.includes('Waktunya sedang berjalan dan tetap habis walau Anda tinggalkan.') && readFileSync('src/lib/candidate-session.ts', 'utf8').includes("'Waktunya sedang berjalan dan tetap habis walau Anda tinggalkan.'"));
  const belumAwal = [
    { status: A.SUBMITTED, createdAt: jam(1), submittedAt: jam(2) },
    { status: A.NOT_STARTED, createdAt: jam(1), submittedAt: null },
  ];
  sama('psikotes AWAL belum selesai → tes teknis tetap terkunci (kandidat biasa tidak berubah)', gerbangTesTeknis({ ...dasar, attempts: belumAwal }), { boleh: false, alasan: 'PSIKOTES_BELUM_SELESAI' });
  sama(
    'psikotes AWAL sedang dikerjakan → tetap "belum selesai", bukan pesan baru',
    gerbangTesTeknis({ ...dasar, attempts: [{ status: A.IN_PROGRESS, createdAt: jam(1), submittedAt: null }] }),
    { boleh: false, alasan: 'PSIKOTES_BELUM_SELESAI' },
  );
  sama(
    'ditambah SEBELUM psikotes awal selesai → tes teknis terkunci',
    gerbangTesTeknis({ ...dasar, attempts: [...awal, { status: A.NOT_STARTED, createdAt: jam(2, 30), submittedAt: null }] }),
    { boleh: false, alasan: 'PSIKOTES_BELUM_SELESAI' },
  );
  sama('waktu tidak terbaca → gerbang lama (terkunci)', gerbangTesTeknis({ ...dasar, attempts: [...awal, { status: A.NOT_STARTED }] }), { boleh: false, alasan: 'PSIKOTES_BELUM_SELESAI' });
  const cs9 = readFileSync('src/lib/candidate-session.ts', 'utf8');
  benar('kunci "tes ini terbuka setelah tes teknis dikirim" sudah dibuang (layar & server)', !cs9.includes('TUNGGU_TES_TEKNIS') && !cs9.includes('terbuka setelah tes teknis dikirim'));
  benar('daftar tes, halaman tes, & route start memakai bolehBukaAttempt biasa (2 argumen)', [
    readFileSync('src/app/t/[token]/page.tsx', 'utf8').includes('bolehBukaAttempt(session, attempt.id)'),
    readFileSync('src/app/t/[token]/test/[attemptId]/page.tsx', 'utf8').includes('bolehBukaAttempt(guard.session, params.attemptId)'),
    readFileSync('src/app/api/candidate/[token]/attempt/[attemptId]/start/route.ts', 'utf8').includes('bolehBukaAttempt(guard.session, attempt.id)'),
  ].every(Boolean));
  sama('keterangan: satu psikotes tersisa → "2 tes lagi"', keteranganTesTeknis(['Tes B']), '2 tes lagi: Tes B dan Tes teknis. Selesaikan sebelum masa berlaku link habis.');
  sama('keterangan: dua psikotes tersisa', keteranganTesTeknis(['Tes B', 'Tes C']), '3 tes lagi: Tes B, Tes C dan Tes teknis. Selesaikan sebelum masa berlaku link habis.');
  benar('daftar tes menghitung psikotes yang benar-benar tersisa', readFileSync('src/app/t/[token]/page.tsx', 'utf8').includes('{keteranganTesTeknis(psikotesTersisa)}'));
  const rtt = readFileSync('src/app/api/candidate/[token]/tes-teknis/route.ts', 'utf8');
  benar('tes teknis terkirim, masih ada psikotes → pesan menyebut "Masih ada tes lain di daftar tes."', rtt.includes("hasil.selesai\n        ? 'Terima kasih. Jawaban tes teknis Anda sudah kami terima.'\n        : 'Terima kasih. Jawaban tes teknis Anda sudah kami terima. Masih ada tes lain di daftar tes.'"));
  console.log('\nAlur gabung: sesi selesai');
  sama('selesai: gabung, psikotes selesai, tes teknis belum → BELUM', sesiSelesai({ gabung: true, attempts: [{ status: A.SUBMITTED }], tesTeknis: { dijawab: false } }), false);
  sama('selesai: gabung, keduanya selesai → selesai', sesiSelesai({ gabung: true, attempts: [{ status: A.EXPIRED }], tesTeknis: { dijawab: true } }), true);
  sama('selesai: gabung tes teknis saja, dijawab → selesai', sesiSelesai({ gabung: true, attempts: [], tesTeknis: { dijawab: true } }), true);
  sama('selesai: gabung tanpa tes teknis → aturan lama', sesiSelesai({ gabung: true, attempts: [{ status: A.SUBMITTED }], tesTeknis: null }), true);
  sama('selesai: sesi lama tanpa tes tidak pernah COMPLETED', sesiSelesai({ gabung: false, attempts: [], tesTeknis: null }), false);
  sama('keterangan daftar tes', keteranganTesTeknis(), 'Satu tes lagi: Tes teknis. Selesaikan sebelum masa berlaku link habis.');
  sama('isian baku dari data diri', isianBakuDariDataDiri({ nama: ' Ani ', email: 'ANI@X.ID', jabatan: 'Staff', posisi: null }), { nama: 'Ani', email: 'ani@x.id', jabatan: 'Staff', posisi: '' });
  console.log('\nAlur gabung: sesi selesai & satu masa berlaku di server');
  const ss = readFileSync('src/lib/sessions.ts', 'utf8');
  const cs = readFileSync('src/lib/candidate-session.ts', 'utf8');
  benar('psikotes terakhir selesai TIDAK menutup sesi gabung yang tes teknisnya belum dijawab', cs.includes('if (remaining === 0 && !menungguTesTeknis) {'));
  benar('status sesi dihitung ulang dengan sesiSelesai() (aktifkan / perpanjang / buka kembali)', ss.includes('if (sesiSelesai({ gabung: session.alur === ALUR_GABUNG, attempts, tesTeknis: tt })) {'));
  sama('masa berlaku tes teknis ikut sesi di 4 tempat (perpanjang +N, buka kembali, Perpanjang link, undangan terkirim)', (ss.match(/await samakanMasaTesTeknis\((db|tx), /g) ?? []).length, 4);
  // 4 = 3 pemeriksa buka kembali + `tesTerbukaSesi()` (daftar "akan terbuka /
  // tetap tertutup" di jendela Kirim tes teknis, 24 November 2026 — aturan yang sama).
  sama('tes teknis belum dijawab dibaca sebagai pengerjaan yang belum selesai (pemeriksa buka kembali & jendela kirim tes teknis)', (ss.match(/pengerjaanGabung\(/g) ?? []).length, 4);
  benar('jendela Kirim tes teknis memakai aturan Perpanjang link (periksaBukaKembali + pengerjaanGabung)', /export async function tesTerbukaSesi[\s\S]*?periksaBukaKembali\(\{[\s\S]*?pengerjaanGabung\(/.test(ss));
  const sesuai = ss.slice(ss.indexOf('export async function sesuaikanTesDenganLowongan('), ss.indexOf('\nexport ', ss.indexOf('export async function sesuaikanTesDenganLowongan(') + 10));
  benar('Sesuaikan tes tidak menyentuh tes teknis (9i butir 10)', sesuai.length > 0 && !sesuai.includes('screeningSubmission'));
  benar('simulasi tidak pernah alur gabung', ss.includes('alur: input.simulasi ? null : (input.alur ?? null),'));

  console.log('\nPola tanggal & jam route sesi (B0, 4 November 2026)');
  // Route sempat memakai /^d{4}-…/ (tanpa garis miring terbalik): tanggal yang
  // sah ditolak "Payload tidak valid" dan Perpanjang link tidak pernah berhasil.
  benar('POLA_TANGGAL menerima 2026-11-20', POLA_TANGGAL.test('2026-11-20'));
  benar('POLA_TANGGAL menolak "dddd-dd-dd" dan "20-11-2026"', !POLA_TANGGAL.test('dddd-dd-dd') && !POLA_TANGGAL.test('20-11-2026'));
  benar('POLA_JAM menerima 23:59', POLA_JAM.test('23:59'));
  benar('POLA_JAM menolak "dd:dd" dan "9:00"', !POLA_JAM.test('dd:dd') && !POLA_JAM.test('9:00'));
  const rs = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  const perpanjang = rs.slice(rs.indexOf("action: z.literal('PERPANJANG')"), rs.indexOf('}),', rs.indexOf("action: z.literal('PERPANJANG')")));
  benar('PERPANJANG memakai POLA_TANGGAL & POLA_JAM', perpanjang.includes('regex(POLA_TANGGAL)') && perpanjang.includes('regex(POLA_JAM)'));
  benar(
    'route sesi tidak menulis pola tanggal/jam sendiri',
    !rs.includes(String.raw`regex(/^\d{4}-\d{2}-\d{2}$/)`) && !rs.includes(String.raw`regex(/^\d{2}:\d{2}$/)`),
  );
  let rusak = '';
  try {
    rusak = execSync('git grep -n -E "/\\^d\\{[0-9]" -- src', { encoding: 'utf8' }).trim();
  } catch {
    rusak = ''; // git grep keluar 1 kalau tidak ada yang cocok
  }
  sama('tidak ada pola /^d{N} (garis miring terbalik hilang) di src/', rusak, '');

  console.log('\nJendela jadwal dari halaman sesi (B1, 4 November 2026)');
  // Route …/jadwal mengembalikan { ok, jadwal }; kedua pembacanya harus membuka
  // bungkusnya. Halaman sesi dulu menyimpan json utuh → jendela galat.
  const rj = readFileSync('src/app/api/hrd/sessions/[sessionId]/jadwal/route.ts', 'utf8');
  // 9j Tahap 9: panel jadwal halaman sesi DIBUANG; pembacanya sekarang kedua
  // jendela jadwal (Atur jadwal & Jadwalkan ulang).
  const jj = readFileSync('src/app/hrd/_ui/JendelaJadwal.tsx', 'utf8');
  const ju = readFileSync('src/app/hrd/_ui/JendelaJadwalUlang.tsx', 'utf8');
  const ll = readFileSync('src/app/hrd/lamaran/LamaranList.tsx', 'utf8');
  benar('route jadwal membungkus bahannya sebagai `jadwal`', /NextResponse\.json\(\{\s*ok: true,\s*jadwal: \{/.test(rj));
  benar('jendela jadwal membaca json.jadwal', jj.includes('json.jadwal as JadwalSesi') && ju.includes('json.jadwal as JadwalSesi'));
  benar('9j Tahap 9: panel jadwal halaman sesi dibuang', !existsSync('src/app/hrd/sessions/[sessionId]/JadwalSesiPanel.tsx'));

  console.log('\nHalaman sesi hanya untuk Offering & Bergabung (9j Tahap 9)');
  const tp = readFileSync('src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx', 'utf8');
  const hs = readFileSync('src/app/hrd/sessions/[sessionId]/page.tsx', 'utf8');
  const sa = readFileSync('src/app/hrd/sessions/[sessionId]/SessionActions.tsx', 'utf8');
  benar('hasil wawancara tidak lagi dicatat di halaman sesi (jalan "Hasil: Tidak lolos" hilang)', !tp.includes("action: 'INTERVIEW_OUTCOME'"));
  benar('"Batalkan sesi" disembunyikan untuk tab Interview', hs.includes("tanpaBatal={posisiTab?.tab === 'INTERVIEW'}") && sa.includes('{!tanpaBatal && ('));
  benar('panel penawaran/masuk kerja hanya Offering & Bergabung (+ data lama)', hs.includes("posisiTab?.tab === 'OFFERING' ||") && hs.includes("posisiTab?.tab === 'BERGABUNG' ||"));
  benar('halaman sesi tetap bisa dibuka lewat Detail kandidat', readFileSync('src/app/hrd/lamaran/DetailKandidat.tsx', 'utf8').includes('/hrd/sessions/${it.testSessionId}?dari=lamaran'));
  // 9j Tahap 10: jendela jadwal lama di Progress rekrutmen DIBUANG (tidak ada
  // pemanggilnya sejak Tahap 5–6) — pembacanya kedua jendela di atas.
  benar('jendela jadwal lama dibuang dari Progress rekrutmen', !existsSync('src/app/hrd/_ui/JadwalInterview.tsx') && !ll.includes('bukaJadwal('));
}
console.log('\nTes disusun khusus per kandidat (keputusan HRD 12 November 2026)');
{
  const AKTIF = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'];
  sama('khusus: susunan sah → boleh', periksaTesKhusus(['PAPI', 'DISC'], AKTIF), null);
  benar('khusus: kosong → ditolak (lowongan tes teknis saja diatur di paket lowongan)', periksaTesKhusus([], AKTIF) !== null);
  benar('khusus: kembar → ditolak', periksaTesKhusus(['PAPI', 'PAPI'], AKTIF) !== null);
  benar('khusus: tes tidak aktif / bank soal contoh → ditolak', periksaTesKhusus(['PAPI', 'CFIT_CONTOH'], AKTIF) !== null);
  sama('urutan: ikut paket lowongan, sisanya di ekor menurut urutan baku', urutkanTesKhusus(['CFIT', 'BELBIN', 'DISC'], ['DISC', 'PAPI', 'BELBIN']), ['DISC', 'BELBIN', 'CFIT']);
  sama('urutan: tanpa paket = urutan baku', urutkanTesKhusus(['CFIT', 'PAPI'], []), ['PAPI', 'CFIT']);
  benar('sama isi: urutan tidak dihitung', samaIsiTes(['DISC', 'PAPI'], ['PAPI', 'DISC']));
  benar('sama isi: beda isi terbaca beda', !samaIsiTes(['DISC'], ['PAPI', 'DISC']));
  // Rencana atas susunan khusus: tes yang sudah dikerjakan tidak pernah dibuang.
  const sesi = [
    { kode: 'PAPI', nama: 'PAPI', status: AttemptStatus.NOT_STARTED },
    { kode: 'CFIT', nama: 'CFIT', status: AttemptStatus.NOT_STARTED },
  ];
  const r = rencanaSesuaikanTes(sesi, [{ kode: 'PAPI', nama: 'PAPI' }, { kode: 'DISC', nama: 'DISC' }]);
  sama('rencana khusus: CFIT dibuang, DISC ditambah', [r.dibuang.map((x) => x.kode), r.ditambah.map((x) => x.kode)], [['CFIT'], ['DISC']]);
  const r2 = rencanaSesuaikanTes([{ kode: 'CFIT', nama: 'CFIT', status: AttemptStatus.SUBMITTED }], [{ kode: 'PAPI', nama: 'PAPI' }]);
  sama('rencana khusus: tes yang sudah dikerjakan menahan seluruh perubahan', r2.tertahan, ['CFIT']);
  // ---- Kasus 1: aturan PER TES ----
  const perTes = rencanaSesuaikanTes(
    [
      { kode: 'DISC', nama: 'DISC', status: AttemptStatus.SUBMITTED },
      { kode: 'PAPI', nama: 'PAPI', status: AttemptStatus.NOT_STARTED },
    ],
    [{ kode: 'DISC', nama: 'DISC' }, { kode: 'CFIT', nama: 'CFIT' }],
  );
  sama('per tes: DISC selesai tetap, CFIT ditambah, PAPI (belum dimulai) dibuang', [perTes.tetap.map((x) => [x.kode, x.disentuh]), perTes.ditambah.map((x) => x.kode), perTes.dibuang.map((x) => x.kode), perTes.tertahan], [[['DISC', true]], ['CFIT'], ['PAPI'], []]);
  const tesBerjalan = rencanaSesuaikanTes(
    [{ kode: 'PAPI', nama: 'PAPI', status: AttemptStatus.IN_PROGRESS }],
    [{ kode: 'DISC', nama: 'DISC' }],
  );
  sama('per tes: tes yang SEDANG dikerjakan tidak bisa dibuang', tesBerjalan.tertahan, ['PAPI']);
  // ---- Kasus 2: semua tes sisa dibuang → status dari tes yang tersisa ----
  const S = AttemptStatus;
  sama('status: tes tersisa semua selesai → SELESAI', statusSesudahUbahTes({ sisa: [{ status: S.SUBMITTED }], gabung: false, tesTeknis: null, dataDiriDiisi: true }), SessionStatus.COMPLETED);
  sama('status: waktu habis juga dihitung selesai', statusSesudahUbahTes({ sisa: [{ status: S.AUTO_SUBMITTED }, { status: S.SUBMITTED }], gabung: false, tesTeknis: null, dataDiriDiisi: true }), SessionStatus.COMPLETED);
  sama('status: alur gabung, psikotes selesai, tes teknis BELUM dijawab → tetap berjalan', statusSesudahUbahTes({ sisa: [{ status: S.SUBMITTED }], gabung: true, tesTeknis: { dijawab: false }, dataDiriDiisi: true }), SessionStatus.IN_PROGRESS);
  sama('status: alur gabung, tes teknis sudah dijawab → SELESAI', statusSesudahUbahTes({ sisa: [{ status: S.SUBMITTED }], gabung: true, tesTeknis: { dijawab: true }, dataDiriDiisi: true }), SessionStatus.COMPLETED);
  sama('status: ada tes yang sedang dikerjakan → berjalan', statusSesudahUbahTes({ sisa: [{ status: S.IN_PROGRESS }, { status: S.NOT_STARTED }], gabung: false, tesTeknis: null, dataDiriDiisi: true }), SessionStatus.IN_PROGRESS);
  sama('status: belum ada yang dimulai, data diri sudah diisi', statusSesudahUbahTes({ sisa: [{ status: S.NOT_STARTED }], gabung: false, tesTeknis: null, dataDiriDiisi: true }), SessionStatus.PROFILE_COMPLETED);
  sama('status: belum ada yang dimulai, data diri belum diisi', statusSesudahUbahTes({ sisa: [{ status: S.NOT_STARTED }], gabung: false, tesTeknis: null, dataDiriDiisi: false }), SessionStatus.PENDING);
  // ---- Kasus 3: versi susunan (dua admin) ----
  const t0 = new Date('2026-11-12T08:00:00Z');
  benar('versi: susunan berubah → versi berubah', versiTesSesi(['PAPI', 'DISC'], null) !== versiTesSesi(['PAPI'], null));
  benar('versi: penanda khusus berubah → versi berubah', versiTesSesi(['PAPI'], null) !== versiTesSesi(['PAPI'], t0));
  sama('versi: susunan & penanda sama → versi sama (kandidat mulai mengerjakan tidak mengubahnya)', versiTesSesi(['PAPI'], t0), versiTesSesi(['PAPI'], new Date(t0)));
  // Kode yang membaca penanda: Progress rekrutmen tidak menyebut sesi khusus "tidak cocok".
  const pg = readFileSync('src/app/hrd/lamaran/page.tsx', 'utf8');
  benar('Progress rekrutmen: sesi bertanda khusus tidak dianggap "tidak cocok"', /tesTidakCocok: Boolean\(\s*!a\.testSession\?\.tesKhususPada/.test(pg));
  const aksi = readFileSync('src/lib/lamaran-aksi.ts', 'utf8');
  benar('link pertama: susunan khusus diperiksa periksaTesKhusus() & ditandai di sesi', aksi.includes('periksaTesKhusus(args.tesKhusus') && aksi.includes('tesKhususPada: new Date()'));
  const halTes = readFileSync('src/app/t/[token]/test/[attemptId]/page.tsx', 'utf8');
  benar('kandidat: tes yang sudah dikeluarkan kembali ke daftar tes, bukan 404', halTes.includes('if (!inSession) redirect(') && !halTes.includes('notFound('));
  const uk = readFileSync('src/app/hrd/_ui/UbahTesKirim.tsx', 'utf8');
  benar('jendela kirim: "Jadikan paket lowongan" lewat route PAKET yang sama, dengan darurat kalau terkunci', uk.includes("action: 'PAKET'") && uk.includes('darurat: { alasan'));
}


console.log('\n== K05: tiket jawaban (kelonggaran 60 dtk, hanya jawaban yang tiba sebelum batas) ==');
{
  const kunci = Buffer.from('kunci-uji-tiket-0123456789abcdef');
  const d = { attemptId: 'att1', testItemId: 'soal1', jawaban: { choice: 'A' } };
  const batasMs = 1_000_000;
  const o = (sekarangMs: number) => ({ sekarangMs, batasMs, kelonggaranTibaMs: 3_000 });
  const t = buatTiket(kunci, d, batasMs - 500);
  sama('tiket sah: isi sama, 30 dtk sesudah batas', periksaTiket(kunci, t, d, o(batasMs + 30_000)), { sah: true, tibaMs: batasMs - 500 });
  sama('isi jawaban diganti: ditolak', periksaTiket(kunci, t, { ...d, jawaban: { choice: 'B' } }, o(batasMs + 30_000)).sah, false);
  sama('soal lain: ditolak', periksaTiket(kunci, t, { ...d, testItemId: 'soal2' }, o(batasMs + 30_000)).sah, false);
  sama('attempt lain: ditolak', periksaTiket(kunci, t, { ...d, attemptId: 'att2' }, o(batasMs + 30_000)).sah, false);
  sama('kunci lain (tiket palsu): ditolak', periksaTiket(Buffer.from('kunci-lain-0123456789abcdef-xyz'), t, d, o(batasMs + 30_000)).sah, false);
  const jamDiubah = t.replace(/^\d+/, String(batasMs + 50_000));
  sama('jam tiba diubah di tiket: tanda tangan tidak cocok', periksaTiket(kunci, jamDiubah, d, o(batasMs + 30_000)), { sah: false, alasan: 'TANDA_TANGAN' });
  sama('lewat kelonggaran 60 dtk: ditolak', periksaTiket(kunci, t, d, o(batasMs + KELONGGARAN_TIKET_MS + 1)), { sah: false, alasan: 'KELONGGARAN_HABIS' });
  sama('tiba > batas + 3 dtk: tidak pernah sah', periksaTiket(kunci, buatTiket(kunci, d, batasMs + 3_001), d, o(batasMs + 10_000)), { sah: false, alasan: 'TIBA_LEWAT' });
  sama('bentuk rusak: ditolak', periksaTiket(kunci, 'abc', d, o(batasMs)), { sah: false, alasan: 'BENTUK' });
  sama('kelonggaran tiket = 60 detik (keputusan pemilik)', KELONGGARAN_TIKET_MS, 60_000);
  const rute = readFileSync('src/app/api/candidate/[token]/attempt/[attemptId]/answer/route.ts', 'utf8');
  benar('route: Kraepelin tidak bertiket', !/TIPE_BERTIKET = new Set<TestType>\(\[[^\]]*KRAEPELIN/.test(rute));
  benar('route: transaksi jawaban berbatas 10 dtk', rute.includes('{ maxWait: 5_000, timeout: 10_000 }'));
  benar('route: galat penyimpanan = 503, bukan 500 mentah', rute.includes("code: 'SIMPAN_GAGAL'") && rute.includes('{ status: 503 }'));
  benar('route: tanpa tiket tetap ditutup sesudah batas + 3 dtk', rute.includes('if (!tiketSah && tibaMs - attempt.deadlineAt.getTime() > GRACE_MS)'));
}


console.log('\n== K05: antrean jawaban di perangkat & laporan tidak terkirim ==');
{
  const D = 'src/app/t/[token]/test/[attemptId]';
  const kj = readFileSync(`${D}/kirim-jawaban.tsx`, 'utf8');
  benar('klien menunggu antrean sama dengan kelonggaran tiket (60 dtk)', kj.includes('TUNGGU_ANTREAN_MS = 60_000') && KELONGGARAN_TIKET_MS === 60_000);
  benar('klien tidak mengimpor tiket-jawaban (node:crypto tidak boleh ke bundel peramban)', !/from ['"][^'"]*tiket-jawaban/.test(kj));
  for (const r of ['PapiRunner', 'DiscRunner', 'BelbinRunner', 'CfitRunner']) {
    const isi = readFileSync(`${D}/${r}.tsx`, 'utf8');
    benar(`${r}: jawaban lewat kirimJawaban, bukan fetch langsung ke /answer`, isi.includes('kirimJawaban({') && !isi.includes('/answer`'));
    benar(`${r}: TIME_UP/CLOSED tidak menghentikan antrean (jawaban bertiket tetap dikirim)`, !/code === 'CLOSED'\) \{[\s\S]{0,200}return 'berhenti'/.test(isi));
  }
  const u = ['src/app/u/[token]/page.tsx'].map((p) => readFileSync(p, 'utf8')).join('\n');
  benar('/u tidak membaca laporan jawaban tidak terkirim', !u.includes('JAWABAN_TIDAK_TERKIRIM'));
  const lap = readFileSync('src/app/api/candidate/[token]/attempt/[attemptId]/tidak-terkirim/route.ts', 'utf8');
  benar('laporan tidak terkirim tidak menulis jawaban maupun skor', !lap.includes('prisma.rawResponse') && !lap.includes('prisma.testResult') && !/from ['"][^'"]*tiket-jawaban/.test(lap));
}

{
  // T048 (18 November 2026): catatan koneksi terputus Kraepelin — HRD saja, skor tetap.
  console.log('\nT048 — koneksi terputus Kraepelin');
  sama('di bawah 15 detik tidak dicatat', layakDicatat(14), false);
  sama('15 detik dicatat', layakDicatat(15), true);
  sama('ringkasan: jumlah kejadian & total detik (yang < 15 dibuang)', ringkasTerputus([20, 25, 5]), { kali: 2, detik: 45 });
  sama('tanpa catatan → null', ringkasTerputus([]), null);
  sama('kalimat', kalimatTerputus({ kali: 2, detik: 45 }), 'Koneksi kandidat terputus 2 kali, total 45 detik. Skor tidak diubah.');
  const rt = readFileSync('src/app/api/candidate/[token]/attempt/[attemptId]/terputus/route.ts', 'utf8');
  benar('route terputus tidak menyentuh jawaban maupun skor', !rt.includes('rawResponse') && !rt.includes('testResult'));
  const up = readFileSync('src/app/u/[token]/page.tsx', 'utf8');
  benar('tidak pernah ke /u', !up.includes('KONEKSI_TERPUTUS') && !up.includes('koneksi-terputus'));
  const rn = readFileSync('src/app/t/[token]/test/[attemptId]/KraepelinGridRunner.tsx', 'utf8');
  benar('runner melapor saat pulih, bukan di tiap kegagalan', rn.includes('padaPulih: () => {') && rn.includes('/terputus`'));
}

// Keterangan ⓘ "Keputusan setelah tes" di halaman sesi (30 November 2026, keputusan pemilik).
console.log('\nKeterangan ⓘ "Keputusan setelah tes" di halaman sesi:');
{
  const KUNCI = 'Kandidat ini sudah di tahap Interview.';
  sama('belum diputuskan, tanpa hasil → kalimat "belum ada tes" tampil', keteranganKeputusan({ adaHasil: false, adaKeputusan: false, terkunci: null }), [KALIMAT_BELUM_ADA_TES]);
  sama('SUDAH diputuskan, tanpa hasil (sesi tanpa tes) → kalimat itu disembunyikan', keteranganKeputusan({ adaHasil: false, adaKeputusan: true, terkunci: null }), []);
  sama('sudah diputuskan + terkunci → hanya kalimat terkunci yang tetap', keteranganKeputusan({ adaHasil: false, adaKeputusan: true, terkunci: KUNCI }), [KUNCI]);
  sama('belum diputuskan + terkunci → keduanya, urutan tetap', keteranganKeputusan({ adaHasil: false, adaKeputusan: false, terkunci: KUNCI }), [KALIMAT_BELUM_ADA_TES, KUNCI]);
  sama('ada hasil → tidak pernah kalimat "belum ada tes"', keteranganKeputusan({ adaHasil: true, adaKeputusan: true, terkunci: null }), []);
  sama('bunyi kalimat tidak berubah', KALIMAT_BELUM_ADA_TES, 'Belum ada tes yang selesai, jadi keputusan belum bisa dicatat.');
  const dp = readFileSync('src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx', 'utf8');
  benar('DecisionPanel memakai keteranganKeputusan(), bukan kalimat ketikan sendiri', dp.includes('keteranganKeputusan(') && !dp.includes("'Belum ada tes yang selesai"));
  // Uji Preview 33 (4 Desember 2026): sesudah "Cabut" bagian ini kosong sampai dimuat ulang.
  benar('tanpa keputusan pemilih selalu tampil (sesudah Cabut tanpa muat ulang)', dp.includes('const ubah = ubahDiminta || decision === null;'));
  benar('Cabut mengosongkan pilihan & alasan', /if \(nilai === null\) \{[\s\S]{0,200}setPilih\(null\)/.test(dp));
}

// Uji Preview 9 (4 Desember 2026): "Buka kandidat" Jadwal interview → baris disorot.
console.log('\n"Buka kandidat" dari Jadwal interview:');
{
  const ag = readFileSync('src/app/hrd/jadwal-interview/AgendaTabel.tsx', 'utf8');
  benar('tautannya lompatan ?ke= (server mencari tab & halaman, saringan & cari dilepas)', ag.includes('`/hrd/lamaran?ke=${encodeURIComponent(lamaranId)}'));
  const ul = readFileSync('src/app/hrd/lamaran/useLamaranList.tsx', 'utf8');
  benar('baris yang dituju dicari ulang sampai ±2 detik sebelum menyerah', ul.includes('cari(20);') && ul.includes("scrollIntoView({ block: 'center' })"));
}

// Halaman kandidat yang dibuka KEMBALI memakai keadaan server (uji Preview 19, 4 Desember 2026).
console.log('\nHalaman kandidat kembali lewat Back / cache router:');
{
  lupakanMuatan();
  benar('muatan pertama kali terlihat → segar', muatanBasi('m1', 1_000, true) === false);
  benar('muatan sama dalam jeda (StrictMode memanggil dua kali) → tetap segar', muatanBasi('m1', 1_000 + JEDA_MUATAN_MS, true) === false);
  benar('muatan sama sesudah jeda (Back/Forward, cache router) → BASI', muatanBasi('m1', 1_000 + JEDA_MUATAN_MS + 1, true) === true);
  benar('muatan baru dari server → segar', muatanBasi('m2', 99_000, true) === false);
  benar('di server tidak pernah basi dan tidak mencatat', muatanBasi('m3', 1, false) === false && muatanBasi('m3', 99_000, true) === false);
  // Muatan dari router.refresh() (komponen sama, prop berubah) — dicatat lewat efek, lalu basi saat dipulihkan.
  catatMuatan('m4', 5_000, true);
  catatMuatan('m4', 9_000, true);
  benar('muatan hasil refresh dicatat (jam pertama tidak ditimpa) → dipulihkan Forward = BASI', muatanBasi('m4', 7_000, true) === true);
  for (const [berkas, nama] of [
    ['src/app/t/[token]/test/[attemptId]/page.tsx', 'tes (DISC, PAPI, Belbin, Kraepelin, CFIT)'],
    ['src/app/t/[token]/tes-teknis/page.tsx', 'tes teknis'],
    ['src/app/t/[token]/page.tsx', 'pembuka /t'],
    ['src/app/t/[token]/profile/page.tsx', 'formulir data diri'],
  ] as const) {
    const isi = readFileSync(berkas, 'utf8');
    benar(`halaman ${nama} dibungkus SegarkanSaatKembali dengan id muatan baru tiap render`, isi.includes('<SegarkanSaatKembali muatan={crypto.randomUUID()}>'));
  }
  const sk = readFileSync('src/app/t/SegarkanSaatKembali.tsx', 'utf8');
  benar('muatan basi tidak menggambar isi lama, lalu router.refresh()', sk.includes('if (basi) router.refresh();') && sk.includes('if (basi) {'));
  benar('bfcache (pageshow persisted) ikut dianggap basi', sk.includes('e.persisted'));
  benar('isi diberi key = muatan (runner dipasang ulang)', sk.includes('<Fragment key={muatan}>'));
  benar('setiap muatan yang tampil dicatat (efek), bukan hanya saat pertama dipasang', sk.includes('catatMuatan(muatan, Date.now());'));
  const gb = readFileSync('src/app/t/[token]/test/[attemptId]/GambarSoalCfit.tsx', 'utf8');
  benar('kalimat gambar gagal sesuai pemilik', gb.includes("'Gambar soal tidak termuat — muat ulang halaman.'"));
  const cf = readFileSync('src/app/t/[token]/test/[attemptId]/CfitRunner.tsx', 'utf8');
  benar('gambar gagal: pilihan tetap digambar + keterangan', cf.includes('item.opsi.map(') && cf.includes('Pilihan bisa ditekan setelah gambar soal tampil.'));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
  if (gagal > 0) process.exitCode = 1;
});
