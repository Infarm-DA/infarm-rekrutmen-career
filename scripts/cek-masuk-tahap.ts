/**
 * Memeriksa aturan "masukkan kandidat langsung di tahap tertentu" — TANPA
 * database, tanpa .env.
 *
 *   npm run cek:masuk
 *
 * Tiga hal yang dijaga di sini, dan ketiganya jenis kesalahan yang tidak
 * memunculkan error apa pun:
 *
 *  - **Lowongan wajib untuk tahap Psikotes.** Kalau bocor, lamarannya sudah
 *    terbentuk lalu langkah ketiga gagal — dan yang tertinggal orang di tab Lolos
 *    CV beserta pesan gagal yang tidak menyebut bahwa sebabnya ada di layar
 *    sebelumnya.
 *  - **Tanggal masuk proses wajib untuk tahap yang bukan titik awal.** Kalau
 *    kosong, aplikasi memakai hari ini; penanda "diam N hari" dihitung dari sana,
 *    dan lama proses per lowongan jadi tidak bisa dibaca sama sekali.
 *  - **Penanda "diproses di luar aplikasi" selalu ikut tersimpan.** Tanpa itu,
 *    kandidat yang masuk di tengah tidak bisa dibedakan dari yang benar-benar
 *    discreening di sini — dan tidak ada layar yang bisa menjelaskannya.
 */

import {
  TAHAP_MASUK,
  catatanMasuk,
  langkahMasuk,
  perluLowongan,
  perluTanggal,
  periksaMasukTahap,
  halanganLolosCv,
  type DasarLolosCv,
  type IsianMasuk,
  type TahapMasuk,
} from '../src/lib/masuk-tahap';
import { readFileSync } from 'node:fs';
import { tanggalWibJamSimpan } from '../src/lib/kalender';
import { BATAS_GAGAL_EMAIL, BATAS_GAGAL_IP, ipKlien, loginDitahan, PESAN_LOGIN_DITAHAN } from '../src/lib/batas-login';
import { catatanSunting, periksaSunting, ringkasPerubahan } from '../src/lib/lamaran-sunting';
import { bacaKataCari } from '../src/lib/cari-lamaran';
import { DAFTAR_ALASAN_MUNDUR, periksaAlasanMundur, teksAlasanMundur } from '../src/lib/alasan-mundur';
import { teksAlasanTidakLolos } from '../src/lib/alasan-tidak-lolos';
import {
  gabungAlasan,
  golonganUrut,
  kodeBaru,
  kodeTidakLolos,
  kolomAlasanTidakLolos,
  labelAlasan,
  labelGolongan,
  periksaIsianAlasan,
  kurangTidakLolos,
  periksaPilihAlasan,
  pilihanAlasan,
  ringkasUbahAlasan,
  teksAlasan,
  type BarisAlasan,
} from '../src/lib/alasan-aturan';
import {
  LABEL_SUMBER,
  SUMBER_PILIHAN,
  perluKeterangan,
  periksaSumber,
  sebutanSumber,
} from '../src/lib/sumber-lamaran';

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

const SEKARANG = new Date('2026-08-31T04:00:00.000Z'); // 11.00 WIB

function isi(ubah: Partial<IsianMasuk> = {}): IsianMasuk {
  return {
    tahap: 'PSIKOTES',
    email: 'budi@gmail.com',
    positionId: 'pos-1',
    tanggal: '2026-08-20',
    catatan: '',
    ...ubah,
  };
}

console.log('\n== Daftar tahap ==');

// Kalau baris ini gagal, yang benar bukan menaikkan angkanya melainkan memeriksa
// dulu: layar, `periksaMasukTahap()`, dan urutan langkah di route-nya. Tahap yang
// lolos ke API tapi tidak dikenal salah satunya berjalan separuh, tanpa error.
sama('tiga tahap, tidak lebih', TAHAP_MASUK.length, 3);
sama(
  'urutannya mengikuti corong',
  TAHAP_MASUK.map((t) => t.kunci),
  ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES'],
);
benar(
  'setiap tahap punya label & keterangan',
  TAHAP_MASUK.every((t) => t.label.trim() !== '' && t.keterangan.trim() !== ''),
);

console.log('\n== Langkah yang dijalankan ==');

sama('belum screening: satu langkah', langkahMasuk('BELUM_SCREENING').length, 1);
sama('lolos CV: dua langkah', langkahMasuk('LOLOS_CV').length, 2);
sama('psikotes: tiga langkah', langkahMasuk('PSIKOTES').length, 3);
benar(
  'langkah tahap sebelumnya selalu awalan dari tahap sesudahnya',
  langkahMasuk('PSIKOTES')
    .slice(0, 2)
    .every((l, i) => l === langkahMasuk('LOLOS_CV')[i]),
);

console.log('\n== Lowongan wajib atau tidak ==');

sama('psikotes wajib berlowongan', perluLowongan('PSIKOTES'), true);
// Sengaja disamakan dengan tombol "Tandai lolos CV" yang sudah ada: daftar
// lowongan belum tentu sudah dirinci HRD, dan dua layar dengan aturan berbeda
// untuk satu langkah yang sama pasti menyimpang.
sama('lolos CV tidak wajib berlowongan', perluLowongan('LOLOS_CV'), false);
sama('belum screening tidak wajib berlowongan', perluLowongan('BELUM_SCREENING'), false);

sama(
  'psikotes tanpa lowongan ditolak',
  periksaMasukTahap(isi({ positionId: null }), SEKARANG).boleh,
  false,
);
sama(
  'lolos CV tanpa lowongan diterima',
  periksaMasukTahap(isi({ tahap: 'LOLOS_CV', positionId: null }), SEKARANG).boleh,
  true,
);

console.log('\n== Tanggal masuk proses ==');

sama('psikotes wajib bertanggal', perluTanggal('PSIKOTES'), true);
sama('lolos CV wajib bertanggal', perluTanggal('LOLOS_CV'), true);
// Di titik awal, "hari ini" memang jawaban yang benar.
sama('belum screening boleh tanpa tanggal', perluTanggal('BELUM_SCREENING'), false);

sama(
  'psikotes tanpa tanggal ditolak',
  periksaMasukTahap(isi({ tanggal: '' }), SEKARANG).boleh,
  false,
);
sama(
  'belum screening tanpa tanggal diterima',
  periksaMasukTahap(isi({ tahap: 'BELUM_SCREENING', tanggal: '', positionId: null }), SEKARANG)
    .boleh,
  true,
);
// `new Date('2026-02-31')` digeser diam-diam jadi 3 Maret. Kotak isian bertipe
// date tidak bisa menghasilkannya; panggilan langsung ke API bisa.
sama(
  '31 Februari ditolak',
  periksaMasukTahap(isi({ tanggal: '2026-02-31' }), SEKARANG).boleh,
  false,
);
sama(
  '29 Februari tahun kabisat diterima',
  periksaMasukTahap(isi({ tanggal: '2024-02-29' }), SEKARANG).boleh,
  true,
);
sama(
  '29 Februari tahun bukan kabisat ditolak',
  periksaMasukTahap(isi({ tanggal: '2026-02-29' }), SEKARANG).boleh,
  false,
);
sama(
  'bentuk tanggal ngawur ditolak',
  periksaMasukTahap(isi({ tanggal: '20 Agustus 2026' }), SEKARANG).boleh,
  false,
);
// Tanggal di depan membuat penanda "diam N hari" jadi angka negatif, dan
// barisnya berhenti terbaca sebagai pekerjaan yang tertunda.
sama(
  'tanggal besok ditolak',
  periksaMasukTahap(isi({ tanggal: '2026-09-01' }), SEKARANG).boleh,
  false,
);
sama(
  'tanggal hari ini diterima',
  periksaMasukTahap(isi({ tanggal: '2026-08-31' }), SEKARANG).boleh,
  true,
);

/**
 * DINI HARI WIB — jebakan zona yang pernah benar-benar terjadi.
 *
 * Tanggalnya dulu dibaca sebagai tengah malam UTC. Pada pukul 02.00 WIB tanggal
 * 31, jam UTC masih tanggal 30 — jadi "31 Agustus" terbaca sebagai masa depan
 * dan DITOLAK, padahal itu hari ini. Formulirnya jadi tidak bisa dipakai sama
 * sekali antara tengah malam dan pukul tujuh pagi, tanpa satu pun keterangan
 * yang masuk akal bagi yang mengisinya.
 */
{
  const diniHari = new Date('2026-08-30T19:00:00.000Z'); // 02.00 WIB, 31 Agustus
  sama(
    'dini hari: tanggal hari ini tetap diterima',
    periksaMasukTahap(isi({ tanggal: '2026-08-31' }), diniHari).boleh,
    true,
  );
  sama(
    'dini hari: besok tetap ditolak',
    periksaMasukTahap(isi({ tanggal: '2026-09-01' }), diniHari).boleh,
    false,
  );
}

/**
 * Penanda catatannya menyebut TANGGAL YANG DIKETIK, bukan sehari sebelumnya.
 *
 * Kalau tanggalnya dibaca di zona yang salah, kalimat ini akan berbunyi
 * "sejak 30 Agustus" untuk isian "2026-08-31" — dan itu jejak yang keliru pada
 * satu-satunya baris yang menerangkan kenapa kandidatnya masuk di tengah alur.
 */
sama(
  'penanda catatan menyebut tanggal yang diketik',
  catatanMasuk({ tahap: 'PSIKOTES', tanggal: '2026-08-31', catatan: '' }).includes(
    '31 Agustus 2026',
  ),
  true,
);

console.log('\n== Email ==');

sama('email kosong ditolak', periksaMasukTahap(isi({ email: '' }), SEKARANG).boleh, false);
sama('email spasi saja ditolak', periksaMasukTahap(isi({ email: '   ' }), SEKARANG).boleh, false);
// Email wajib pada SEMUA tahap, termasuk yang paling awal — ke alamat itulah
// link tes dan surat penolakan dikirim nanti.
sama(
  'belum screening pun wajib email',
  periksaMasukTahap(isi({ tahap: 'BELUM_SCREENING', email: '', positionId: null, tanggal: '' }), SEKARANG)
    .boleh,
  false,
);

console.log('\n== Seluruh masalah disebut sekaligus ==');

// Menyebut satu kesalahan per penekanan tombol berarti HRD menekannya empat kali
// untuk mengetahui apa saja yang kurang.
sama(
  'tiga isian kosong -> tiga masalah',
  periksaMasukTahap(isi({ email: '', positionId: null, tanggal: '' }), SEKARANG).masalah.length,
  3,
);
benar(
  'setiap masalah berupa kalimat yang bisa dibaca orang',
  periksaMasukTahap(isi({ email: '', positionId: null, tanggal: '' }), SEKARANG).masalah.every(
    (m) => m.trim().length > 15 && m.trim().endsWith('.'),
  ),
);

console.log('\n== Penanda "diproses di luar aplikasi" ==');

for (const tahap of ['LOLOS_CV', 'PSIKOTES'] as TahapMasuk[]) {
  const teks = catatanMasuk({ tahap, tanggal: '2026-08-20', catatan: '' });
  benar(`${tahap}: penandanya ada`, teks.includes('di luar aplikasi'));
  benar(`${tahap}: menyebut tahapnya`, teks.includes(tahap === 'PSIKOTES' ? 'Psikotes' : 'Lolos CV'));
  // Tanggalnya dibaca dalam WIB. Kalau memakai UTC apa adanya, tanggal yang
  // diketik HRD bisa tercatat sehari lebih awal di catatannya sendiri.
  benar(`${tahap}: menyebut tanggalnya`, teks.includes('20 Agustus 2026'));
}

// Penanda pada keadaan yang memang biasa membuat orang berhenti membaca penanda.
sama(
  'belum screening tidak diberi penanda',
  catatanMasuk({ tahap: 'BELUM_SCREENING', tanggal: '2026-08-20', catatan: 'dari Jobstreet' }),
  'dari Jobstreet',
);

benar(
  'catatan HRD tetap utuh di bawah penandanya',
  catatanMasuk({
    tahap: 'PSIKOTES',
    tanggal: '2026-08-20',
    catatan: 'Rekomendasi Pak Andi, CV & interview awal sudah dilakukan langsung.',
  }).includes('Rekomendasi Pak Andi, CV & interview awal sudah dilakukan langsung.'),
);

benar(
  'T110: lamaran yang diteruskan dari aplikasi tidak disebut "diproses di luar aplikasi"',
  (() => {
    const t = catatanMasuk({ tahap: 'PSIKOTES', tanggal: '2026-08-20', catatan: '', diteruskan: true });
    return t === 'Dipindahkan langsung ke tahap Psikotes dari Input lamaran.' && !t.includes('di luar aplikasi');
  })(),
);

benar(
  'tanpa catatan HRD, penandanya tetap sendirian tanpa baris kosong',
  !catatanMasuk({ tahap: 'PSIKOTES', tanggal: '2026-08-20', catatan: '' }).includes('\n'),
);

benar(
  'tanggal kosong: penandanya tetap ada, tanpa menyebut tanggal karangan',
  (() => {
    const teks = catatanMasuk({ tahap: 'LOLOS_CV', tanggal: '', catatan: '' });
    return teks.includes('di luar aplikasi') && !/\d{4}/.test(teks);
  })(),
);

console.log('\n== Catatan yang terlalu panjang ==');

// Batasnya milik `POST /api/hrd/lamaran/manual`. Kalau penandanya membuat total
// melewati batas, yang ditolak API adalah kiriman yang di layar tampak sah.
sama(
  'catatan 1000 huruf + penanda ditolak',
  periksaMasukTahap(isi({ catatan: 'a'.repeat(1000) }), SEKARANG).boleh,
  false,
);
sama(
  'catatan pendek diterima',
  periksaMasukTahap(isi({ catatan: 'Rekomendasi internal.' }), SEKARANG).boleh,
  true,
);
benar(
  'catatan panjang pada BELUM_SCREENING tetap dibatasi',
  !periksaMasukTahap(
    isi({ tahap: 'BELUM_SCREENING', positionId: null, tanggal: '', catatan: 'a'.repeat(1001) }),
    SEKARANG,
  ).boleh,
);

// ------------------------------------------------------------
// SUMBER LAMARAN — dari mana kandidatnya datang (31 Agustus 2026)
//
// Kotak ini duduk di formulir yang sama, jadi diperiksa di skrip yang sama.
// Yang dijaga: EMAIL tidak pernah bisa dipilih orang, dan "Lainnya" tidak
// pernah tersimpan tanpa keterangan.
// ------------------------------------------------------------
console.log('\n== Sumber lamaran ==');

// EMAIL ditetapkan mesin saat lamarannya ditarik dari mailbox. Kalau ikut jadi
// pilihan, lamaran ketikan bisa tercatat "dari email" padahal tidak ada satu pun
// pesan yang pernah ditarik — lalu tombol "buka di sumbernya" menunjuk pesan
// yang tidak ada.
benar(
  'EMAIL tidak ada di daftar pilihan',
  !SUMBER_PILIHAN.some((s) => (s.kunci as string) === 'EMAIL'),
);
// "Diketik manual" bukan sumber, itu cara masuk.
benar(
  'MANUAL tidak ada di daftar pilihan',
  !SUMBER_PILIHAN.some((s) => (s.kunci as string) === 'MANUAL'),
);
benar(
  'setiap pilihan punya tulisan di layar',
  SUMBER_PILIHAN.every((s) => LABEL_SUMBER[s.kunci]?.trim()),
);
benar(
  'setiap nilai enum punya tulisan di layar',
  (['EMAIL', 'REFERENSI', 'GLINTS', 'JOBSTREET', 'PINTARNYA', 'LINKEDIN', 'LAINNYA', 'MANUAL'] as const).every(
    (s) => LABEL_SUMBER[s]?.trim(),
  ),
);

sama('hanya LAINNYA yang butuh keterangan', perluKeterangan('LAINNYA'), true);
sama('REFERENSI tidak butuh keterangan', perluKeterangan('REFERENSI'), false);
sama('EMAIL tidak butuh keterangan', perluKeterangan('EMAIL'), false);

sama('LAINNYA tanpa keterangan ditolak', periksaSumber('LAINNYA', '') !== null, true);
sama('LAINNYA berisi spasi saja ditolak', periksaSumber('LAINNYA', '   ') !== null, true);
sama('LAINNYA satu huruf ditolak', periksaSumber('LAINNYA', 'x') !== null, true);
sama('LAINNYA dengan keterangan diterima', periksaSumber('LAINNYA', 'Job fair UGM'), null);
sama('sumber lain tanpa keterangan diterima', periksaSumber('GLINTS', null), null);

// Keterangan ditulis di DALAM kurung, bukan menggantikan labelnya: kalau
// menggantikan, saluran karangan HRD berjajar di kolom yang sama dengan
// nama-nama baku dan tidak ada cara membedakan mana yang termasuk daftar resmi.
sama('sebutan LAINNYA memuat labelnya', sebutanSumber('LAINNYA', 'Job fair UGM'), 'Lainnya — Job fair UGM');
sama('sebutan sumber baku tanpa embel-embel', sebutanSumber('GLINTS', null), 'Glints');
sama(
  'keterangan pada sumber baku diabaikan',
  sebutanSumber('LINKEDIN', 'entah dari mana'),
  'LinkedIn',
);
sama('LAINNYA tanpa keterangan tetap terbaca', sebutanSumber('LAINNYA', null), 'Lainnya');

/**
 * Jam yang tersimpan pada tanggal lamaran ketikan (7 September 2026).
 *
 * Sebelumnya 00.00 WIB. Itu jujur secara teknis — HRD cuma mengetik tanggal —
 * tapi di kolom Diterima ia terbaca sebagai jam sungguhan yang mustahil, dan
 * seluruh lamaran ketikan tampak masuk pada detik yang sama. Sekarang jamnya
 * diambil dari jam simpan.
 */
console.log('\nJam pada tanggal lamaran\n');
{
  // 4 September 2026 pukul 14.32.05,123 WIB = 07.32.05,123 UTC.
  const sekarang = new Date('2026-09-04T07:32:05.123Z');
  const hasil = tanggalWibJamSimpan('2026-08-20', sekarang);

  sama(
    'tanggalnya tetap yang diketik HRD, jamnya jam simpan',
    hasil?.toISOString(),
    // 20 Agustus 2026 pukul 14.32.05,123 WIB = 07.32.05,123 UTC.
    '2026-08-20T07:32:05.123Z',
  );

  /**
   * Ini yang paling mudah luput: pada pukul 02.00 WIB, jam UTC-nya masih HARI
   * SEBELUMNYA. Kalau jamnya dibaca dari bagian UTC tanpa digeser dulu,
   * tanggalnya ikut mundur satu hari — dan yang tersimpan bukan tanggal yang
   * diketik siapa pun.
   */
  const dinihari = tanggalWibJamSimpan('2026-08-20', new Date('2026-09-03T19:00:00.000Z'));
  sama(
    'disimpan pukul 02.00 WIB tidak menggeser tanggalnya',
    dinihari?.toISOString(),
    // 20 Agustus 2026 pukul 02.00 WIB = 19 Agustus 19.00 UTC.
    '2026-08-19T19:00:00.000Z',
  );

  // Tanggal yang tidak ada di kalender tetap ditolak, sama seperti awalHariWib().
  sama('tanggal yang tidak ada ditolak', tanggalWibJamSimpan('2026-02-31', sekarang), null);
  sama('bentuk yang bukan tanggal ditolak', tanggalWibJamSimpan('20 Agustus', sekarang), null);
}

/**
 * Menyunting data lamaran yang salah ketik (7 September 2026).
 *
 * Yang paling penting dikunci di sini: catatan riwayatnya menyebut nilai LAMA
 * dan BARU. Nilai lama justru bagian yang tidak bisa dibaca dari mana pun lagi
 * setelah barisnya ditimpa — dan pertanyaan yang datang nanti persis itu:
 * "dulu alamatnya apa, dan kenapa suratnya tidak pernah sampai".
 */
console.log('\nMenyunting data lamaran\n');
{
  const dasar = {
    applicantName: 'Budi Santoso',
    applicantEmail: 'budi@gmail.com',
    phone: '081234567890',
    positionId: null,
    source: 'REFERENSI' as const,
    sourceLain: '',
    sourceUrl: '',
    receivedAt: '2026-09-01',
    note: '',
  };
  const sekarang = new Date('2026-09-07T03:00:00.000Z');

  sama('isian yang wajar diterima', periksaSunting(dasar, sekarang), []);

  benar(
    'email kosong ditolak',
    periksaSunting({ ...dasar, applicantEmail: '' }, sekarang).length > 0,
  );
  benar(
    'email tanpa @ ditolak',
    periksaSunting({ ...dasar, applicantEmail: 'budi.gmail.com' }, sekarang).length > 0,
  );
  benar(
    'tanggal di masa depan ditolak',
    periksaSunting({ ...dasar, receivedAt: '2026-09-20' }, sekarang).length > 0,
  );
  benar(
    'tanggal yang tidak ada di kalender ditolak',
    periksaSunting({ ...dasar, receivedAt: '2026-02-31' }, sekarang).length > 0,
  );
  benar(
    'LAINNYA tanpa keterangan ditolak',
    periksaSunting({ ...dasar, source: 'LAINNYA', sourceLain: '' }, sekarang).length > 0,
  );
  benar(
    'link CV tanpa http ditolak',
    periksaSunting({ ...dasar, sourceUrl: 'drive.google.com/x' }, sekarang).length > 0,
  );

  /**
   * Nomor yang meragukan DIPERINGATKAN, bukan menghalangi — beda dari formulir
   * kirim WhatsApp. Di sini nomornya tidak dipakai mengirim apa pun, dan yang
   * ditolak kotak isian hilang begitu saja.
   */
  benar(
    'nomor kosong tidak dipermasalahkan',
    periksaSunting({ ...dasar, phone: '' }, sekarang).length === 0,
  );

  // Seluruh masalah sekaligus, bukan yang pertama saja.
  benar(
    'beberapa masalah dilaporkan bersamaan',
    periksaSunting({ ...dasar, applicantEmail: '', receivedAt: '' }, sekarang).length === 2,
  );

  const lama = {
    applicantName: 'Budi Santoso',
    applicantEmail: 'budi@gmial.com',
    phone: null,
    posisiLama: null,
    source: 'REFERENSI',
    sourceLain: null,
    sourceUrl: null,
    receivedAt: '1 Sep 2026',
    note: null,
  };
  const baru = {
    applicantName: 'Budi Santoso',
    applicantEmail: 'budi@gmail.com',
    phone: '081234567890',
    posisiBaru: null,
    source: 'REFERENSI',
    sourceLain: '',
    sourceUrl: '',
    receivedAt: '1 Sep 2026',
    note: '',
  };
  const ubah = ringkasPerubahan(lama, baru);

  sama('hanya yang berubah yang disebut', ubah.length, 2);
  benar(
    'nilai lama ikut tercatat',
    catatanSunting(ubah).includes('budi@gmial.com → budi@gmail.com'),
  );
  benar('yang tadinya kosong disebut kosong', catatanSunting(ubah).includes('(kosong) → 0812'));
  benar(
    'tanpa perubahan tetap punya catatan',
    catatanSunting([]).includes('tanpa ada yang berubah'),
  );
}

// ============================================================
// G5: halanganLolosCv — "Pakai lamaran ini" & tandaiLolosCv
// ============================================================
{
  console.log('\nG5 — boleh ditandai lolos CV:');
  const d = (x: Partial<DasarLolosCv>): DasarLolosCv => ({
    status: 'NEW',
    adaSesi: false,
    tahapCadangan: null,
    tab: 'BELUM_SCREENING',
    ...x,
  });
  sama('Inbox boleh', halanganLolosCv(d({})), null);
  sama('Lolos CV boleh (ulang posisi)', halanganLolosCv(d({ status: 'LOLOS_CV', tab: 'LOLOS_CV' })), null);
  sama('Lolos CV tanpa sesi yang terbaca Psikotes boleh', halanganLolosCv(d({ status: 'LOLOS_CV', tab: 'PSIKOTES' })), null);
  sama('Cadangan di tahap CV boleh', halanganLolosCv(d({ status: 'ON_HOLD', tab: 'CADANGAN', tahapCadangan: 'BELUM_SCREENING' })), null);
  sama('ON_HOLD lama boleh', halanganLolosCv(d({ status: 'ON_HOLD', tab: 'CADANGAN' })), null);
  benar('Tidak lolos ditolak → final, tanpa menyuruh "Buka lagi" (9i)', ((m) => m.includes('final') && !m.includes('Buka lagi'))(halanganLolosCv(d({ status: 'IGNORED', tab: 'TIDAK_LOLOS' })) ?? ''));
  benar(
    'Mundur ditolak → Batalkan mengundurkan diri',
    (halanganLolosCv(d({ status: 'MENGUNDURKAN_DIRI', tab: 'MENGUNDURKAN_DIRI' })) ?? '').includes('Batalkan mengundurkan diri'),
  );
  benar('Bergabung (bersesi) ditolak', halanganLolosCv(d({ status: 'LINKED', adaSesi: true, tab: 'BERGABUNG' })) !== null);
  benar(
    'Cadangan di tahap lain ditolak',
    halanganLolosCv(d({ status: 'ON_HOLD', tab: 'CADANGAN', tahapCadangan: 'INTERVIEW' })) !== null,
  );
  benar('Cadangan keputusan prescreening ditolak', halanganLolosCv(d({ status: 'LOLOS_CV', tab: 'CADANGAN' })) !== null);
  benar('Tidak lolos prescreening (tanpa sesi) ditolak', halanganLolosCv(d({ status: 'LOLOS_CV', tab: 'TIDAK_LOLOS' })) !== null);
}

console.log('\nBatas percobaan login HRD (BUG-007, keputusan pemilik 29 Oktober 2026)');
{
  sama('batas per email = 5, per IP = 20', [BATAS_GAGAL_EMAIL, BATAS_GAGAL_IP], [5, 20]);
  sama('4 gagal email → belum ditahan', loginDitahan(4, 4), false);
  sama('5 gagal email → ditahan', loginDitahan(5, 5), true);
  sama('19 gagal IP (email lain-lain) → belum', loginDitahan(1, 19), false);
  sama('20 gagal IP → ditahan walau emailnya baru', loginDitahan(0, 20), true);
  benar('pesan penahanan tidak menyebut terdaftar/tidaknya email', !/terdaftar|tidak ada|tidak dikenal/i.test(PESAN_LOGIN_DITAHAN));
  const h = (isi: Record<string, string>) => (n: string) => isi[n];
  sama('di luar Vercel header TIDAK dipercaya → "lokal"', ipKlien(h({ 'x-forwarded-for': '9.9.9.9' }), false), 'lokal');
  sama('di Vercel: x-vercel-forwarded-for didahulukan', ipKlien(h({ 'x-vercel-forwarded-for': '1.2.3.4', 'x-forwarded-for': '5.6.7.8' }), true), '1.2.3.4');
  sama('di Vercel: cadangan x-forwarded-for, alamat PERTAMA saja', ipKlien(h({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }), true), '1.2.3.4');
  sama('IPv6 diterima', ipKlien(h({ 'x-vercel-forwarded-for': '2001:db8::1' }), true), '2001:db8::1');
  sama('isian yang bukan alamat IP → "tidak-diketahui"', ipKlien(h({ 'x-vercel-forwarded-for': '<script>' }), true), 'tidak-diketahui');
  sama('tanpa header sama sekali → "tidak-diketahui"', ipKlien(h({}), true), 'tidak-diketahui');
  const auth = readFileSync('src/lib/auth.ts', 'utf8');
  benar('auth: jalur "ditahan" diperiksa SEBELUM membaca akun', auth.indexOf('loginDitahan(') < auth.indexOf('prisma.hrdUser.findUnique'));
  benar(
    'auth: jalur "ditahan" tetap menjalankan bcrypt tiruan (waktu sama)',
    /if \(loginDitahan[\s\S]{0,120}compare\(credentials\.password, HASH_TIRUAN\)/.test(auth),
  );
  benar('auth: login berhasil menghapus hitungan email', auth.includes('percobaanLogin.deleteMany({ where: { email } })'));
  benar('auth: baris > 24 jam dibuang', auth.includes('SIMPAN_PERCOBAAN_JAM * 3_600_000'));
}

console.log('\nAlasan Mengundurkan diri (keputusan 9h, 30 Oktober 2026):');
{
  sama('daftar sementara: enam alasan, urut seperti keputusan', DAFTAR_ALASAN_MUNDUR.map((a) => a.label), [
    'Menerima tawaran kerja lain',
    'Gaji/benefit tidak sesuai',
    'Lokasi atau jarak',
    'Jadwal tidak bisa diikuti',
    'Alasan pribadi/keluarga',
    'Lainnya',
  ]);
  benar('kode unik', new Set(DAFTAR_ALASAN_MUNDUR.map((a) => a.kode)).size === DAFTAR_ALASAN_MUNDUR.length);
  benar('hanya "Lainnya" wajib catatan', DAFTAR_ALASAN_MUNDUR.filter((a) => a.catatanWajib).map((a) => a.label).join() === 'Lainnya');
  benar('tanpa kode ditolak', periksaAlasanMundur('', null) !== null);
  benar('kode karangan ditolak', periksaAlasanMundur('KARANGAN', null) !== null);
  benar('alasan biasa tanpa catatan sah', periksaAlasanMundur('TAWARAN_LAIN', null) === null);
  benar('"Lainnya" tanpa catatan ditolak', periksaAlasanMundur('LAINNYA', '  ') !== null);
  benar('"Lainnya" dengan catatan sah', periksaAlasanMundur('LAINNYA', 'pindah kota') === null);
  sama('teks keluar_alasan = label + catatan', teksAlasanMundur('JADWAL', 'shift malam'), 'Jadwal tidak bisa diikuti — Catatan: shift malam');
  sama('kode tak dikenal tampil apa adanya', teksAlasanMundur('LAMA_DIBUANG'), 'LAMA_DIBUANG');
}
// F1 (23 November 2026): pencarian di Progress rekrutmen — nama, email, nomor HP.
console.log('\nPencarian kandidat (F1)');
{
  sama('kurang dari 2 huruf: tidak mencari', bacaKataCari('b'), null);
  sama('kosong: tidak mencari', bacaKataCari('   '), null);
  sama('nama: pola potongan', bacaKataCari(' Budi  Santoso ')?.pola, '%Budi Santoso%');
  sama('nama bukan pencarian nomor', bacaKataCari('Budi')?.angka, null);
  sama('% dan _ di-escape, bukan pola', bacaKataCari('a_b%c')?.pola, '%a\\_b\\%c%');
  sama('nomor 0813-2222 → 8132222', bacaKataCari('0813-2222')?.angka, '8132222');
  sama('nomor +62 813 2222 → 8132222', bacaKataCari('+62 813 2222')?.angka, '8132222');
  sama('nomor terlalu pendek (3 angka) tidak dicari sebagai nomor', bacaKataCari('081')?.angka, null);
  sama('email tetap pencarian teks', bacaKataCari('budi@contoh')?.angka, null);
}

console.log('\nPengaturan → Alasan (3 Desember 2026):');
{
  const bawaan = gabungAlasan([]);
  // Tanpa baris = daftar sekarang, apa adanya.
  sama('bawaan Tidak lolos = 3 alasan lama + Tidak hadir interview (10 Des 2026)', bawaan.TIDAK_LOLOS.map((a) => [a.kode, a.label, a.labelPendek, a.catatanWajib, a.aktif]), [
    ['TEKNIS_BELUM_SESUAI', 'Teknis atau pengalaman belum sesuai kebutuhan', 'Teknis/pengalaman', false, true],
    ['PERNAH_MENDAFTAR', 'Pernah mendaftar dan belum sesuai kebutuhan', 'Pernah mendaftar', false, true],
    ['BERKAS_TIDAK_LENGKAP', 'Berkas tidak lengkap', 'Berkas tidak lengkap', false, true],
    ['TIDAK_HADIR_INTERVIEW', 'Tidak hadir interview', 'Tidak hadir interview', false, true],
  ]);
  sama('bawaan Mundur = berkas JSON', bawaan.MUNDUR.map((a) => [a.kode, a.label, a.catatanWajib]), DAFTAR_ALASAN_MUNDUR.map((a) => [a.kode, a.label, a.catatanWajib]));
  sama('bawaan Menolak tawaran = label lama', bawaan.TOLAK_TAWARAN.map((a) => a.label), ['Gaji tidak sesuai', 'Lokasi kerja', 'Menerima tawaran lain', 'Alasan keluarga', 'Lingkup pekerjaan tidak sesuai', 'Lainnya']);
  sama('teks alasan bawaan = teks lama (Tidak lolos)', teksAlasan(bawaan, 'TIDAK_LOLOS', 'BERKAS_TIDAK_LENGKAP', 'kurang KTP'), teksAlasanTidakLolos('BERKAS_TIDAK_LENGKAP', 'kurang KTP'));
  sama('teks alasan bawaan = teks lama (Mundur)', teksAlasan(bawaan, 'MUNDUR', 'JADWAL', 'shift'), teksAlasanMundur('JADWAL', 'shift'));
  const b = (x: Partial<BarisAlasan> & { kode: string }): BarisAlasan => ({ jenis: 'TIDAK_LOLOS', label: x.kode, labelPendek: null, catatanWajib: false, aktif: true, urut: 0, ...x });
  const d = gabungAlasan([
    b({ kode: 'BERKAS_TIDAK_LENGKAP', label: 'Berkas tidak lengkap atau tidak sesuai syarat', labelPendek: 'Berkas tidak lengkap' }),
    b({ kode: 'TIDAK_SESUAI_BUDAYA', label: 'Tidak sesuai budaya kerja', labelPendek: 'Budaya kerja', catatanWajib: true, urut: 3 }),
    b({ kode: 'PERNAH_MENDAFTAR', label: 'Pernah mendaftar dan belum sesuai kebutuhan', labelPendek: 'Pernah mendaftar', aktif: false }),
    { jenis: 'TOLAK_TAWARAN', kode: 'SALARY', label: 'Gaji kurang', labelPendek: 'x', catatanWajib: true, aktif: false, urut: 0 },
  ]);
  sama('label diubah menimpa bawaan, urutan tetap', d.TIDAK_LOLOS.map((a) => a.kode), ['TEKNIS_BELUM_SESUAI', 'PERNAH_MENDAFTAR', 'BERKAS_TIDAK_LENGKAP', 'TIDAK_HADIR_INTERVIEW', 'TIDAK_SESUAI_BUDAYA']);
  sama('lamaran lama ikut label baru', labelAlasan(d, 'TIDAK_LOLOS', 'BERKAS_TIDAK_LENGKAP'), 'Berkas tidak lengkap atau tidak sesuai syarat');
  sama('nonaktif hilang dari pilihan', pilihanAlasan(d, 'TIDAK_LOLOS').map((a) => a.kode), ['TEKNIS_BELUM_SESUAI', 'BERKAS_TIDAK_LENGKAP', 'TIDAK_HADIR_INTERVIEW', 'TIDAK_SESUAI_BUDAYA']);
  sama('… kecuali yang sedang terpilih', pilihanAlasan(d, 'TIDAK_LOLOS', 'PERNAH_MENDAFTAR').length, 5);
  sama('nonaktif: baris lama tetap tampil label', labelAlasan(d, 'TIDAK_LOLOS', 'PERNAH_MENDAFTAR'), 'Pernah mendaftar dan belum sesuai kebutuhan');
  benar('nonaktif ditolak sebagai pilihan baru (server)', periksaPilihAlasan(d, 'TIDAK_LOLOS', 'PERNAH_MENDAFTAR', null) !== null);
  benar('alasan baru catatan wajib: tanpa catatan ditolak', periksaPilihAlasan(d, 'TIDAK_LOLOS', 'TIDAK_SESUAI_BUDAYA', '  ') !== null);
  benar('… dengan catatan sah', periksaPilihAlasan(d, 'TIDAK_LOLOS', 'TIDAK_SESUAI_BUDAYA', 'ok') === null);
  benar('kode karangan ditolak', periksaPilihAlasan(d, 'TIDAK_LOLOS', 'KARANGAN', 'x') !== null);
  sama('kode tak dikenal tampil mentah', labelAlasan(d, 'TIDAK_LOLOS', 'LAMA_DIBUANG'), 'LAMA_DIBUANG');
  sama('menolak tawaran: hanya label (catatan/aktif diabaikan)', [d.TOLAK_TAWARAN[0].label, d.TOLAK_TAWARAN[0].aktif, d.TOLAK_TAWARAN[0].catatanWajib], ['Gaji kurang', true, false]);
  sama('chip: label pendek alasan baru', labelGolongan(d, 'TIDAK_SESUAI_BUDAYA'), 'Budaya kerja');
  sama('chip urut: kode lalu Sesi dibatalkan lalu Tanpa', golonganUrut(d).slice(-3), ['TIDAK_SESUAI_BUDAYA', 'SESI_DIBATALKAN', 'TANPA']);
  // Kolom: bawaan ke enum lama (kode lama tetap terbaca), kode baru ke kolom teks baru.
  sama('kolom: kode bawaan → enum', kolomAlasanTidakLolos('PERNAH_MENDAFTAR'), { alasanTidakLolos: 'PERNAH_MENDAFTAR', alasanTidakLolosKode: null });
  sama('kolom: kode baru → kolom teks', kolomAlasanTidakLolos('TIDAK_SESUAI_BUDAYA'), { alasanTidakLolos: null, alasanTidakLolosKode: 'TIDAK_SESUAI_BUDAYA' });
  sama('baca: kolom baru dulu, lalu enum', [kodeTidakLolos({ alasanTidakLolos: 'PERNAH_MENDAFTAR', alasanTidakLolosKode: null }), kodeTidakLolos({ alasanTidakLolos: null, alasanTidakLolosKode: 'X' })], ['PERNAH_MENDAFTAR', 'X']);
  sama('kode baru dibuat aplikasi dari tulisan', kodeBaru('Tidak sesuai budaya kerja', []), 'TIDAK_SESUAI_BUDAYA_KERJA');
  sama('kode baru tidak bentrok dengan enum/kode ada', [kodeBaru('Berkas tidak lengkap', []), kodeBaru('X', ['X'])], ['BERKAS_TIDAK_LENGKAP_2', 'X_2']);
  sama('ringkasan Ubah = kalimat mockup', ringkasUbahAlasan('Berkas tidak lengkap', 'Berkas tidak lengkap atau tidak sesuai syarat', 4), '"Berkas tidak lengkap" → "Berkas tidak lengkap atau tidak sesuai syarat". 4 lamaran lama ikut tampil dengan label baru.');
  benar('isian: label pendek wajib untuk Tidak lolos', !periksaIsianAlasan('TIDAK_LOLOS', { label: 'A', labelPendek: ' ', catatanWajib: false }, [], null).ok);
  benar('isian: label kembar ditolak', !periksaIsianAlasan('MUNDUR', { label: 'lainnya', labelPendek: '', catatanWajib: false }, bawaan.MUNDUR, null).ok);
}

// Putaran 5 A — Tidak lolos: alasan bercatatan wajib tanpa catatan MEMATIKAN Periksa.
{
  const k = (p: Partial<Parameters<typeof kurangTidakLolos>[0]>) =>
    kurangTidakLolos({ belumDipetakan: 0, tanpaAlasan: 0, perluCatatan: false, catatan: '', ...p });
  sama('tidak lolos: lengkap → tombol hidup', k({}), null);
  sama('tidak lolos: catatan wajib kosong → CATATAN', k({ perluCatatan: true, catatan: '  ' }), 'CATATAN');
  sama('tidak lolos: catatan wajib terisi → hidup', k({ perluCatatan: true, catatan: 'ada' }), null);
  sama('tidak lolos: urutan posisi → alasan → catatan', [k({ belumDipetakan: 1, tanpaAlasan: 1, perluCatatan: true }), k({ tanpaAlasan: 1, perluCatatan: true })], ['POSISI', 'ALASAN']);
  const jk = readFileSync('src/app/hrd/_ui/JendelaKeluar.tsx', 'utf8');
  benar('JendelaKeluar: sebabMati membaca kurangTidakLolos (cabang CATATAN)', /kurang === 'CATATAN'/.test(jk) && /kurangTidakLolos\(/.test(jk));
}
console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
