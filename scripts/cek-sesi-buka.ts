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

import { AttemptStatus, SessionStatus } from '@prisma/client';
import {
  MAKS_HARI_BUKA,
  MIN_ALASAN_BUKA,
  akhirHariWib,
  periksaAlasanBuka,
  periksaBukaKembali,
  periksaTanggalBuka,
  rencanaSesuaikanTes,
  type PengerjaanUntukBuka,
} from '../src/lib/sesi-buka';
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

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
