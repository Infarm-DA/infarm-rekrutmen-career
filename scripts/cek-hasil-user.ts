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

import { readFileSync } from './_baca-sumber';
import {
  bagianBawaanUser,
  bagianIzin,
  bagianSudahSampai,
  rencanaKirimMassal,
  satuLowonganSaja,
  PERINGATAN_IPSATIF,
  bagianBaru,
  bagianTersedia,
  bedakanNamaKembar,
  bolehKirimHasil,
  HARI_BAWAAN,
  keadaanTautan,
  LABEL_BAGIAN,
  MAX_HARI,
  MIN_HARI,
  periksaHari,
  tautanMasihHidup,
  sempitkanIzin,
  BAGIAN_TERIMA,
  BAGIAN_INTERVIEW,
  HARI_SESUDAH_KEPUTUSAN,
  gabungBagian,
  bagianKirimHasil,
  punyaInterview,
  tautanIkutProsesHidup,
  terimaHasilTes,
  satukanTerima,
  satukanBagianTes,
  kelompokBagian,
  sebutanIzin,
  ujianTampilDiTautan,
  type BagianHasil,
} from '../src/lib/hasil-user';
import {
  bolehLihatPenilaiLain,
  penilaianBerubah,
  penilaianTerkunci,
  penilaianDibuka,
  ringkasRekomendasi,
  sebabPenilaianTerkunci,
  periksaPenilaian,
  PILIHAN_REKOMENDASI,
  LABEL_REKOMENDASI,
  NADA_REKOMENDASI,
  sejakRekomendasi,
  tandaTidakHadir,
} from '../src/lib/penilaian-interview';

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
  sama('prescreening', LABEL_BAGIAN.PRESCREENING, 'Keputusan prescreening');
}


/* ────────────────────────────────────────────────────────────────────────────
 * Kirim untuk BEBERAPA KANDIDAT sekaligus (16 September 2026)
 * ──────────────────────────────────────────────────────────────────────────── */

const T = (iso: string) => new Date(iso);

console.log('\n== bagianSudahSampai: dihitung dari WAKTU, bukan dari "pernah dikirim" ==');
{
  sama(
    'belum pernah dikirim -> kosong',
    bagianSudahSampai({
      lastSentAt: null,
      hasilDihitungPada: [T('2026-09-01')],
      ujianDijawabPada: [],
    }),
    [],
  );

  sama(
    'psikotes selesai SEBELUM surat -> sudah sampai',
    bagianSudahSampai({
      lastSentAt: T('2026-09-10'),
      hasilDihitungPada: [T('2026-09-08')],
      ujianDijawabPada: [],
    }),
    ['PSIKOTES'],
  );

  /**
   * Inti aturan "dilewati": ujian yang masuk SESUDAH surat terakhir belum
   * sampai ke siapa pun. Kalau ini salah, kandidat yang ujian tulisnya baru
   * dijawab tidak akan pernah dikirimkan hasilnya — tanpa satu error pun.
   */
  sama(
    'ujian dijawab SESUDAH surat -> belum sampai',
    bagianSudahSampai({
      lastSentAt: T('2026-09-10'),
      hasilDihitungPada: [T('2026-09-08')],
      ujianDijawabPada: [T('2026-09-12')],
    }),
    ['PSIKOTES'],
  );

  sama(
    'keduanya sebelum surat -> dua-duanya sudah sampai',
    bagianSudahSampai({
      lastSentAt: T('2026-09-15'),
      hasilDihitungPada: [T('2026-09-08')],
      ujianDijawabPada: [T('2026-09-12')],
    }),
    ['PSIKOTES', 'UJIAN'],
  );

  /** Batasnya inklusif: yang selesai tepat saat suratnya berangkat ikut. */
  sama(
    'selesai TEPAT saat surat berangkat -> ikut',
    bagianSudahSampai({
      lastSentAt: T('2026-09-10T10:00:00Z'),
      hasilDihitungPada: [T('2026-09-10T10:00:00Z')],
      ujianDijawabPada: [],
    }),
    ['PSIKOTES'],
  );

  sama(
    'hasil yang belum dihitung (null) diabaikan',
    bagianSudahSampai({
      lastSentAt: T('2026-09-10'),
      hasilDihitungPada: [null, null],
      ujianDijawabPada: [],
    }),
    [],
  );
}

console.log('\n== satuLowonganSaja: dikunci satu lowongan ==');
{
  sama('kosong ditolak', satuLowonganSaja([]), {
    ok: false,
    alasan: 'Belum ada kandidat yang dicentang.',
  });

  sama(
    'satu lowongan -> boleh',
    satuLowonganSaja([
      { nama: 'Ani', positionId: 'p1' },
      { nama: 'Budi', positionId: 'p1' },
    ]),
    { ok: true, positionId: 'p1' },
  );

  {
    const hasil = satuLowonganSaja([
      { nama: 'Ani', positionId: 'p1' },
      { nama: 'Budi', positionId: 'p2' },
    ]);
    benar('dua lowongan ditolak', hasil.ok === false);
    benar(
      'alasannya menyebut jumlah lowongannya',
      !hasil.ok && hasil.alasan.includes('2 lowongan'),
    );
    benar(
      'alasannya menunjuk saringan Posisi',
      !hasil.ok && hasil.alasan.toLowerCase().includes('posisi'),
    );
  }

  {
    /**
     * Yang belum dipetakan disebut NAMANYA, bukan dihitung — yang membacanya
     * perlu tahu siapa yang harus dibereskan, bukan berapa banyak.
     */
    const hasil = satuLowonganSaja([
      { nama: 'Ani', positionId: 'p1' },
      { nama: 'Citra', positionId: null },
    ]);
    benar('yang belum dipetakan ditolak', hasil.ok === false);
    benar('namanya disebut', !hasil.ok && hasil.alasan.includes('Citra'));
    benar(
      'nama yang sudah dipetakan TIDAK ikut disebut',
      !hasil.ok && !hasil.alasan.includes('Ani'),
    );
  }
}

console.log('\n== rencanaKirimMassal: siapa dikirimi, siapa dilewati ==');
{
  const lengkap: BagianHasil[] = ['PSIKOTES'];

  /** Belum ada hasil sama sekali -> dilewati beserta alasannya. */
  {
    const r = rencanaKirimMassal(
      [{ sessionId: 's1', nama: 'Ani', positionId: 'p1', bagian: [], sudahDikirim: {} }],
      ['u1'],
    );
    sama('tanpa hasil: tidak ada yang dikirim', r.kirim, []);
    sama('tanpa hasil: jumlah surat 0', r.jumlahSurat, 0);
    benar('tanpa hasil: namanya disebut', r.dilewati[0]?.nama === 'Ani');
    benar(
      'tanpa hasil: alasannya menyebut belum selesai dihitung',
      (r.dilewati[0]?.alasan ?? '').includes('belum selesai dihitung'),
    );
  }

  /** Belum pernah dikirimi siapa pun -> dikirim ke semua user pilihan. */
  {
    const r = rencanaKirimMassal(
      [{ sessionId: 's1', nama: 'Ani', positionId: 'p1', bagian: lengkap, sudahDikirim: {} }],
      ['u1', 'u2'],
    );
    sama('baru: dikirim ke dua user', r.kirim, [
      { sessionId: 's1', nama: 'Ani', userIds: ['u1', 'u2'], bagian: { u1: ['PSIKOTES'], u2: ['PSIKOTES'] } },
    ]);
    sama('baru: dua surat', r.jumlahSurat, 2);
    sama('baru: tidak ada yang dilewati', r.dilewati, []);
  }

  /**
   * DIHITUNG PER PASANGAN. Satu kandidat bisa dikirimi ke user yang belum
   * menerima apa-apa, sambil melewati user yang sudah menerima semuanya.
   */
  {
    const r = rencanaKirimMassal(
      [
        {
          sessionId: 's1',
          nama: 'Ani',
          positionId: 'p1',
          bagian: lengkap,
          sudahDikirim: { u1: ['PSIKOTES'] },
        },
      ],
      ['u1', 'u2'],
    );
    sama('sebagian: hanya user yang belum', r.kirim, [
      { sessionId: 's1', nama: 'Ani', userIds: ['u2'], bagian: { u2: ['PSIKOTES'] } },
    ]);
    sama('sebagian: satu surat', r.jumlahSurat, 1);
  }

  /** Seluruh user pilihan sudah menerima semuanya -> dilewati. */
  {
    const r = rencanaKirimMassal(
      [
        {
          sessionId: 's1',
          nama: 'Ani',
          positionId: 'p1',
          bagian: lengkap,
          sudahDikirim: { u1: ['PSIKOTES'] },
        },
      ],
      ['u1'],
    );
    sama('sudah semua: tidak ada yang dikirim', r.kirim, []);
    benar(
      'sudah semua: alasannya menyebut tidak ada hasil baru',
      (r.dilewati[0]?.alasan ?? '').includes('tidak ada hasil baru'),
    );
  }

  /**
   * YANG PALING PENTING DI BAGIAN INI.
   *
   * Dasarnya BUKAN "pernah dikirim" melainkan "ada yang baru". Kandidat yang
   * dulu dikirimi psikotesnya, lalu ujian tulisnya masuk kemudian, TETAP ikut
   * terkirim. Kalau ini dibalik jadi "pernah dikirim = lewati", orang itu tidak
   * akan pernah menerima hasil ujiannya dan tidak ada error yang muncul.
   */
  {
    const r = rencanaKirimMassal(
      [
        {
          sessionId: 's1',
          nama: 'Ani',
          positionId: 'p1',
          bagian: ['PSIKOTES', 'UJIAN'],
          sudahDikirim: { u1: ['PSIKOTES'] },
        },
      ],
      ['u1'],
    );
    sama('ujian menyusul: tetap dikirim', r.kirim, [
      { sessionId: 's1', nama: 'Ani', userIds: ['u1'], bagian: { u1: ['PSIKOTES', 'UJIAN'] } },
    ]);
    sama('ujian menyusul: tidak dilewati', r.dilewati, []);
  }

  /** Beberapa kandidat sekaligus: yang lolos dan yang dilewati berdampingan. */
  {
    const r = rencanaKirimMassal(
      [
        { sessionId: 's1', nama: 'Ani', positionId: 'p1', bagian: lengkap, sudahDikirim: {} },
        { sessionId: 's2', nama: 'Budi', positionId: 'p1', bagian: [], sudahDikirim: {} },
        {
          sessionId: 's3',
          nama: 'Citra',
          positionId: 'p1',
          bagian: lengkap,
          sudahDikirim: { u1: ['PSIKOTES'] },
        },
      ],
      ['u1'],
    );
    sama(
      'campuran: yang dikirim cuma Ani',
      r.kirim.map((k) => k.nama),
      ['Ani'],
    );
    sama(
      'campuran: dua dilewati',
      r.dilewati.map((d) => d.nama),
      ['Budi', 'Citra'],
    );
    sama('campuran: satu surat', r.jumlahSurat, 1);
  }

  /** Tanpa satu user pun dipilih, tidak ada yang berangkat. */
  {
    const r = rencanaKirimMassal(
      [{ sessionId: 's1', nama: 'Ani', positionId: 'p1', bagian: lengkap, sudahDikirim: {} }],
      [],
    );
    sama('tanpa user: tidak ada surat', r.jumlahSurat, 0);
    sama('tanpa user: tidak ada yang dikirim', r.kirim, []);
  }
}

// ============================================================
// IZIN PER BAGIAN & PRESCREENING (Tahap H2, 23 Oktober 2026)
// ============================================================
console.log('\n== Izin per bagian: tautan lama TIDAK berubah isinya ==');
{
  // Tautan yang terbit sebelum kolom `bagian` ada menyimpan daftar kosong. Kalau
  // kosong dibaca "tidak ada", seluruh tautan lama jadi halaman kosong.
  sama('kosong = psikotes + ujian (tautan lama)', bagianIzin([]), ['PSIKOTES', 'UJIAN']);
  sama('urutan tampil dijaga', bagianIzin(['UJIAN', 'PRESCREENING']), ['PRESCREENING', 'UJIAN']);
  sama('nilai asing dibuang, bukan ditebak', bagianIzin(['PSIKOTES', 'CATATAN']), ['PSIKOTES']);
  sama('prescreening tidak pernah ikut tautan lama', bagianIzin([]).includes('PRESCREENING'), false);

  const semua = { terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true };
  sama('bawaan user: hanya yang tersedia', bagianBawaanUser(semua, ['PSIKOTES']), ['PSIKOTES']);
  sama(
    // Izin gabungan (Tahap 9): izin tes yang separuh dibaca TIDAK menerima.
    'bawaan user: yang tidak diterima tidak tercentang (izin tes separuh = tidak)',
    bagianBawaanUser(
      { terimaPrescreening: false, terimaPsikotes: false, terimaUjian: true },
      ['PRESCREENING', 'PSIKOTES', 'UJIAN'],
    ),
    [],
  );
  sama(
    'prescreening tersedia, tampil paling depan',
    bagianTersedia({ prescreeningDiputuskan: true, hasilTes: [{ kode: 'X', nama: 'X' }], ujianDijawab: true }),
    ['PRESCREENING', 'PSIKOTES', 'UJIAN'],
  );
  benar(
    'prescreening saja sudah boleh dikirim',
    bolehKirimHasil({ prescreeningDiputuskan: true, hasilTes: [], ujianDijawab: false }).boleh,
  );
}

console.log('\n== bagianSudahSampai mengikuti IZIN tautannya ==');
{
  const kirim = new Date('2026-10-10T10:00:00Z');
  const lebihDulu = new Date('2026-10-09T10:00:00Z');
  // User yang dulu hanya diizinkan membaca ujian: psikotesnya BELUM pernah
  // sampai, walau hasilnya sudah ada sebelum surat terakhir.
  sama(
    'di luar izin tidak pernah "sampai"',
    bagianSudahSampai({
      lastSentAt: kirim,
      hasilDihitungPada: [lebihDulu],
      ujianDijawabPada: [lebihDulu],
      izin: ['UJIAN'],
    }),
    ['UJIAN'],
  );
  sama(
    'prescreening dihitung dari waktu keputusannya',
    bagianSudahSampai({
      lastSentAt: kirim,
      prescreeningDiputuskanPada: [lebihDulu],
      hasilDihitungPada: [],
      ujianDijawabPada: [],
      izin: ['PRESCREENING'],
    }),
    ['PRESCREENING'],
  );
}

console.log('\n== rencanaKirimMassal mengikuti "Terima hasil" ==');
{
  const hanyaUjian = { terimaPrescreening: false, terimaPsikotes: false, terimaUjian: true };
  const semua = { terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true };
  const r = rencanaKirimMassal(
    [{ sessionId: 's1', nama: 'Ani', positionId: 'p1', bagian: ['PSIKOTES'], sudahDikirim: {} }],
    ['u1', 'u2'],
    { u1: hanyaUjian, u2: semua },
  );
  // u1 hanya menerima tes teknis, dan kandidat ini baru punya psikotes.
  sama('user yang tidak menerima bagiannya dilewati', r.kirim, [
    { sessionId: 's1', nama: 'Ani', userIds: ['u2'], bagian: { u2: ['PSIKOTES'] } },
  ]);

  const r2 = rencanaKirimMassal(
    [{ sessionId: 's1', nama: 'Ani', positionId: 'p1', bagian: ['PSIKOTES'], sudahDikirim: {} }],
    ['u1'],
    { u1: hanyaUjian },
  );
  sama('tak satu pun user menerima: dilewati', r2.kirim, []);
  benar('alasannya menunjuk pengaturan Terima hasil', (r2.dilewati[0]?.alasan ?? '').includes('Terima hasil'));

  const r3 = rencanaKirimMassal(
    [{ sessionId: 's1', nama: 'Ani', positionId: 'p1', bagian: ['PSIKOTES', 'UJIAN'], sudahDikirim: {} }],
    ['u1'],
    { u1: { terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true } },
  );
  // Prescreening tidak tersedia → yang dikirim hanya hasil tes (psikotes + tes teknis).
  sama('bagian yang dikirim = irisan tersedia × diterima', r3.kirim[0]?.bagian, { u1: ['PSIKOTES', 'UJIAN'] });
}

console.log('\n== Tautan BEKU (21 Oktober 2026): psikotes sampai = tidak ada yang belum beku ==');
{
  const kirim = new Date('2026-10-10T10:00:00Z');
  const sesudah = new Date('2026-10-12T10:00:00Z');
  const dulu = new Date('2026-10-09T10:00:00Z');
  sama(
    'hitung ulang memajukan calculatedAt, tapi salinannya sudah beku -> TETAP sampai',
    bagianSudahSampai({
      lastSentAt: kirim,
      hasilDihitungPada: [sesudah],
      ujianDijawabPada: [],
      izin: ['PSIKOTES'],
      psikotesBeku: { beku: 2, belumBeku: 0 },
    }),
    ['PSIKOTES'],
  );
  sama(
    'CFIT selesai sesudah surat terakhir (belum beku) -> psikotes BARU lagi',
    bagianSudahSampai({
      lastSentAt: kirim,
      hasilDihitungPada: [dulu, sesudah],
      ujianDijawabPada: [],
      izin: ['PSIKOTES'],
      psikotesBeku: { beku: 1, belumBeku: 1 },
    }),
    [],
  );
  sama(
    'belum satu pun beku -> belum sampai',
    bagianSudahSampai({
      lastSentAt: kirim,
      hasilDihitungPada: [dulu],
      ujianDijawabPada: [],
      psikotesBeku: { beku: 0, belumBeku: 1 },
    }).includes('PSIKOTES'),
    false,
  );
  sama(
    'tautan lama tanpa pembekuan tetap memakai aturan WAKTU',
    bagianSudahSampai({ lastSentAt: kirim, hasilDihitungPada: [dulu, sesudah], ujianDijawabPada: [] }),
    ['PSIKOTES'],
  );
}

console.log('\n== Cabut izin bagian MENYEMPITKAN tautan yang sudah terbit (K1, 22 Oktober 2026) ==');
{
  sama('tautan lama (kosong = psikotes + ujian) — cabut psikotes -> tinggal ujian', sempitkanIzin([], ['PSIKOTES']), {
    bagian: ['UJIAN'],
    cabut: false,
    berubah: true,
  });
  sama(
    'tautan lama — cabut psikotes & ujian -> DICABUT, bukan disimpan kosong (kosong = psikotes + ujian lagi)',
    sempitkanIzin([], ['PSIKOTES', 'UJIAN']),
    { bagian: [], cabut: true, berubah: true },
  );
  sama('bagian terakhir dicabut -> tautan dicabut', sempitkanIzin(['PRESCREENING'], ['PRESCREENING']), {
    bagian: [],
    cabut: true,
    berubah: true,
  });
  sama('bagian yang memang tidak ada -> tidak berubah', sempitkanIzin(['UJIAN'], ['PSIKOTES']), {
    bagian: ['UJIAN'],
    cabut: false,
    berubah: false,
  });
  sama('urutan tampil tetap', sempitkanIzin(['UJIAN', 'PSIKOTES', 'PRESCREENING'], ['PSIKOTES']).bagian, [
    'PRESCREENING',
    'UJIAN',
  ]);
  sama(
    'hasilnya dibaca bagianIzin apa adanya (tidak kembali ke bentuk lama)',
    bagianIzin(sempitkanIzin([], ['UJIAN']).bagian),
    ['PSIKOTES'],
  );
  sama('centang -> bagian', BAGIAN_TERIMA, {
    terimaPrescreening: 'PRESCREENING',
    terimaPsikotes: 'PSIKOTES',
    terimaUjian: 'UJIAN',
  });
}

// ---------------------------------------------------------------------------
// Lembar Kandidat & penilaian interview (Oktober 2026)
// ---------------------------------------------------------------------------
console.log('\nLembar Kandidat');
{
  sama('penanda penilai TIDAK terbaca sebagai bagian hasil', bagianIzin(['PSIKOTES', BAGIAN_INTERVIEW]), ['PSIKOTES']);
  sama('penilai tanpa izin hasil = tanpa bagian (BUKAN tautan lama)', bagianIzin([BAGIAN_INTERVIEW]), []);
  sama('tautan lama (kosong) tetap psikotes + ujian', bagianIzin([]), ['PSIKOTES', 'UJIAN']);
  benar('punyaInterview mengenali penanda', punyaInterview(['UJIAN', BAGIAN_INTERVIEW]));
  benar('punyaInterview: tautan biasa bukan penilai', !punyaInterview(['PSIKOTES']));
  sama(
    'kirim hasil sesudah interview TIDAK menghapus penanda penilai',
    gabungBagian(['PSIKOTES'], ['UJIAN', BAGIAN_INTERVIEW]),
    ['PSIKOTES', BAGIAN_INTERVIEW],
  );
  sama('kirim hasil ke tautan biasa tetap tanpa penanda', gabungBagian(['PSIKOTES'], ['PSIKOTES']), ['PSIKOTES']);
  sama('tautan baru tanpa penanda', gabungBagian(['UJIAN'], null), ['UJIAN']);

  console.log('\nB5 — penilai dicabut lalu dikirimi hasil lagi (audit 4 November 2026)');
  const penilaiLama = { bagian: ['PSIKOTES', BAGIAN_INTERVIEW], dicabut: true };
  sama(
    'dicabut + masih tamu interview → tetap penilai',
    bagianKirimHasil(['PSIKOTES'], penilaiLama, true),
    { bagian: ['PSIKOTES', BAGIAN_INTERVIEW], tetapPenilai: true },
  );
  sama(
    'dicabut + tidak diundang lagi → penerima hasil biasa',
    bagianKirimHasil(['PSIKOTES'], penilaiLama, false),
    { bagian: ['PSIKOTES'], tetapPenilai: false },
  );
  sama(
    'dicabut, tautan biasa (bukan penilai) → tetap biasa walau tamu',
    bagianKirimHasil(['PSIKOTES'], { bagian: ['PSIKOTES'], dicabut: true }, true),
    { bagian: ['PSIKOTES'], tetapPenilai: false },
  );
  sama(
    'tidak dicabut → aturan lama (penanda dipertahankan)',
    bagianKirimHasil(['UJIAN'], { bagian: ['PSIKOTES', BAGIAN_INTERVIEW], dicabut: false }, false),
    { bagian: ['UJIAN', BAGIAN_INTERVIEW], tetapPenilai: false },
  );
  sama('tautan baru', bagianKirimHasil(['UJIAN'], null, true), { bagian: ['UJIAN'], tetapPenilai: false });

  console.log('\nB6 — cabut centang "Terima hasil" tidak menyentuh peran penilai (audit 4 November 2026)');
  sama(
    'penilai: cabut psikotes → penanda tetap',
    sempitkanIzin(['PSIKOTES', 'PRESCREENING', BAGIAN_INTERVIEW], ['PSIKOTES']),
    { bagian: ['PRESCREENING', BAGIAN_INTERVIEW], cabut: false, berubah: true },
  );
  sama(
    'penilai: bagian hasil habis → TIDAK dicabut, tinggal penanda',
    sempitkanIzin(['PSIKOTES', 'UJIAN', BAGIAN_INTERVIEW], ['PSIKOTES', 'UJIAN']),
    { bagian: [BAGIAN_INTERVIEW], cabut: false, berubah: true },
  );
  sama(
    'penilai tanpa hasil sama sekali → tidak berubah',
    sempitkanIzin([BAGIAN_INTERVIEW], ['PSIKOTES', 'UJIAN']),
    { bagian: [BAGIAN_INTERVIEW], cabut: false, berubah: false },
  );
  sama(
    'tautan biasa: aturan lama (habis → dicabut)',
    sempitkanIzin(['PSIKOTES'], ['PSIKOTES']),
    { bagian: [], cabut: true, berubah: true },
  );
  {
    const lk = readFileSync('src/lib/lembar-kandidat.ts', 'utf8');
    const or = "OR: [{ bagian: { has: BAGIAN_INTERVIEW } }, { penilaian: { isNot: null } }]";
    sama('penilaian yang sudah masuk tetap tampil walau penandanya hilang (daftar & hitungan N dari M)', lk.split(or).length - 1, 2);
    const hl = readFileSync('src/lib/hasil-link.ts', 'utf8');
    benar('Kirim hasil memakai bagianKirimHasil()', hl.includes('bagianKirimHasil(') && !hl.includes('gabungBagian(bagian, lama?.revokedAt'));
  }

  const s = new Date('2026-11-10T03:00:00Z');
  const lalu = (jam: number) => new Date(s.getTime() - jam * 3600_000);
  benar('ikut proses: masih berjalan = hidup', tautanIkutProsesHidup({ berjalan: true, keluarPada: null, sekarang: s }));
  benar(
    'ikut proses: keluar 2 hari lalu = masih hidup',
    tautanIkutProsesHidup({ berjalan: false, keluarPada: lalu(48), sekarang: s }),
  );
  benar(
    `ikut proses: keluar tepat ${HARI_SESUDAH_KEPUTUSAN} hari lalu = mati`,
    !tautanIkutProsesHidup({ berjalan: false, keluarPada: lalu(HARI_SESUDAH_KEPUTUSAN * 24), sekarang: s }),
  );
  benar(
    'ikut proses: jam keluar tak tercatat = dianggap baru keluar (arah aman)',
    tautanIkutProsesHidup({ berjalan: false, keluarPada: null, sekarang: s }),
  );
  sama('keputusan T7: tiga hari', HARI_SESUDAH_KEPUTUSAN, 3);

  sama(
    'empat pilihan = isian HRD (T1)',
    PILIHAN_REKOMENDASI.map((p) => p.key),
    ['PASSED', 'NEXT_ROUND', 'FAILED', 'NO_SHOW'],
  );
  // 9j butir 8 (4 November 2026): nama berganti, KODE tersimpan tetap — database
  // menjaga kolomnya dengan CHECK atas empat kode lama, jadi penilaian lama
  // terbaca dengan pilihan baru tanpa diubah, dan route menerima kode lama
  // (jawaban benturan 15) tanpa terjemahan.
  sama(
    '9j: label pilihan baru (mockup papan 5)',
    PILIHAN_REKOMENDASI.map((p) => p.label),
    ['Lanjut', 'Ragu-ragu', 'Tidak lanjut', 'Kandidat tidak hadir'],
  );
  sama(
    '9j: pemetaan kode lama → label baru (Perlu interview lanjutan → Ragu-ragu, jawaban 8)',
    LABEL_REKOMENDASI,
    { PASSED: 'Lanjut', NEXT_ROUND: 'Ragu-ragu', FAILED: 'Tidak lanjut', NO_SHOW: 'Kandidat tidak hadir' },
  );
  sama('9j: nada lencana mengikuti mockup papan 6', NADA_REKOMENDASI, { PASSED: 'hijau', NEXT_ROUND: 'amber', FAILED: 'merah', NO_SHOW: 'netral' });
  {
    const mig = readFileSync('prisma/migrations/20261108090000_lembar_kandidat/migration.sql', 'utf8');
    benar(
      '9j: CHECK database masih hanya kode lama — kode baru TIDAK boleh disimpan',
      mig.includes(`CHECK ("rekomendasi" IN ('PASSED', 'NEXT_ROUND', 'FAILED', 'NO_SHOW'))`),
    );
  }
  sama('Tidak lanjut tanpa catatan: pesannya memakai nama baru', periksaPenilaian({ rekomendasi: 'FAILED', catatan: '' }), [
    'Catatan wajib diisi untuk "Tidak lanjut".',
  ]);

  console.log('\nTanda tidak hadir (9j butir 6, jawaban benturan 5)');
  const t = (s: string) => new Date(`2026-11-0${s}`);
  const tanpaTanda = { tidakHadirPada: null, tidakHadirOlehId: null, tidakHadirDihapusPada: null };
  sama('tanpa siapa pun → tidak bertanda', tandaTidakHadir(tanpaTanda, [{ nama: 'Budi', rekomendasi: 'PASSED', sejak: t('3T10:00:00Z') }]), null);
  sama(
    'satu penilai memilih Kandidat tidak hadir → bertanda (satu cukup)',
    tandaTidakHadir(tanpaTanda, [
      { nama: 'Budi', rekomendasi: 'PASSED', sejak: t('3T10:00:00Z') },
      { nama: 'Sari', rekomendasi: 'NO_SHOW', sejak: t('3T11:00:00Z') },
    ]),
    { sumber: 'PENILAI', pada: t('3T11:00:00Z'), nama: 'Sari' },
  );
  sama(
    'dua penilai → yang PALING AWAL disebut',
    tandaTidakHadir(tanpaTanda, [
      { nama: 'Sari', rekomendasi: 'NO_SHOW', sejak: t('3T11:00:00Z') },
      { nama: 'Dimas', rekomendasi: 'NO_SHOW', sejak: t('3T09:00:00Z') },
    ])?.sumber === 'PENILAI' &&
      (tandaTidakHadir(tanpaTanda, [
        { nama: 'Sari', rekomendasi: 'NO_SHOW', sejak: t('3T11:00:00Z') },
        { nama: 'Dimas', rekomendasi: 'NO_SHOW', sejak: t('3T09:00:00Z') },
      ]) as { nama: string }).nama,
    'Dimas',
  );
  sama(
    'semua penilai yang memilihnya berganti → tanda hilang sendiri',
    tandaTidakHadir(tanpaTanda, [{ nama: 'Sari', rekomendasi: 'NEXT_ROUND', sejak: t('3T12:00:00Z') }]),
    null,
  );
  sama(
    'HRD menghapus tanda → pilihan penilai yang LEBIH LAMA tidak menyalakannya lagi',
    tandaTidakHadir({ ...tanpaTanda, tidakHadirDihapusPada: t('4T08:00:00Z') }, [
      { nama: 'Sari', rekomendasi: 'NO_SHOW', sejak: t('3T11:00:00Z') },
    ]),
    null,
  );
  sama(
    'sesudah dihapus, penilai memilihnya LAGI → bertanda lagi',
    tandaTidakHadir({ ...tanpaTanda, tidakHadirDihapusPada: t('4T08:00:00Z') }, [
      { nama: 'Sari', rekomendasi: 'NO_SHOW', sejak: t('4T09:00:00Z') },
    ])?.sumber,
    'PENILAI',
  );
  sama(
    'HRD menandai → HRD yang disebut walau ada penilai',
    tandaTidakHadir({ ...tanpaTanda, tidakHadirPada: t('3T15:00:00Z'), tidakHadirOlehId: 'hrd-1' }, [
      { nama: 'Sari', rekomendasi: 'NO_SHOW', sejak: t('3T11:00:00Z') },
    ]),
    { sumber: 'HRD', pada: t('3T15:00:00Z'), olehId: 'hrd-1' },
  );
  sama(
    'sejak: tanpa riwayat = waktu kirim pertama',
    sejakRekomendasi('NO_SHOW', t('3T11:00:00Z'), []).toISOString(),
    t('3T11:00:00Z').toISOString(),
  );
  sama(
    'sejak: dari perubahan TERAKHIR ke rekomendasi itu, bukan suntingan catatan',
    sejakRekomendasi('NO_SHOW', t('3T08:00:00Z'), [
      { rekomendasiLama: 'PASSED', rekomendasiBaru: 'NO_SHOW', pada: t('3T09:00:00Z') },
      { rekomendasiLama: 'NO_SHOW', rekomendasiBaru: 'PASSED', pada: t('3T10:00:00Z') },
      { rekomendasiLama: 'PASSED', rekomendasiBaru: 'NO_SHOW', pada: t('3T11:00:00Z') },
      { rekomendasiLama: 'NO_SHOW', rekomendasiBaru: 'NO_SHOW', pada: t('3T12:00:00Z') },
    ]).toISOString(),
    t('3T11:00:00Z').toISOString(),
  );
  sama('rekomendasi wajib', periksaPenilaian({ rekomendasi: '', catatan: 'x' }).length, 1);
  sama('rekomendasi karangan DITOLAK', periksaPenilaian({ rekomendasi: 'LANJUT', catatan: '' }).length, 1);
  sama('Tidak lolos tanpa catatan DITOLAK', periksaPenilaian({ rekomendasi: 'FAILED', catatan: '  ' }).length, 1);
  sama('Lolos tanpa catatan boleh', periksaPenilaian({ rekomendasi: 'PASSED', catatan: '' }), []);
  benar('dikunci oleh Lolos', penilaianTerkunci('PASSED'));
  benar('dikunci oleh Tidak lolos', penilaianTerkunci('FAILED'));
  benar('dikunci oleh Kandidat tidak hadir', penilaianTerkunci('NO_SHOW'));
  benar('T4: "Perlu interview lanjutan" dari HRD TIDAK mengunci', !penilaianTerkunci('NEXT_ROUND'));
  benar('belum ada hasil = terbuka', !penilaianTerkunci(null));
  // T013: formulir penilaian baru terbuka setelah jam MULAI interview.
  {
    const kini = new Date('2026-11-18T03:00:00.000Z');
    benar('T013: sebelum jam mulai → belum terbuka', !penilaianDibuka(new Date('2026-11-18T04:00:00.000Z'), kini));
    benar('T013: tepat jam mulai → terbuka', penilaianDibuka(kini, kini));
    benar('T013: sesudah jam mulai → terbuka', penilaianDibuka(new Date('2026-11-18T02:00:00.000Z'), kini));
    benar('T013: tanpa jadwal → belum terbuka', !penilaianDibuka(null, kini));
    const lk = readFileSync('src/lib/lembar-kandidat.ts', 'utf8');
    benar('T013: penyimpan memeriksa jam di dalam transaksi', lk.includes('penilaianDibuka(jadwal?.interviewAt ?? null, new Date())'));
    const pi = readFileSync('src/app/u/[token]/PenilaianInterview.tsx', 'utf8');
    benar('T013: peringatan "jangan teruskan" di tab penilaian', pi.includes('Link ini khusus untuk Anda. Jangan teruskan ke orang lain.'));
    const up = readFileSync('src/app/u/[token]/page.tsx', 'utf8');
    benar('T013: pil kepala /u tinggal "Rahasia" (tidak dobel)', !up.includes('Rahasia — mohon tidak diteruskan'));
  }
  // 9j jawaban benturan 6: terkunci saat Offering / Tidak lolos / Cadangan /
  // Mengundurkan diri; terbuka lagi saat kembali ke Interview.
  for (const tab of ['OFFERING', 'BERGABUNG', 'TIDAK_LOLOS', 'CADANGAN', 'MENGUNDURKAN_DIRI']) {
    benar(`9j: dikunci di tab ${tab}`, penilaianTerkunci(null, tab));
  }
  benar('9j: tab Interview tanpa hasil = terbuka (kembali dari Cadangan)', !penilaianTerkunci(null, 'INTERVIEW'));
  benar('9j: hasil akhir tetap mengunci di tab Interview (data lama)', penilaianTerkunci('PASSED', 'INTERVIEW'));
  benar('9j: sesi tanpa lamaran (tab null) = hanya hasil', !penilaianTerkunci('NEXT_ROUND', null));
  sama('9j: sebab kunci menyebut tabnya', sebabPenilaianTerkunci(null, 'CADANGAN'), 'Penilaian dikunci karena kandidat sedang dicadangkan.');
  sama('9j: terbuka = tanpa sebab', sebabPenilaianTerkunci(null, 'INTERVIEW'), null);
  sama(
    '9j papan 4: ringkasan per rekomendasi + belum mengisi',
    ringkasRekomendasi([
      { penilaian: { rekomendasi: 'PASSED' } },
      { penilaian: { rekomendasi: 'NEXT_ROUND' } },
      { penilaian: { rekomendasi: 'FAILED' } },
      { penilaian: { rekomendasi: 'PASSED' } },
      { penilaian: null },
    ]),
    { PASSED: 2, NEXT_ROUND: 1, FAILED: 1, NO_SHOW: 0, belum: 1 },
  );
  benar('penilai lain tersembunyi sebelum mengirim', !bolehLihatPenilaiLain(false));
  benar(
    'kiriman yang sama persis bukan perubahan',
    !penilaianBerubah({ rekomendasi: 'PASSED', catatan: 'a ' }, { rekomendasi: 'PASSED', catatan: 'a' }),
  );
  benar(
    'rekomendasi berganti = perubahan',
    penilaianBerubah({ rekomendasi: 'PASSED', catatan: 'a' }, { rekomendasi: 'FAILED', catatan: 'a' }),
  );
}

console.log('\n== Izin gabungan "Hasil tes" & tes teknis dibekukan (9i butir 8, Tahap 9) ==');
{
  // Satu izin: kedua kolom harus menyala; yang separuh = tidak menerima (arah aman).
  benar('terima hasil tes: keduanya menyala', terimaHasilTes({ terimaPsikotes: true, terimaUjian: true }));
  benar('terima hasil tes: separuh = tidak', !terimaHasilTes({ terimaPsikotes: true, terimaUjian: false }));
  sama('satukanTerima: psikotes disebut → tes teknis ikut', satukanTerima({ terimaPsikotes: false }), { terimaPsikotes: false, terimaUjian: false });
  sama('satukanTerima: tes teknis disebut → psikotes ikut', satukanTerima({ terimaUjian: true }), { terimaUjian: true, terimaPsikotes: true });
  sama('satukanTerima: prescreening saja tidak menyentuh tes', satukanTerima({ terimaPrescreening: true }), { terimaPrescreening: true });
  sama('satukanBagianTes: psikotes → psikotes + tes teknis', satukanBagianTes(['PSIKOTES']), ['PSIKOTES', 'UJIAN']);
  sama('satukanBagianTes: tes teknis + prescreening', satukanBagianTes(['UJIAN', 'PRESCREENING']), ['PRESCREENING', 'PSIKOTES', 'UJIAN']);
  sama('satukanBagianTes: prescreening saja tetap', satukanBagianTes(['PRESCREENING']), ['PRESCREENING']);

  const t = { terimaPrescreening: false, terimaPsikotes: true, terimaUjian: true };
  sama('bawaan user gabungan: psikotes & tes teknis bersama', bagianBawaanUser(t, ['PSIKOTES', 'UJIAN']), ['PSIKOTES', 'UJIAN']);
  sama(
    'bawaan user separuh: tidak menerima keduanya',
    bagianBawaanUser({ ...t, terimaUjian: false }, ['PSIKOTES', 'UJIAN']),
    [],
  );
  sama('panel: satu centang "Hasil tes" untuk keduanya', kelompokBagian(['PRESCREENING', 'PSIKOTES', 'UJIAN']).map((k) => k.label), ['Prescreening', 'Hasil tes']);
  sama('panel: tes teknis saja tetap "Hasil tes"', kelompokBagian(['UJIAN']).map((k) => k.bagian), [['UJIAN']]);
  sama('sebutan izin tidak menyebut psikotes & tes teknis terpisah', sebutanIzin(['PSIKOTES', 'UJIAN']), 'Hasil tes');

  // K1 untuk izin gabungan: mencabut "Hasil tes" menyempitkan KEDUA bagian.
  sama('K1 gabungan: psikotes + tes teknis dicabut bersama', sempitkanIzin(['PRESCREENING', 'PSIKOTES', 'UJIAN'], ['PSIKOTES', 'UJIAN']).bagian, ['PRESCREENING']);
  benar('K1 gabungan: tautan tanpa sisa ikut dicabut', sempitkanIzin(['PSIKOTES', 'UJIAN'], ['PSIKOTES', 'UJIAN']).cabut);

  // Tes teknis dibekukan: di tautan beku hanya yang dijawab sebelum kiriman terakhir.
  const kirim = new Date('2026-11-01T10:00:00Z');
  benar('tautan lama (belum beku): tes teknis terkini tampil', ujianTampilDiTautan({ dibekukanPada: null, lastSentAt: null, dijawabPada: new Date('2026-11-05T00:00:00Z') }));
  benar('tautan beku: dijawab sebelum kiriman → tampil', ujianTampilDiTautan({ dibekukanPada: kirim, lastSentAt: kirim, dijawabPada: new Date('2026-11-01T09:00:00Z') }));
  benar('tautan beku: dijawab SESUDAH kiriman → belum tampil', !ujianTampilDiTautan({ dibekukanPada: kirim, lastSentAt: kirim, dijawabPada: new Date('2026-11-02T09:00:00Z') }));
  benar('tautan beku: tanpa jam jawab → tidak tampil', !ujianTampilDiTautan({ dibekukanPada: kirim, lastSentAt: kirim, dijawabPada: null }));
  // Sepakat dengan "apa yang sudah sampai": tes teknis sesudah kiriman = baru.
  sama(
    'tes teknis sesudah kiriman terhitung belum sampai (dikirim lagi = ada yang baru)',
    bagianSudahSampai({
      lastSentAt: kirim,
      hasilDihitungPada: [],
      ujianDijawabPada: [new Date('2026-11-02T09:00:00Z')],
      izin: ['PSIKOTES', 'UJIAN'],
    }),
    [],
  );
}

// T022: nama kembar di jendela massal diberi pembeda.
{
  const d = bedakanNamaKembar(
    [
      { id: 'a', nama: 'Budi', email: 'b1@contoh.test' },
      { id: 'b', nama: 'budi ', email: 'b2@contoh.test' },
      { id: 'c', nama: 'Sari', email: 's@contoh.test' },
    ],
    (x) => x.email,
  ).map((x) => x.nama);
  benar('T022: nama kembar diberi email, yang tunggal tidak diubah', d[0] === 'Budi (b1@contoh.test)' && d[1] === 'budi  (b2@contoh.test)' && d[2] === 'Sari');
}

// T100 (keputusan pemilik 16 November 2026): hasil di /u tanpa buka-tutup.
{
  console.log('\nT100 — /u tanpa lipatan');
  const D = 'src/app/hrd/results/[resultId]';
  const tanpaKomentar = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const papi = tanpaKomentar(readFileSync(`${D}/PapiProfile.tsx`, 'utf8'));
  const disc = tanpaKomentar(readFileSync(`${D}/DiscProfile.tsx`, 'utf8'));
  const kr = tanpaKomentar(readFileSync(`${D}/KraepelinGridProfile.tsx`, 'utf8'));
  benar('T100: kartu PAPI & DISC tidak menulis <details> sendiri (lewat Lipat)', !papi.includes('<details') && !disc.includes('<details'));
  // 23 November 2026 (keputusan pemilik): kartu hasil TANPA buka-tutup di HRD juga —
  // PAPI, DISC, dan Kraepelin selalu terbuka; tidak ada <details> yang tersisa.
  benar('T100: kartu Kraepelin tidak punya <details> lagi', (kr.match(/<details/g) ?? []).length === 0 && /<Lipat\s+tetap\s/.test(kr));
  const ph = readFileSync('src/app/hrd/_ui/ProfilHasil.tsx', 'utf8');
  benar('T100: PAPI & DISC selalu terbuka (HRD dan /u)', /\n\s*semuaTerbuka\n/.test(ph) && ph.includes(' tetap />'));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
