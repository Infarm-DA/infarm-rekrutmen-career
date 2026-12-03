/**
 * `npm run cek:durasi` — aturan waktu per tahap (M2b, 24 Oktober 2026), TANPA
 * database. Menguji `kalender-kerja.ts` (jam kerja, akhir pekan, hari libur)
 * dan `durasi-tahap.ts` (pemasangan selang dari riwayat).
 */
import {
  hariKerja,
  jamKerjaAntara,
  jamKalenderAntara,
  KALENDER_BAWAAN,
  BATAS_DIAM,
  tahunTanpaLibur,
} from '../src/lib/kalender-kerja';
import {
  persentil,
  ringkasWaktu,
  selangLamaran,
  sesiTesTeknisSaja,
  statistik,
  tulisDurasi,
  type BarisRiwayat,
} from '../src/lib/durasi-tahap';
import { dataUji, emailTerusanHrd } from '../src/lib/data-uji';
import { tulisJamKerja } from '../src/lib/laporan-lama-proses';
import { DAFTAR_LIBUR_BERKAS, hariKerja as hariKerjaK, kalenderDariDaftar } from '../src/lib/kalender-kerja';
import {
  dihitungLibur,
  periksaIsianLibur,
  peringatanJadwalLibur,
  ringkasanIsianLibur,
  sebutanSumber,
  tahunPengingat,
  tanggalSah,
  type BarisLibur,
} from '../src/lib/hari-libur';
import { hariKerjaSesudah, tanggalCepat } from '../src/lib/tanggal-cepat';
import { readFileSync } from 'node:fs';
import { BAWAAN } from '../src/lib/pengaturan-aturan';

let lolos = 0;
let gagal = 0;
function sama(judul: string, dapat: unknown, harusnya: unknown) {
  if (JSON.stringify(dapat) === JSON.stringify(harusnya)) {
    lolos++;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal++;
    console.log(`  ✗ ${judul}\n      harusnya ${JSON.stringify(harusnya)}, dapat ${JSON.stringify(dapat)}`);
  }
}
const wib = (s: string) => new Date(`${s}:00.000+07:00`);
const r = (keadaan: string, asal: string | null, tujuan: string | null, jam: string, jadwal?: string): BarisRiwayat => ({
  keadaan,
  tahapAsal: asal,
  tahapTujuan: tujuan,
  terjadiPada: wib(jam),
  jadwalPada: jadwal ? wib(jadwal) : null,
});
const SEKARANG = wib('2026-11-30T12:00');
const satu = (baris: BarisRiwayat[], kunci: string) => selangLamaran(baris, SEKARANG).selang.find((s) => s.kunci === kunci);

console.log('Jam kerja (Senin–Jumat 08.00–17.00 WIB, istirahat 12.00–13.00 tidak dihitung, di luar libur):');
// Jumat 30 Okt 2026 16.00 → Senin 2 Nov 2026 10.00 = 1 jam (Jum) + 2 jam (Sen).
sama('akhir pekan dilewati', jamKerjaAntara(wib('2026-10-30T16:00'), wib('2026-11-02T10:00')), 3);
// Review HRD 1 Desember 2026 (#7): istirahat 12.00–13.00 tidak dihitung → 8 jam.
sama('satu hari kerja penuh = 8 jam (istirahat tidak dihitung)', jamKerjaAntara(wib('2026-11-03T07:00'), wib('2026-11-03T18:00')), 8);
sama('istirahat saja = 0', jamKerjaAntara(wib('2026-11-03T12:00'), wib('2026-11-03T13:00')), 0);
sama('melewati istirahat: 11.30 → 13.30 = 1 jam', jamKerjaAntara(wib('2026-11-03T11:30'), wib('2026-11-03T13:30')), 1);
// Melewati malam: Selasa 16.00 → Rabu 09.00 = 1 + 1.
sama('melewati malam: 16.00 → besok 09.00 = 2 jam', jamKerjaAntara(wib('2026-11-03T16:00'), wib('2026-11-04T09:00')), 2);
// Melewati akhir pekan: Jumat 15.00 → Senin 14.00 = 2 + (4 + 1).
sama('melewati akhir pekan: Jum 15.00 → Sen 14.00 = 7 jam', jamKerjaAntara(wib('2026-11-06T15:00'), wib('2026-11-09T14:00')), 7);
sama('di luar jam kerja = 0', jamKerjaAntara(wib('2026-11-03T18:00'), wib('2026-11-04T07:30')), 0);
// 24 Des 2026 (cuti bersama) & 25 Des (Natal): Rabu 23 Des 16.00 → Senin 28 Des 09.00 = 1 + 1.
sama('cuti bersama & hari libur dilewati', jamKerjaAntara(wib('2026-12-23T16:00'), wib('2026-12-28T09:00')), 2);
sama('17 Agustus bukan hari kerja', hariKerja('2026-08-17'), false);
sama('jam terbalik → 0, bukan negatif', jamKerjaAntara(wib('2026-11-04T10:00'), wib('2026-11-03T10:00')), 0);
sama('jam kalender', jamKalenderAntara(wib('2026-11-01T00:00'), wib('2026-11-02T06:00')), 30);
sama('tahun tanpa daftar libur disebut', tahunTanpaLibur(wib('2027-12-30T00:00'), wib('2028-01-02T00:00')), ['2028']);
sama('batas diam K-E', BATAS_DIAM, { inbox: 3, prescreeningWa: 3, psikotesBelumMulai: 2, hasilMenungguKeputusan: 2 });
sama('jam kerja 08.00–17.00', [KALENDER_BAWAAN.mulaiMenit, KALENDER_BAWAAN.selesaiMenit], [480, 1020]);

console.log('\nSelang dari riwayat:');
{
  // Psikotes lengkap; link diganti di tengah → dihitung dari link_terbit PERTAMA.
  const b = [
    r('lolos_cv', 'BELUM_SCREENING', 'PSIKOTES', '2026-11-02T09:00'),
    r('link_terbit', 'PSIKOTES', 'PSIKOTES', '2026-11-02T11:00'),
    r('link_diganti', 'PSIKOTES', 'PSIKOTES', '2026-11-03T09:00'),
    r('mulai', 'PSIKOTES', 'PSIKOTES', '2026-11-04T11:00'),
    r('selesai', 'PSIKOTES', 'PSIKOTES', '2026-11-04T12:00'),
    r('diputuskan', 'PSIKOTES', 'INTERVIEW', '2026-11-05T10:00'),
  ];
  sama('masuk → link terbit (HRD, jam kerja)', satu(b, 'PSIKOTES_TERBIT')?.jam, 2);
  sama('link diganti tidak memulai selang baru (dari link pertama)', satu(b, 'PSIKOTES_MULAI')?.jam, 48);
  sama('mulai → selesai (kalender)', satu(b, 'PSIKOTES_SELESAI')?.jam, 1);
  sama('selesai → ditinjau (HRD, jam kerja; Rabu 13.00–17.00 = 4 jam + Kamis 08.00–10.00 = 2 jam)', satu(b, 'PSIKOTES_TINJAU')?.jam, 6);
  sama('tahap yang DILEWATI tidak punya selang (bukan nol)', satu(b, 'TEKNIS_TERBIT'), undefined);
  sama('bagian Lolos CV tidak ada → tidak ada', satu(b, 'LOLOSCV_KIRIM'), undefined);
}
{
  // Cadangan lalu kembali: waktu di Cadangan bukan waktu tahap mana pun.
  const b = [
    r('selesai', 'PSIKOTES', 'PSIKOTES', '2026-11-02T09:00'),
    r('cadangan', 'PSIKOTES', 'CADANGAN', '2026-11-02T10:00'),
    r('batal_cadangan', 'CADANGAN', 'PSIKOTES', '2026-11-04T10:00'),
    r('diputuskan', 'PSIKOTES', 'INTERVIEW', '2026-11-04T12:00'),
  ];
  // Pencocok keputusan memuat 'cadangan', jadi selangnya berakhir saat masuk Cadangan (1 jam).
  sama('cadangan = keputusan; selang berakhir saat masuk Cadangan', satu(b, 'PSIKOTES_TINJAU')?.jam, 1);
  const b2 = [
    r('link_terbit', 'PSIKOTES', 'PSIKOTES', '2026-11-02T09:00'),
    r('cadangan', 'PSIKOTES', 'CADANGAN', '2026-11-02T10:00'),
    r('batal_cadangan', 'CADANGAN', 'PSIKOTES', '2026-11-03T10:00'),
    r('mulai', 'PSIKOTES', 'PSIKOTES', '2026-11-03T12:00'),
  ];
  sama('waktu di Cadangan dipotong dari selang yang melingkupinya', satu(b2, 'PSIKOTES_MULAI')?.jam, 3);
}
{
  // Keluar di tengah tahap: link terbit lalu mundur → bagian belum selesai, tidak dihitung.
  const b = [
    r('link_terbit', 'PSIKOTES', 'PSIKOTES', '2026-11-02T09:00'),
    r('mundur', 'PSIKOTES', 'MENGUNDURKAN_DIRI', '2026-11-03T09:00'),
  ];
  const h = selangLamaran(b, SEKARANG);
  sama('keluar di tengah tahap: tanpa selang', h.selang.length, 0);
  sama('… bagiannya tercatat masih berjalan (untuk perjalanan)', h.berjalan.map((x) => x.kunci), ['PSIKOTES_MULAI']);
}
{
  // Baris perkiraan bercampur aksi, urutan masukan acak → diurutkan terjadi_pada.
  const b = [
    r('lolos_cv', 'BELUM_SCREENING', null, '2026-11-03T09:00'),
    r('diterima', null, 'BELUM_SCREENING', '2026-11-02T09:00'),
  ];
  sama('perkiraan (tujuan kosong) + aksi, diurutkan terjadi_pada', satu(b, 'INBOX_KEPUTUSAN')?.jam, 8);
}
{
  // Jam terbalik: jadwal interview dicatat mundur — dilaporkan, tidak dihitung.
  const b = [
    r('dijadwalkan', 'INTERVIEW', 'INTERVIEW', '2026-11-05T09:00', '2026-11-04T09:00'),
  ];
  const h = selangLamaran(b, SEKARANG);
  sama('jam terbalik dilaporkan', h.terbalik.map((x) => x.kunci), ['INTERVIEW_TUNGGU']);
  sama('… dan tidak jadi selang negatif', h.selang.filter((s) => s.jam < 0).length, 0);
}
{
  // Prescreening WA: tanpa jam jawaban → bercampur; dengan jam jawaban → dipisah.
  const tanpa = [
    r('wa_dibuka', 'LOLOS_CV', 'LOLOS_CV', '2026-11-02T09:00'),
    r('diputuskan', 'LOLOS_CV', 'PSIKOTES', '2026-11-03T09:00'),
  ];
  sama('WA tanpa jam jawaban → bercampur', satu(tanpa, 'LOLOSCV_BERCAMPUR')?.pihak, 'BERCAMPUR');
  const dengan = [...tanpa, r('menjawab', 'LOLOS_CV', 'LOLOS_CV', '2026-11-02T08:57')];
  sama('jam jawaban (≤5 menit sebelum WA dibuka) diterima', satu(dengan, 'LOLOSCV_JAWAB')?.jam !== undefined, true);
  sama('… dan bagian bercampur hilang', satu(dengan, 'LOLOSCV_BERCAMPUR'), undefined);
}
{
  // Interview dijadwal ulang → hari interview = jadwal TERAKHIR.
  const b = [
    r('diputuskan', 'PSIKOTES', 'INTERVIEW', '2026-11-02T09:00'),
    r('dijadwalkan', 'INTERVIEW', 'INTERVIEW', '2026-11-02T10:00', '2026-11-05T10:00'),
    r('dijadwalkan', 'INTERVIEW', 'INTERVIEW', '2026-11-03T10:00', '2026-11-06T10:00'),
    r('diputuskan', 'HASIL_INTERVIEW', 'OFFERING', '2026-11-06T15:00'),
  ];
  sama('dijadwalkan → hari interview (jadwal terakhir)', satu(b, 'INTERVIEW_TUNGGU')?.jam, 96);
  sama('interview → hasil (HRD)', satu(b, 'INTERVIEW_PUTUS')?.jam, 4);
}

console.log('\nRingkasan & tampilan:');
sama('persentil = percentile_cont', [persentil([1, 2, 3, 4], 0.5), persentil([1, 2, 3, 4, 5], 0.9)], [2.5, 4.6]);
sama('n < 5 → data belum cukup', statistik([1, 2, 3, 4]).median, null);
sama('jam kalender < 24 → jam', tulisDurasi(6, 'KANDIDAT'), '6 jam');
sama('kalender ≥ 24 → hari, koma', tulisDurasi(36, 'KANDIDAT'), '1,5 hari');
sama('HRD ≥ 8 jam kerja → hari kerja', tulisDurasi(12, 'HRD'), '1,5 hari kerja');
{
  const h = selangLamaran(
    [r('diterima', null, 'BELUM_SCREENING', '2026-11-02T09:00'), r('lolos_cv', 'BELUM_SCREENING', 'LOLOS_CV', '2026-11-02T12:00')],
    SEKARANG,
  );
  const dalam = ringkasWaktu([h, h, h, h, h], wib('2026-11-01T00:00'), SEKARANG).find((t) => t.tahap === 'BELUM_SCREENING');
  sama('ringkas: selang dalam periode terhitung', dalam?.hrd.median, 3);
  const luar = ringkasWaktu([h, h, h, h, h], wib('2026-11-10T00:00'), SEKARANG).find((t) => t.tahap === 'BELUM_SCREENING');
  sama('ringkas: selang selesai sebelum periode tidak terhitung', luar?.hrd.n, 0);
}

console.log('\nAlur gabung psikotes & tes teknis (9i Tahap 10):');
{
  // Gabung (psikotes + tes teknis): `selesai` ditulis saat KEDUANYA selesai, tab tetap PSIKOTES.
  const gabung = [
    r('link_terbit', 'PSIKOTES', 'PSIKOTES', '2026-11-02T09:00'),
    r('mulai', 'PSIKOTES', 'PSIKOTES', '2026-11-02T10:00'),
    r('selesai', 'PSIKOTES', 'PSIKOTES', '2026-11-03T10:00'),
    r('diputuskan', 'PSIKOTES', 'INTERVIEW', '2026-11-04T10:00'),
  ];
  const g = selangLamaran(gabung, SEKARANG);
  sama('gabung: satu tahap PSIKOTES, tanpa bagian Tes teknis lama', [...new Set(g.selang.map((x) => x.tahap))], ['PSIKOTES']);
  sama('gabung: mulai → semua selesai (psikotes + tes teknis) = 24 jam', g.selang.find((x) => x.kunci === 'PSIKOTES_SELESAI')?.jam, 24);
  sama('gabung: tahap Psikotes tidak menyisakan yang berjalan', g.berjalan.filter((x) => x.tahap === 'PSIKOTES').map((x) => x.kunci), []);

  // Lowongan TES TEKNIS SAJA: tidak pernah ada baris `mulai`.
  const teknis = [
    r('link_terbit', 'PSIKOTES', 'PSIKOTES', '2026-11-02T09:00'),
    r('selesai', 'PSIKOTES', 'PSIKOTES', '2026-11-03T09:00'),
    r('diputuskan', 'PSIKOTES', 'INTERVIEW', '2026-11-04T09:00'),
  ];
  const t = selangLamaran(teknis, SEKARANG, undefined, { tesTeknisSaja: true });
  sama('tes teknis saja: link terbit → tes teknis dikirim = 24 jam', t.selang.find((x) => x.kunci === 'PSIKOTES_TEKNIS_SAJA')?.jam, 24);
  sama('tes teknis saja: tidak tertinggal "menunggu mulai" selamanya', t.berjalan.filter((x) => x.tahap === 'PSIKOTES').map((x) => x.kunci), []);
  // Tanpa penanda sesi (data lama) baris yang sama dibaca dengan aturan lama — tidak bergeser.
  const lama = selangLamaran(teknis, SEKARANG);
  sama('data lama: aturan lama apa adanya (tanpa bagian tes-teknis-saja)', lama.selang.some((x) => x.kunci === 'PSIKOTES_TEKNIS_SAJA'), false);

  sama('sesi tes teknis saja = gabung tanpa tes', sesiTesTeknisSaja({ alur: 'GABUNG', jumlahTes: 0 }), true);
  sama('sesi gabung dengan psikotes bukan tes teknis saja', sesiTesTeknisSaja({ alur: 'GABUNG', jumlahTes: 2 }), false);
  sama('sesi alur lama tanpa tes (interview langsung) bukan tes teknis saja', sesiTesTeknisSaja({ alur: null, jumlahTes: 0 }), false);
  sama('tanpa sesi bukan tes teknis saja', sesiTesTeknisSaja(null), false);
}

console.log('\nData uji (K-F):');
sama('hrd@infarm.co.id = pelamar sungguhan', dataUji({ nama: 'Christo', email: 'hrd@infarm.co.id', lowongan: null }), false);
sama('… dan dikenali sebagai CV terusan', emailTerusanHrd(' HRD@infarm.co.id '), true);
sama('alamat infarm lain tetap data uji', dataUji({ nama: 'Tim', email: 'dataanalyst@infarm.co.id', lowongan: null }), true);
sama('nama Uji … data uji', dataUji({ nama: 'Uji Coba', email: 'a@b.com', lowongan: null }), true);

console.log('\nLaporan lama proses dalam jam kerja (review HRD #7):');
sama('di bawah 1 jam → kurang dari 1 jam kerja', tulisJamKerja(0.5, BAWAAN.JAM_KERJA), 'kurang dari 1 jam kerja');
sama('0 jam → kurang dari 1 jam kerja', tulisJamKerja(0, BAWAAN.JAM_KERJA), 'kurang dari 1 jam kerja');
sama('3 jam', tulisJamKerja(3, BAWAAN.JAM_KERJA), '3 jam kerja');
sama('8 jam = 1 hari kerja', tulisJamKerja(8, BAWAAN.JAM_KERJA), '1 hari kerja');
sama('19 jam = 2 hari 3 jam kerja', tulisJamKerja(19, BAWAAN.JAM_KERJA), '2 hari 3 jam kerja');
sama('18,6 jam dibulatkan → 2 hari 3 jam kerja', tulisJamKerja(18.6, BAWAAN.JAM_KERJA), '2 hari 3 jam kerja');
// Kamis 16.00 → Senin 10.30 (melewati malam & akhir pekan) = 1 + 8 + 2,5 = 11,5.
sama('Kam 16.00 → Sen 10.30 = 11,5 jam kerja', jamKerjaAntara(wib('2026-11-05T16:00'), wib('2026-11-09T10:30')), 11.5);
sama('… tampil "1 hari 4 jam kerja"', tulisJamKerja(jamKerjaAntara(wib('2026-11-05T16:00'), wib('2026-11-09T10:30')), BAWAAN.JAM_KERJA), '1 hari 4 jam kerja');

console.log('\nHari libur dari database (fitur #8, 3 Desember 2026):');
// DB vs JSON: daftar berkas lewat jalur DATABASE (kalenderDariDaftar) = kalender berkas lama.
const dariDaftar = kalenderDariDaftar(DAFTAR_LIBUR_BERKAS);
sama('berkas → 51 baris (isi awal)', DAFTAR_LIBUR_BERKAS.length, 51);
sama('jalur daftar = jalur berkas: libur sama', [...dariDaftar.libur].sort(), [...KALENDER_BAWAAN.libur].sort());
sama('jalur daftar = jalur berkas: tahun sama', [...dariDaftar.tahun].sort(), [...KALENDER_BAWAAN.tahun].sort());
sama(
  'jalur daftar = jalur berkas: jam kerja 21–31 Des 2026 sama',
  jamKerjaAntara(wib('2026-12-21T08:00'), wib('2026-12-31T17:00'), dariDaftar),
  jamKerjaAntara(wib('2026-12-21T08:00'), wib('2026-12-31T17:00')),
);
sama('jam kerja tetap dari berkas (08–17, istirahat 12–13)', [dariDaftar.mulaiMenit, dariDaftar.selesaiMenit, dariDaftar.istirahat], [
  480,
  1020,
  { mulaiMenit: 720, selesaiMenit: 780 },
]);
sama('berkas cadangan masih punya 2026 & 2027', Object.keys(JSON.parse(readFileSync('prisma/data/kalender-kerja.json', 'utf8')).libur).sort(), [
  '2026',
  '2027',
]);
// kantor_masuk: cuti bersama 24 Des 2026 jadi hari kerja; nasional tidak terpengaruh.
const masuk: BarisLibur[] = DAFTAR_LIBUR_BERKAS.map((b) => (b.tanggal === '2026-12-24' ? { ...b, kantorMasuk: true } : b));
const kMasuk = kalenderDariDaftar(masuk);
sama('cuti bersama 24 Des 2026 = libur (bawaan)', hariKerjaK('2026-12-24', dariDaftar), false);
sama('… "Kantor tetap masuk" → hari kerja', hariKerjaK('2026-12-24', kMasuk), true);
sama('… tahunnya tetap terhitung punya daftar', kMasuk.tahun.has('2026'), true);
sama('… jam kerja 24 Des 08–17 = 8 jam', jamKerjaAntara(wib('2026-12-24T08:00'), wib('2026-12-24T17:00'), kMasuk), 8);
sama('kantor_masuk diabaikan untuk NASIONAL', dihitungLibur({ jenis: 'NASIONAL', kantorMasuk: true }), true);
const kKantor = kalenderDariDaftar([...DAFTAR_LIBUR_BERKAS, { tanggal: '2031-03-03', jenis: 'LIBUR_KANTOR', nama: null, kantorMasuk: false }]);
sama('libur kantor (Senin 3 Mar 2031) bukan hari kerja', hariKerjaK('2031-03-03', kKantor), false);
sama('daftar kosong: hanya akhir pekan', hariKerjaK('2026-12-25', kalenderDariDaftar([])), true);
// Chip & jadwal ulang melewati libur dari DAFTAR.
sama('hari kerja sesudah Rabu 23 Des 2026 = Senin 28 Des', hariKerjaSesudah('2026-12-23', 1, dariDaftar), ['2026-12-28']);
sama('… kalau 24 Des kantor masuk = Kamis 24 Des', hariKerjaSesudah('2026-12-23', 1, kMasuk), ['2026-12-24']);
sama('chip Selasa 22 Des: Besok lalu Senin 28', tanggalCepat(wib('2026-12-22T10:00'), 1, dariDaftar).map((c) => c.tanggal), ['2026-12-23', '2026-12-28']);
// Kotak kuning & kaki jendela (kalimat mockup).
const contoh: BarisLibur[] = [{ tanggal: '2027-08-17', jenis: 'NASIONAL', nama: 'Hari Kemerdekaan RI', kantorMasuk: false }];
sama('kotak kuning = kalimat mockup', peringatanJadwalLibur('2027-08-17', contoh), 'Sel, 17 Agu 2027 hari libur (Nasional · Hari Kemerdekaan RI). Jadwal tetap bisa disimpan.');
sama('kotak kuning tanpa nama', peringatanJadwalLibur('2026-12-25', DAFTAR_LIBUR_BERKAS), 'Jum, 25 Des 2026 hari libur (Nasional). Jadwal tetap bisa disimpan.');
sama('kotak kuning: kantor masuk = tanpa kotak', peringatanJadwalLibur('2026-12-24', masuk), null);
sama('kotak kuning: hari kerja = tanpa kotak', peringatanJadwalLibur('2026-12-22', DAFTAR_LIBUR_BERKAS), null);
sama(
  'kaki jendela = kalimat mockup',
  ringkasanIsianLibur({ tanggal: '2027-12-24', jenis: 'CUTI_BERSAMA', kantorMasuk: false, hariIni: '2026-12-03' }),
  'Jum, 24 Des 2027 jadi hari libur. Tombol cepat jadwal dan hitungan jam kerja melewati tanggal ini.',
);
sama(
  'kaki jendela: tanggal sudah lewat',
  ringkasanIsianLibur({ tanggal: '2026-01-01', jenis: 'NASIONAL', kantorMasuk: false, hariIni: '2026-12-03' }),
  'Kam, 1 Jan 2026 jadi hari libur. Tombol cepat jadwal dan hitungan jam kerja melewati tanggal ini. Angka waktu periode itu ikut berubah.',
);
sama(
  'kaki jendela: kantor tetap masuk',
  ringkasanIsianLibur({ tanggal: '2027-12-24', jenis: 'CUTI_BERSAMA', kantorMasuk: true, hariIni: '2026-12-03' }),
  'Jum, 24 Des 2027 tetap dihitung hari kerja (kantor masuk).',
);
sama('tanggal 2031-02-31 ditolak', tanggalSah('2031-02-31'), false);
sama('jenis karangan ditolak', periksaIsianLibur({ tanggal: '2031-01-02', jenis: 'X' }).ok, false);
const v = periksaIsianLibur({ tanggal: '2031-01-02', jenis: 'NASIONAL', kantorMasuk: true });
sama('kantorMasuk dipaksa false selain cuti bersama', v.ok && v.nilai.kantorMasuk, false);
sama('sumber isi awal = "SKB (isi awal)"', sebutanSumber({ asal: 'ISI_AWAL', sumber: 'SKB 3 Menteri 19 September 2025 — …' }), 'SKB (isi awal)');
sama('sumber admin kosong = "Ditambah admin"', sebutanSumber({ asal: 'ADMIN', sumber: null }), 'Ditambah admin');
sama('pengingat 2 Des 2026 (2027 ada) = tidak', tahunPengingat('2026-12-02', new Set(['2026', '2027'])), null);
sama('pengingat 5 Des 2027 (2028 belum) = 2028', tahunPengingat('2027-12-05', new Set(['2026', '2027'])), '2028');
sama('pengingat 10 Jan 2028 (2028 belum) = 2028', tahunPengingat('2028-01-10', new Set(['2027'])), '2028');
sama('pengingat Februari = tidak', tahunPengingat('2028-02-01', new Set([])), null);

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
