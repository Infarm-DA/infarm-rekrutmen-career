/**
 * ISI "Formulir Data Diri Kandidat" (26 November 2026, keputusan pemilik) —
 * daftar isian A–K pemilik, disusun PERSIS mockup F-01…F-10
 * (`formulir-data-diri-2026-11-26/mockup`): urutan, lebar, kotak pengelompok,
 * label pendek, tombol/kotak pilihan/centang, ringkasan Periksa ulang, dan
 * susunan layar HRD (baris gabungan, ringkasan kepala bagian, kartu pekerjaan).
 *
 * MURNI (tanpa database): dipakai `scripts/isi-formulir-data-diri.ts` untuk
 * menulis, dan `cek:screening` untuk memeriksa isinya tanpa menyambung ke mana pun.
 *
 * KODE TETAP (putaran akhir): setiap baris punya `tata.kode`, unik per formulir.
 * Ringkasan merujuk isian lewat kode, jadi HRD boleh mengganti bunyi label.
 * Kode yang tidak ditulis di sini diturunkan SEKALI dari label (`kodeDari()`) —
 * kalau label di berkas ini diganti, tulis kode lamanya terang-terangan supaya
 * tidak berubah.
 */

import type { BentukJawaban, PertanyaanDraf } from '../src/lib/screening';
import type { CaraSyarat } from '../src/lib/syarat-tampil';
import type { BarisRingkas, Rangkai, Tata } from '../src/lib/tata-isian';

export const JUDUL_FORMULIR = 'Formulir Data Diri Kandidat';
/** Judul lama dokumen yang SAMA — dikenali skrip supaya tidak membuat dokumen kedua (diganti 26 Nov 2026). */
export const JUDUL_LAMA = ['Formulir Data Diri Lengkap'];
export const NAMA_JENIS = 'Data Diri Kandidat';
/** Nama lama jenis yang SAMA — diganti namanya, bukan dibuatkan jenis kedua (26 Nov 2026). */
export const NAMA_JENIS_LAMA = ['Data diri lengkap'];

/** Teks pernyataan — persis kalimat pemilik. */
export const PERNYATAAN =
  'Data yang saya berikan berdasarkan kondisi dan keadaan saya yang sebenar-benarnya, tanpa rekayasa atau kebohongan. Apabila di kemudian hari ditemukan adanya ketidaksesuaian atau kebohongan dalam data yang saya berikan, saya bersedia menerima konsekuensi sesuai dengan peraturan dan ketentuan yang berlaku.';

const PENDIDIKAN = ['SD', 'SMP', 'SMA/SMK', 'D1', 'D2', 'D3', 'S1/D4', 'S2', 'S3', 'Lainnya'];
const JK = ['Laki-laki', 'Perempuan'];
const HUBUNGAN = ['Ayah', 'Ibu', 'Suami/istri', 'Saudara kandung', 'Anak', 'Kerabat lain', 'Teman'];
const TIDAK_MENIKAH = 'Belum menikah';

type Item = {
  label: string;
  bentuk: BentukJawaban;
  wajib?: boolean;
  pilihan?: string[];
  hint?: string;
  /** Kode tetap; kosong = diturunkan dari label. Juga kunci rujukan "tampil jika". */
  kode?: string;
  sub?: boolean;
  berulang?: number;
  jika?: { kode: string; cara?: CaraSyarat; nilai: string[] };
  tata?: Tata;
};

const SETENGAH = 'setengah' as const;
const SEPERTIGA = 'sepertiga' as const;
const PENUH = 'penuh' as const;

const J = (label: string, kode: string, tata?: Tata): Item => ({ label, bentuk: 'JUDUL_BAGIAN', kode, tata });
const S = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'JUDUL_BAGIAN', sub: true, ...o });
const B = (label: string, kode: string, maks: number, o: Partial<Item> = {}): Item => ({ label, bentuk: 'JUDUL_BAGIAN', sub: true, berulang: maks, kode, ...o });
const T = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'TEKS_SINGKAT', wajib: true, ...o });
const TP = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'TEKS_PANJANG', wajib: true, ...o });
const A = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'ANGKA', wajib: true, ...o });
const PS = (label: string, pilihan: string[], o: Partial<Item> = {}): Item => ({ label, bentuk: 'PILIHAN_SATU', wajib: true, pilihan, ...o });
const YT = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'YA_TIDAK', wajib: true, ...o });
const BT = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'BULAN_TAHUN', wajib: true, ...o });
const O = { wajib: false } as const;
const jikaYa = (kode: string) => ({ jika: { kode, nilai: ['YA'] } });
const r = (label: string, bagian: string[], pisah?: string, kosong?: string, sensitif?: boolean): BarisRingkas => ({ label, bagian, pisah, kosong, sensitif });
const rk = (bagian: string[], pisah?: string, kosong?: string): Rangkai => ({ bagian, pisah, kosong });
/** HRD: sub-judul & tempat kartu kelompok berulang (mockup M-01). */
const sub = (label: string): BarisRingkas => ({ label, bagian: [], sub: true });
const kel = (label: string, kode: string, kosong?: string): BarisRingkas => ({ label, bagian: [], kelompok: kode, kosong });
const TD = 'tidak diisi';

/** Enam isian alamat (KTP / domisili). */
const alamat = (awalan: string, k: string) => [
  TP(`${awalan} — jalan, nomor rumah`, { kode: `${k}_jalan`, tata: { labelPendek: 'Alamat (jalan, nomor rumah)' } }),
  T(`${awalan} — RT / RW`, { kode: `${k}_rt_rw`, tata: { labelPendek: 'RT / RW', lebar: SEPERTIGA } }),
  T(`${awalan} — kelurahan / desa`, { kode: `${k}_kelurahan`, tata: { labelPendek: 'Kelurahan / desa', lebar: SEPERTIGA } }),
  T(`${awalan} — kecamatan`, { kode: `${k}_kecamatan`, tata: { labelPendek: 'Kecamatan', lebar: SEPERTIGA } }),
  T(`${awalan} — kota / kabupaten, provinsi`, { kode: `${k}_kota`, tata: { labelPendek: 'Kota / kabupaten, provinsi', lebar: SETENGAH } }),
  A(`${awalan} — kode pos`, { ...O, kode: `${k}_kode_pos`, tata: { labelPendek: 'Kode pos', lebar: SETENGAH } }),
];
const bagianAlamat = (k: string) => [`{${k}_jalan}`, `RT {${k}_rt_rw}`, `{${k}_kelurahan}`, `{${k}_kecamatan}`, `{${k}_kota}`, `{${k}_kode_pos}`];

/** Orang tua / pasangan: kotak berjudul, Nama | Usia, Pendidikan terakhir | Pekerjaan. */
const orang = (kotak: string, awalan: string, k: string, usia: Item, muncul = false) => {
  const m = muncul || undefined;
  return [
    T(`${awalan} — nama`, { kode: `${k}_nama`, tata: { kotak, kotakMuncul: m, labelPendek: 'Nama', lebar: SETENGAH } }),
    { ...usia, label: `${awalan} — usia`, kode: `${k}_usia`, tata: { ...usia.tata, kotak, kotakMuncul: m, labelPendek: 'Usia', lebar: SETENGAH } },
    PS(`${awalan} — pendidikan terakhir`, PENDIDIKAN, { kode: `${k}_pendidikan`, tata: { kotak, kotakMuncul: m, labelPendek: 'Pendidikan terakhir', lebar: SETENGAH, tampil: 'pilihan' } }),
    T(`${awalan} — pekerjaan`, { kode: `${k}_pekerjaan`, tata: { kotak, kotakMuncul: m, labelPendek: 'Pekerjaan', lebar: SETENGAH } }),
  ];
};
const barisOrang = (label: string, k: string) => r(label, [`{${k}_nama}`, `{${k}_usia} th`, `{${k}_pendidikan}`, `{${k}_pekerjaan}`], ' · ');

const kontak = (n: 1 | 2) => {
  const kotak = `Kontak ${n}`;
  const o = n === 2 ? { wajib: false } : {};
  const kc = n === 2 ? 'opsional' : undefined;
  return [
    T(`Kontak darurat ${n} — nama`, { ...o, kode: `kd${n}_nama`, tata: { kotak, kotakCatatan: kc, labelPendek: 'Nama', lebar: SEPERTIGA } }),
    PS(`Kontak darurat ${n} — hubungan`, HUBUNGAN, { ...o, kode: `kd${n}_hubungan`, tata: { kotak, kotakCatatan: kc, labelPendek: 'Hubungan', lebar: SEPERTIGA, tampil: 'pilihan' } }),
    { label: `Kontak darurat ${n} — No. HP`, bentuk: 'TELEPON' as const, wajib: n === 1, kode: `kd${n}_hp`, tata: { kotak, kotakCatatan: kc, labelPendek: 'No. HP', lebar: SEPERTIGA } },
  ];
};
const barisKontak = (n: 1 | 2) => r(`Kontak darurat ${n}`, [`{kd${n}_nama} ({kd${n}_hubungan|kecil})`, `{kd${n}_hp}`], ' · ');

const ITEM: Item[] = [
  // ---------------------------------------------------------------- 1 · F-01
  J('Data pribadi', 'langkah_data_pribadi', {
    ringkas: [
      r('Nama', ['{#nama}', '({nama_panggilan})'], ' '),
      r('Lahir', ['{tempat_lahir}', '{tanggal_lahir}'], ', '),
      r('HP / email', ['{#telepon}', '{#email}']),
      r('Nomor KTP', ['{nik}']),
      r('Status', ['{status_nikah}', '{agama}']),
    ],
    hrdTerbuka: true,
    hrdBaris: [
      r('Nama lengkap / panggilan', ['{#nama}', '{nama_panggilan}'], ' / '),
      r('Tempat, tanggal lahir', ['{tempat_lahir}', '{tanggal_lahir} ({usia:tanggal_lahir} th)'], ', '),
      r('Jenis kelamin', ['{jenis_kelamin}']),
      r('Kewarganegaraan · suku', ['{kewarganegaraan}', '{suku}'], ' · '),
      r('Tinggi / berat', ['{tinggi_badan} cm', '{berat_badan} kg'], ' / '),
      r('No. HP / WhatsApp', ['{#telepon}']),
      r('Email', ['{#email}']),
      r('Status pernikahan', ['{status_nikah}']),
      r('Agama · gol. darah', ['{agama}', '{agama_lain}', '{golongan_darah}'], ' · '),
      r('Nomor KTP', ['{nik}'], undefined, '— kosong', true),
      r('Kacamata', ['{kacamata}', '({ukuran_kacamata})'], ' '),
      r('Rekening BCA', ['{rekening_bca}'], undefined, TD, true),
    ],
  }),
  T('Nama panggilan', { kode: 'nama_panggilan', tata: { lebar: SETENGAH, bakuSebelum: ['nama'] } }),
  T('Tempat lahir', { kode: 'tempat_lahir', tata: { lebar: SETENGAH } }),
  { label: 'Tanggal lahir', bentuk: 'TANGGAL', wajib: true, kode: 'tanggal_lahir', tata: { lebar: SETENGAH, dariTes: 'birthDate', bakuSesudah: ['telepon', 'email'] } },
  S('Keterangan pribadi'),
  PS('Jenis kelamin', JK, { kode: 'jenis_kelamin', tata: { lebar: SETENGAH, tampil: 'tombol', dariTes: 'gender' } }),
  PS('Kewarganegaraan', ['WNI', 'WNA'], { kode: 'kewarganegaraan', tata: { lebar: SETENGAH, tampil: 'tombol' } }),
  T('Suku', { ...O, kode: 'suku', tata: { lebar: SEPERTIGA } }),
  A('Tinggi badan (cm)', { kode: 'tinggi_badan', tata: { lebar: SEPERTIGA } }),
  A('Berat badan (kg)', { kode: 'berat_badan', tata: { lebar: SEPERTIGA } }),
  PS('Status pernikahan', [TIDAK_MENIKAH, 'Menikah', 'Cerai hidup', 'Cerai mati'], { kode: 'status_nikah', tata: { lebar: SEPERTIGA, tampil: 'pilihan' } }),
  PS('Agama / kepercayaan', ['Islam', 'Kristen Protestan', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Lainnya'], { kode: 'agama', tata: { lebar: SEPERTIGA, tampil: 'pilihan' } }),
  PS('Golongan darah', ['A', 'B', 'AB', 'O', 'Tidak tahu'], { ...O, kode: 'golongan_darah', tata: { lebar: SEPERTIGA, tampil: 'pilihan' } }),
  T('Sebutkan agama / kepercayaan', { kode: 'agama_lain', jika: { kode: 'agama', nilai: ['Lainnya'] } }),
  T('Nomor KTP (NIK)', { kode: 'nik', tata: { lebar: PENUH, format: 'ktp', sensitif: true } }),
  PS('Kondisi kacamata', ['Tidak berkacamata', 'Minus', 'Silinder', 'Minus & silinder'], { kode: 'kacamata', tata: { tampil: 'tombol' } }),
  T('Ukuran kacamata (bila ingat)', {
    ...O,
    kode: 'ukuran_kacamata',
    jika: { kode: 'kacamata', cara: 'TIDAK_SAMA', nilai: ['Tidak berkacamata'] },
    tata: { lebar: PENUH, labelPendek: 'Ukuran (bila ingat)' },
  }),
  T('Nomor rekening BCA', {
    ...O,
    kode: 'rekening_bca',
    hint: 'Boleh dikosongkan sekarang — hanya diperlukan bila Bapak/Ibu diterima bekerja.',
    tata: { lebar: PENUH, contoh: 'mis. 1234567890', sensitif: true },
  }),

  // ---------------------------------------------------------------- 2 · F-02
  J('Alamat', 'langkah_alamat', {
    ringkas: [r('KTP', bagianAlamat('ktp'), ', '), r('Domisili', bagianAlamat('dom'), ', ', 'Sama seperti KTP')],
    hrdRingkas: rk(['{jika:domisili_sama=YA:domisili = KTP}', '{jika:domisili_sama=TIDAK:domisili berbeda}']),
    hrdBaris: [r('Alamat KTP', bagianAlamat('ktp'), ', '), r('Domisili', bagianAlamat('dom'), ', ', 'Sama seperti KTP')],
  }),
  S('Alamat sesuai KTP', { hint: 'Tulis persis seperti di KTP.' }),
  ...alamat('Alamat KTP', 'ktp'),
  S('Alamat domisili (tempat tinggal sekarang)'),
  YT('Apakah alamat domisili sama dengan alamat KTP?', {
    kode: 'domisili_sama',
    hint: 'Hapus centang bila Bapak/Ibu sekarang tinggal di alamat lain.',
    tata: {
      tampil: 'centang',
      teksCentang: 'Sama seperti alamat KTP',
      nilaiCentang: 'YA',
      nilaiLepas: 'TIDAK',
      bawaan: 'YA',
      ringkasCentang: {
        judul: 'Domisili',
        tag: 'disalin dari KTP',
        bagian: bagianAlamat('ktp'),
        pisah: ', ',
        keterangan: 'Bila centang dihapus, enam isian alamat domisili muncul di sini dan diisi terpisah.',
      },
    },
  }),
  S('Alamat domisili', { jika: { kode: 'domisili_sama', nilai: ['TIDAK'] }, tata: { gayaJudul: 'kosong' } }),
  ...alamat('Alamat domisili', 'dom'),

  // ---------------------------------------------------------------- 3 · F-03
  J('Kontak darurat & keluarga', 'langkah_keluarga', {
    ringkas: [
      r('Kontak darurat', ['{kd1_nama} ({kd1_hubungan|kecil})', '{kd1_hp}']),
      r('Keluarga', ['Anak ke-{anak_ke} dari {jumlah_bersaudara}', '{n:saudara} saudara', 'pasangan: {pasangan_nama}']),
    ],
    hrdRingkas: rk(['{n:saudara} saudara', '{status_nikah|kecil}'], ' · '),
    hrdBaris: [
      barisKontak(1),
      { ...barisKontak(2), kosong: TD },
      r('Urutan dalam keluarga', ['Anak ke-{anak_ke} dari {jumlah_bersaudara} bersaudara']),
      sub('Orang tua'),
      barisOrang('Ayah', 'ayah'),
      barisOrang('Ibu', 'ibu'),
      sub('Saudara kandung'),
      kel('Saudara kandung', 'saudara', 'tidak ada'),
      sub('Pasangan & anak'),
      barisOrang('Suami / istri', 'pasangan'),
      kel('Anak', 'anak', 'belum ada'),
    ],
  }),
  S('Kontak darurat', { hint: 'Orang yang dapat kami hubungi dalam keadaan darurat atau penting — mohon bukan nomor Bapak/Ibu sendiri.' }),
  ...kontak(1),
  ...kontak(2),
  S('Susunan keluarga'),
  A('Anak ke-', { kode: 'anak_ke', tata: { lebar: SETENGAH, labelPendek: 'Urutan dalam keluarga' } }),
  A('Dari berapa bersaudara', { kode: 'jumlah_bersaudara', tata: { sebaris: { sebelum: 'Anak ke-', antara: 'dari' } } }),
  A('Jumlah saudara kandung', { kode: 'jumlah_saudara', hint: 'Tidak termasuk Bapak/Ibu sendiri', tata: { lebar: SETENGAH } }),
  ...orang('Ayah kandung', 'Ayah kandung', 'ayah', T('', { hint: 'Tulis "alm." bila sudah meninggal' })),
  ...orang('Ibu kandung', 'Ibu kandung', 'ibu', T('', { hint: 'Tulis "alm." bila sudah meninggal' })),
  // Kartu mulai NOL (putaran akhir): anak tunggal = nol klik; kartu yang ditambah wajib lengkap.
  B('Saudara kandung', 'saudara', 5, { tata: { gayaJudul: 'label', namaBaris: 'Saudara', teksTambah: 'tidak', bolehKosong: true } }),
  T('Saudara — nama', { kode: 'saudara_nama', tata: { labelPendek: 'Nama', lebar: SETENGAH } }),
  PS('Saudara — jenis kelamin', JK, { kode: 'saudara_jk', tata: { labelPendek: 'Jenis kelamin', lebar: SETENGAH, tampil: 'tombol' } }),
  A('Saudara — usia', { kode: 'saudara_usia', tata: { labelPendek: 'Usia', lebar: SEPERTIGA } }),
  PS('Saudara — pendidikan', PENDIDIKAN, { kode: 'saudara_pendidikan', tata: { labelPendek: 'Pendidikan', lebar: SEPERTIGA, tampil: 'pilihan' } }),
  T('Saudara — pekerjaan', { kode: 'saudara_pekerjaan', tata: { labelPendek: 'Pekerjaan', lebar: SEPERTIGA } }),
  S('Pasangan & anak', {
    kode: 'pasangan_anak',
    jika: { kode: 'status_nikah', cara: 'TIDAK_SAMA', nilai: [TIDAK_MENIKAH] },
    tata: { labelSyarat: 'muncul karena status: {nilai}' },
  }),
  ...orang('Suami / istri', 'Suami / istri', 'pasangan', A(''), true),
  B('Anak kandung', 'anak', 3, {
    hint: 'Lewati bila belum memiliki anak.',
    jika: { kode: 'status_nikah', cara: 'TIDAK_SAMA', nilai: [TIDAK_MENIKAH] },
    tata: { gayaJudul: 'label', namaBaris: 'Anak', teksTambah: 'tidak', bolehKosong: true },
  }),
  T('Anak — nama', { kode: 'anak_nama', tata: { labelPendek: 'Nama', lebar: SETENGAH } }),
  PS('Anak — jenis kelamin', JK, { kode: 'anak_jk', tata: { labelPendek: 'Jenis kelamin', lebar: SETENGAH, tampil: 'tombol' } }),
  A('Anak — usia', { kode: 'anak_usia', tata: { labelPendek: 'Usia', lebar: SETENGAH } }),
  T('Anak — pendidikan / sekolah', { kode: 'anak_pendidikan', tata: { labelPendek: 'Pendidikan / sekolah', lebar: SETENGAH } }),

  // ---------------------------------------------------------------- 4 · F-04
  J('Pendidikan & pelatihan', 'langkah_pendidikan', {
    ringkas: [
      r('Pendidikan', ['{pendidikan_terakhir} {jurusan}', '{instansi_pendidikan} ({tahun_masuk}–{tahun_lulus})', 'IPK {ipk}'], ', '),
      r('Pelatihan', ['{n:pelatihan} pelatihan', 'bahasa {r1:bahasa:bahasa_nama} ({r1:bahasa:bahasa_tingkat|kecil})']),
    ],
    hrdRingkas: rk(['{pendidikan_terakhir}', '{n:pelatihan} pelatihan'], ' · '),
    hrdBaris: [
      r('Pendidikan terakhir', ['{pendidikan_terakhir} {jurusan}', '{instansi_pendidikan} ({tahun_masuk}–{tahun_lulus})', 'IPK {ipk}'], ', '),
      kel('Pelatihan', 'pelatihan', 'belum ada'),
      kel('Bahasa asing', 'bahasa', TD),
      r('Hobi', ['{hobi}'], undefined, TD),
      r('Organisasi', ['{organisasi}'], undefined, TD),
      r('Penghargaan', ['{penghargaan}'], undefined, TD),
    ],
  }),
  S('Pendidikan terakhir', { kode: 'sub_pendidikan' }),
  PS('Pendidikan terakhir', PENDIDIKAN, { kode: 'pendidikan_terakhir', tata: { labelPendek: 'Jenjang', lebar: SETENGAH, tampil: 'pilihan', dariTes: 'lastEducation' } }),
  T('Jurusan', { kode: 'jurusan', tata: { lebar: SETENGAH, dariTes: 'major' } }),
  T('Nama instansi pendidikan & kota', { kode: 'instansi_pendidikan', tata: { lebar: PENUH } }),
  A('Tahun masuk', { kode: 'tahun_masuk', tata: { lebar: SEPERTIGA, tampil: 'tahun' } }),
  A('Tahun lulus', { kode: 'tahun_lulus', tata: { lebar: SEPERTIGA, tampil: 'tahun' } }),
  T('Nilai akhir / IPK', { kode: 'ipk', tata: { lebar: SEPERTIGA } }),
  B('Pelatihan / training', 'pelatihan', 4, {
    hint: 'Pelatihan atau kursus yang pernah diikuti. Lewati bila belum ada.',
    tata: { namaBaris: 'Pelatihan', teksTambah: 'maks', bolehKosong: true },
  }),
  T('Judul pelatihan', { kode: 'pelatihan_judul', tata: { lebar: PENUH } }),
  T('Penyelenggara', { kode: 'pelatihan_penyelenggara', tata: { lebar: SETENGAH } }),
  BT('Waktu', { kode: 'pelatihan_waktu', tata: { lebar: SETENGAH } }),
  T('Durasi', { kode: 'pelatihan_durasi', tata: { lebar: SETENGAH } }),
  PS('Sumber biaya', ['Pribadi', 'Perusahaan', 'Gratis/beasiswa'], { kode: 'pelatihan_biaya', tata: { lebar: SETENGAH, tampil: 'tombol' } }),
  S('Informasi tambahan'),
  B('Bahasa asing yang dikuasai', 'bahasa', 5, {
    tata: { gayaJudul: 'kosong', namaBaris: 'Bahasa asing', tagBaris: 'opsional', teksTambah: 'tidak', barisAwal: true, kataTambah: 'bahasa' },
  }),
  T('Bahasa', { ...O, kode: 'bahasa_nama', tata: { lebar: SETENGAH } }),
  PS('Tingkat penguasaan', ['Dasar', 'Menengah', 'Lancar'], { ...O, kode: 'bahasa_tingkat', tata: { lebar: SETENGAH, tampil: 'tombol' } }),
  S('Informasi tambahan — lainnya', { tata: { gayaJudul: 'kosong' } }),
  T('Hobi', { ...O, kode: 'hobi', tata: { lebar: PENUH } }),
  TP('Pengalaman organisasi / aktivitas sosial', { ...O, kode: 'organisasi' }),
  TP('Penghargaan yang pernah diterima', { ...O, kode: 'penghargaan' }),

  // ---------------------------------------------------------------- 5 · F-05
  J('Riwayat pekerjaan', 'langkah_pekerjaan', {
    ringkas: [
      r('Pekerjaan', ['{n:pekerjaan} pekerjaan', 'terakhir {r1:pekerjaan:kerja_jabatan_akhir}, {r1:pekerjaan:kerja_perusahaan}'], ' · ', 'Belum pernah bekerja'),
      r('Gaji terakhir', ['{r1:pekerjaan:kerja_gaji}']),
    ],
    hrdTerbuka: true,
    hrdRingkas: rk(['{n:pekerjaan} pekerjaan'], ' · ', 'belum pernah bekerja'),
    hrdBaris: [kel('Pengalaman kerja', 'pekerjaan', 'Belum pernah bekerja')],
  }),
  S('Riwayat pekerjaan', { kode: 'sub_pekerjaan', hint: 'Mulai dari pekerjaan paling akhir, paling banyak 3.' }),
  YT('Apakah Bapak/Ibu pernah bekerja?', {
    kode: 'pernah_bekerja',
    hint: 'Centang untuk melewati langkah ini (mis. lulusan baru).',
    tata: { tampil: 'centang', teksCentang: 'Saya belum pernah bekerja', nilaiCentang: 'TIDAK', nilaiLepas: 'YA', bawaan: 'YA' },
  }),
  B('Pekerjaan', 'pekerjaan', 3, {
    jika: { kode: 'pernah_bekerja', nilai: ['YA'] },
    tata: {
      gayaJudul: 'kosong',
      namaBaris: 'Pekerjaan',
      catatanBaris1: 'paling akhir',
      teksTambah: 'sisa',
      ringkasBaris: r('Pekerjaan', ['{kerja_perusahaan}', '{kerja_jabatan_akhir}', '{kerja_mulai} – {kerja_berhenti}']),
      hrdJudulBaris: rk(['{kerja_perusahaan}', '{kerja_mulai|pendek} – {kerja_berhenti|pendek}', '{kerja_mulai|pendek} – {jika:kerja_masih=YA:sekarang}'], ' · '),
      hrdBaris: [
        r('Jabatan', ['{kerja_jabatan_awal} → {kerja_jabatan_akhir}']),
        r('Bidang · atasan', ['{kerja_bidang}', '{kerja_atasan}'], ' · '),
        r('Gaji terakhir', ['{kerja_gaji}', '{jika:kerja_slip=YA:bersedia tunjukkan slip}', '{jika:kerja_slip=TIDAK:tidak bersedia tunjukkan slip}'], ' · ', undefined, true),
        r('Bawahan', ['{kerja_jumlah_bawahan} orang ({kerja_posisi_bawahan|kecil})'], undefined, 'Tidak ada'),
        r('Tugas', ['{kerja_tugas}']),
        r('Alasan berhenti', ['{kerja_alasan_berhenti}']),
        r('Surat referensi', ['{kerja_referensi}']),
        r('Alamat · telepon', ['{kerja_alamat}', '{kerja_telepon}'], ' · '),
      ],
    },
  }),
  T('Nama instansi / perusahaan', { kode: 'kerja_perusahaan', tata: { lebar: SETENGAH } }),
  T('Bidang usaha', { kode: 'kerja_bidang', tata: { lebar: SETENGAH } }),
  TP('Alamat lengkap tempat kerja', { kode: 'kerja_alamat' }),
  T('Nomor telepon tempat kerja', { ...O, kode: 'kerja_telepon', tata: { lebar: SETENGAH } }),
  T('Nama atasan langsung', { kode: 'kerja_atasan', tata: { lebar: SETENGAH } }),
  BT('Mulai bekerja', { kode: 'kerja_mulai', tata: { lebar: SETENGAH } }),
  YT('Masih bekerja di sini?', {
    kode: 'kerja_masih',
    tata: { lebar: SETENGAH, tampil: 'centang', teksCentang: 'Masih bekerja di sini', nilaiCentang: 'YA', nilaiLepas: 'TIDAK', bawaan: 'TIDAK' },
  }),
  BT('Berhenti bekerja', { kode: 'kerja_berhenti', jika: { kode: 'kerja_masih', nilai: ['TIDAK'] }, tata: { lebar: SETENGAH } }),
  TP('Alasan berhenti', { kode: 'kerja_alasan_berhenti', jika: { kode: 'kerja_masih', nilai: ['TIDAK'] } }),
  T('Jabatan awal', { kode: 'kerja_jabatan_awal', tata: { lebar: SETENGAH } }),
  T('Jabatan terakhir', { kode: 'kerja_jabatan_akhir', tata: { lebar: SETENGAH } }),
  { label: 'Gaji terakhir (per bulan)', bentuk: 'RUPIAH', wajib: true, kode: 'kerja_gaji', tata: { lebar: PENUH, sensitif: true } },
  YT('Bersedia menunjukkan slip gaji terakhir?', { kode: 'kerja_slip', tata: { lebar: SETENGAH } }),
  YT('Memiliki surat referensi kerja?', { kode: 'kerja_referensi', tata: { lebar: SETENGAH } }),
  YT('Memiliki bawahan?', { kode: 'kerja_bawahan' }),
  A('Jumlah bawahan', { ...jikaYa('kerja_bawahan'), kode: 'kerja_jumlah_bawahan', tata: { lebar: SETENGAH } }),
  T('Posisi bawahan', { ...jikaYa('kerja_bawahan'), kode: 'kerja_posisi_bawahan', tata: { lebar: SETENGAH } }),
  TP('Tugas dan tanggung jawab', { kode: 'kerja_tugas' }),

  // ---------------------------------------------------------------- 6 · F-06
  J('Latar belakang', 'langkah_latar', { tandaiYa: true, hrdTerbuka: true, hrdTanpaSub: true, ringkas: [r('Dijawab "Ya"', ['{ya} dari {yt} pertanyaan'])] }),
  S('Latar belakang & kondisi saat ini', { hint: 'Jawaban "Ya" tidak berarti gugur. Kami hanya perlu mengetahui keadaannya.' }),
  YT('Pernah mengikuti seleksi di perusahaan ini sebelumnya?', { kode: 'seleksi_sebelumnya', tata: { labelHrd: 'Pernah seleksi di perusahaan ini' } }),
  YT('Sedang mengikuti seleksi di perusahaan lain?', { kode: 'seleksi_lain', tata: { labelHrd: 'Sedang seleksi di perusahaan lain' } }),
  TP('Mohon sebutkan perusahaannya', { kode: 'seleksi_lain_detail', ...jikaYa('seleksi_lain') }),
  YT('Masih terikat kontrak kerja?', { kode: 'kontrak', tata: { labelHrd: 'Terikat kontrak kerja' } }),
  TP('Jenis kontrak dan masa berlakunya', { kode: 'kontrak_detail', ...jikaYa('kontrak') }),
  YT('Memiliki pekerjaan sampingan / part-time?', { kode: 'sampingan', tata: { labelHrd: 'Pekerjaan sampingan' } }),
  YT('Memiliki teman atau keluarga yang bekerja di grup perusahaan ini?', { kode: 'kerabat', tata: { labelHrd: 'Teman/keluarga di grup' } }),
  TP('Mohon sebutkan nama dan posisinya', { kode: 'kerabat_detail', ...jikaYa('kerabat') }),
  YT('Bapak/Ibu atau keluarga memiliki bisnis yang sama/mirip dengan perusahaan ini?', { kode: 'bisnis', tata: { labelHrd: 'Bisnis keluarga yang serupa' } }),
  TP('Mohon jelaskan bisnisnya', { kode: 'bisnis_detail', ...jikaYa('bisnis') }),
  YT('Pernah menderita penyakit kronis/akut, atau menjalani operasi/kecelakaan berat?', { kode: 'kesehatan', tata: { sensitif: true, labelHrd: 'Riwayat kesehatan' } }),
  TP('Mohon sebutkan penyakit/operasi/kecelakaannya', { kode: 'kesehatan_detail', ...jikaYa('kesehatan'), tata: { sensitif: true } }),
  YT('Pernah mengikuti psikotes?', { kode: 'psikotes', tata: { labelHrd: 'Pernah psikotes' } }),
  TP('Untuk keperluan apa?', { kode: 'psikotes_detail', ...jikaYa('psikotes') }),
  YT('Keberatan bila kami meminta referensi dari tempat kerja sebelumnya?', { kode: 'keberatan_referensi', tata: { labelHrd: 'Keberatan dimintai referensi' } }),
  YT('Berencana melanjutkan pendidikan dalam waktu dekat?', { kode: 'rencana_studi', tata: { labelHrd: 'Rencana melanjutkan pendidikan' } }),
  YT('Berencana menikah/bertunangan dalam waktu dekat?', { kode: 'rencana_nikah', tata: { labelHrd: 'Rencana menikah/bertunangan' } }),
  TP('Perkiraan tanggalnya', { kode: 'rencana_nikah_tanggal', ...jikaYa('rencana_nikah') }),

  // ---------------------------------------------------------------- 7 · F-07
  J('Tentang Anda', 'langkah_tentang', {
    ringkas: [r('Terjawab', ['{terjawab} dari {total} pertanyaan']), r('Ekspektasi gaji', ['{ekspektasi_gaji}'])],
    hrdRingkas: rk(['ekspektasi {jt:ekspektasi_gaji}']),
    hrdTanpaSub: true,
  }),
  S('Tentang Anda', { kode: 'sub_tentang', hint: 'Tidak ada jawaban benar atau salah. Cukup beberapa kalimat untuk tiap pertanyaan.' }),
  TP('Jenis pekerjaan yang Bapak/Ibu inginkan', { kode: 'jenis_pekerjaan_diinginkan', tata: { labelHrd: 'Jenis pekerjaan diinginkan' } }),
  TP('Motivasi melamar di perusahaan ini', { kode: 'motivasi', tata: { labelHrd: 'Motivasi melamar' } }),
  TP('Kekuatan / kelebihan diri', { kode: 'kekuatan', tata: { labelHrd: 'Kekuatan diri' } }),
  TP('Sifat atau kebiasaan yang ingin diubah', { ...O, kode: 'ingin_diubah', tata: { labelHrd: 'Ingin diubah dari diri' } }),
  TP('Kondisi yang membuat Bapak/Ibu sulit mengambil keputusan', { ...O, kode: 'sulit_memutuskan', tata: { labelHrd: 'Sulit memutuskan saat' } }),
  TP('Sifat Bapak/Ibu yang kurang disukai orang lain', { ...O, kode: 'kurang_disukai', tata: { labelHrd: 'Kurang disukai orang lain' } }),
  TP('Sifat atasan terdahulu yang paling disukai, dan alasannya', { ...O, kode: 'atasan_disukai', tata: { lebar: SETENGAH, labelHrd: 'Atasan yang disukai' } }),
  TP('Sifat atasan terdahulu yang paling tidak disukai, dan alasannya', { ...O, kode: 'atasan_tidak_disukai', tata: { lebar: SETENGAH, labelHrd: 'Atasan yang tidak disukai' } }),
  TP('Keahlian yang mendukung posisi yang dilamar', { kode: 'keahlian', tata: { labelHrd: 'Keahlian pendukung' } }),
  TP('Kontribusi terbesar yang dapat diberikan untuk perusahaan', { ...O, kode: 'kontribusi', tata: { labelHrd: 'Kontribusi untuk perusahaan' } }),
  TP('Kegagalan terbesar yang pernah dialami, dan penjelasannya', { ...O, kode: 'kegagalan', tata: { labelHrd: 'Kegagalan terbesar' } }),
  TP('Hal paling penting bagi Bapak/Ibu dalam bekerja', { kode: 'hal_penting', tata: { labelHrd: 'Paling penting dalam bekerja' } }),
  TP('Target / cita-cita, dan upaya untuk mencapainya', { ...O, kode: 'target', tata: { labelHrd: 'Target / cita-cita' } }),
  S('Harapan & informasi'),
  { label: 'Ekspektasi gaji per bulan', bentuk: 'RENTANG_RUPIAH', wajib: true, kode: 'ekspektasi_gaji', tata: { sensitif: true, labelHrd: 'Ekspektasi gaji' } },
  TP('Alasan ekspektasi gaji tersebut', { kode: 'alasan_ekspektasi', tata: { labelHrd: 'Alasan ekspektasi' } }),
  T('Akun media sosial', { ...O, kode: 'media_sosial', tata: { labelHrd: 'Media sosial', lebar: PENUH, contoh: 'mis. instagram.com/…, linkedin.com/in/…' } }),
  PS(
    'Dari mana Bapak/Ibu mengetahui lowongan ini?',
    ['Instagram Infarm', 'LinkedIn', 'Glints', 'JobStreet', 'Situs web Infarm', 'Teman / keluarga', 'Kampus / job fair', 'Lainnya'],
    { kode: 'sumber_lowongan', tata: { labelHrd: 'Tahu lowongan dari', lebar: PENUH, tampil: 'pilihan' } },
  ),
  T('Sebutkan sumber lainnya', { kode: 'sumber_lain', jika: { kode: 'sumber_lowongan', nilai: ['Lainnya'] } }),

  // ---------------------------------------------------------------- 8 · F-08
  J('Kesediaan & pernyataan', 'langkah_kesediaan', {
    ringkas: [r('Kesediaan', ['{ya} dari {yt} "Ya"']), r('Pernyataan', ['{pernyataan}'])],
    hrdRingkas: rk(['{ya}/{yt} "Ya"', 'pernyataan {jika:pernyataan=SETUJU:✓}'], ' · '),
    hrdTanpaSub: true,
  }),
  S('Kesediaan & komitmen', { hint: 'Apakah Bapak/Ibu bersedia…' }),
  YT('…menerima konsekuensi bila melanggar peraturan dan etika perusahaan?', { kode: 'sedia_konsekuensi', tata: { labelHrd: 'Menerima konsekuensi pelanggaran' } }),
  YT('…mengajukan permohonan tertulis paling lambat 1 bulan sebelum mengundurkan diri?', { kode: 'sedia_resign_1_bulan', tata: { labelHrd: 'Resign tertulis 1 bulan sebelumnya' } }),
  YT('…memakai seragam, atribut, dan perlengkapan kerja yang ditentukan?', { kode: 'sedia_seragam', tata: { labelHrd: 'Memakai seragam & atribut' } }),
  YT('…dipindahtugaskan ke bagian lain?', { kode: 'sedia_mutasi', tata: { labelHrd: 'Dipindahtugaskan' } }),
  YT('…ditugaskan di luar kota?', { kode: 'sedia_luar_kota', tata: { labelHrd: 'Ditugaskan di luar kota' } }),
  TP('Kota mana saja yang Bapak/Ibu bersedia?', { kode: 'kota_luar', ...jikaYa('sedia_luar_kota') }),
  YT('…tidak merokok di lokasi perusahaan?', { kode: 'sedia_tidak_merokok', tata: { labelHrd: 'Tidak merokok di lokasi' } }),
  YT('…menjaga kerahasiaan perusahaan?', { kode: 'sedia_rahasia', tata: { labelHrd: 'Menjaga kerahasiaan' } }),
  YT('…tidak melakukan pinjaman online ilegal maupun memakai nama perusahaan untuk pinjaman?', { kode: 'sedia_tanpa_pinjol', tata: { labelHrd: 'Tanpa pinjol ilegal' } }),
  S('Pernyataan kebenaran data'),
  { label: PERNYATAAN, bentuk: 'PERSETUJUAN', wajib: true, kode: 'pernyataan', tata: { labelHrd: 'Pernyataan kebenaran data' } },
];

/** Kode cadangan dari label (dipakai SEKALI saat kode tidak ditulis). */
export function kodeDari(label: string): string {
  const s = label
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 44);
  return /^[a-z]/.test(s) ? s : `isian_${s}`.slice(0, 48);
}

/** Daftar pertanyaan siap simpan (bentuk draf penyunting), syarat sudah jadi nomor urut. */
export function isiFormulirDataDiri(): PertanyaanDraf[] {
  const kodeItem = ITEM.map(
    (it, i) => it.kode ?? (it.bentuk === 'JUDUL_BAGIAN' ? `bagian_${i + 1}_${kodeDari(it.label)}`.slice(0, 48).replace(/_+$/, '') : kodeDari(it.label)),
  );
  const urutan = new Map<string, number>();
  kodeItem.forEach((k, i) => urutan.set(k, i + 1));
  return ITEM.map((it, i) => {
    let syarat: PertanyaanDraf['syarat'] = null;
    if (it.jika) {
      const pemicu = urutan.get(it.jika.kode);
      if (!pemicu) throw new Error(`Pemicu "${it.jika.kode}" tidak ada (isian "${it.label}").`);
      syarat = { pemicu, cara: it.jika.cara ?? 'SAMA', nilai: it.jika.nilai };
    }
    // Kunci tata yang tidak terisi (mis. kotakMuncul: undefined) dibuang.
    const tata = JSON.parse(JSON.stringify({ ...it.tata, kode: kodeItem[i] })) as Tata;
    return {
      label: it.label,
      bentuk: it.bentuk,
      hint: it.hint ?? null,
      pilihan: it.pilihan ?? [],
      kunci: [],
      wajib: it.bentuk === 'JUDUL_BAGIAN' ? false : (it.wajib ?? true),
      tautanBahan: null,
      berulang: it.berulang !== undefined,
      maksBaris: it.berulang ?? null,
      syarat,
      subBagian: it.sub ?? false,
      tata,
    };
  });
}
