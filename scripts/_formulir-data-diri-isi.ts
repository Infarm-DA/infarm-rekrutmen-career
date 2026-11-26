/**
 * ISI "Formulir Data Diri Lengkap" (26 November 2026, keputusan pemilik) —
 * daftar isian A–K pemilik, disusun PERSIS mockup F-01…F-09
 * (`formulir-data-diri-2026-11-26/mockup`): urutan, lebar, kotak pengelompok,
 * label pendek, tombol/kotak pilihan/centang, ringkasan Periksa ulang.
 *
 * MURNI (tanpa database): dipakai `scripts/isi-formulir-data-diri.ts` untuk
 * menulis, dan `cek:screening` untuk memeriksa isinya tanpa menyambung ke mana pun.
 *
 * Label TERSIMPAN dibuat unik & jelas untuk HRD ("Ayah kandung — nama");
 * kandidat membaca `labelPendek` ("Nama"). Rujukan ringkasan memakai label
 * tersimpan. Isian baku (nama, email, No. WA, posisi) tidak ditulis di sini.
 */

import type { BentukJawaban, PertanyaanDraf } from '../src/lib/screening';
import type { CaraSyarat } from '../src/lib/syarat-tampil';
import type { BarisRingkas, Tata } from '../src/lib/tata-isian';

export const JUDUL_FORMULIR = 'Formulir Data Diri Lengkap';
export const NAMA_JENIS = 'Data diri lengkap';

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
  kunci?: string;
  sub?: boolean;
  berulang?: number;
  jika?: { kunci: string; cara?: CaraSyarat; nilai: string[] };
  tata?: Tata;
};

const SETENGAH = 'setengah' as const;
const SEPERTIGA = 'sepertiga' as const;

const J = (label: string, tata?: Tata): Item => ({ label, bentuk: 'JUDUL_BAGIAN', tata });
const S = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'JUDUL_BAGIAN', sub: true, ...o });
const B = (label: string, maks: number, o: Partial<Item> = {}): Item => ({ label, bentuk: 'JUDUL_BAGIAN', sub: true, berulang: maks, ...o });
const T = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'TEKS_SINGKAT', wajib: true, ...o });
const TP = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'TEKS_PANJANG', wajib: true, ...o });
const A = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'ANGKA', wajib: true, ...o });
const PS = (label: string, pilihan: string[], o: Partial<Item> = {}): Item => ({ label, bentuk: 'PILIHAN_SATU', wajib: true, pilihan, ...o });
const YT = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'YA_TIDAK', wajib: true, ...o });
const BT = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'BULAN_TAHUN', wajib: true, ...o });
const O = { wajib: false } as const;
const jikaYa = (kunci: string) => ({ jika: { kunci, nilai: ['YA'] } });
const r = (label: string, bagian: string[], pisah?: string, kosong?: string): BarisRingkas => ({ label, bagian, pisah, kosong });

/** Enam isian alamat (KTP / domisili) — label tersimpan berawalan, label pendek sama. */
const alamat = (awalan: string) => [
  TP(`${awalan} — jalan, nomor rumah`, { tata: { labelPendek: 'Alamat (jalan, nomor rumah)' } }),
  T(`${awalan} — RT / RW`, { tata: { labelPendek: 'RT / RW', lebar: SEPERTIGA } }),
  T(`${awalan} — kelurahan / desa`, { tata: { labelPendek: 'Kelurahan / desa', lebar: SEPERTIGA } }),
  T(`${awalan} — kecamatan`, { tata: { labelPendek: 'Kecamatan', lebar: SEPERTIGA } }),
  T(`${awalan} — kota / kabupaten, provinsi`, { tata: { labelPendek: 'Kota / kabupaten, provinsi', lebar: SETENGAH } }),
  A(`${awalan} — kode pos`, { ...O, tata: { labelPendek: 'Kode pos', lebar: SETENGAH } }),
];
const bagianAlamat = (awalan: string) => [
  `{${awalan} — jalan, nomor rumah}`,
  `RT {${awalan} — RT / RW}`,
  `{${awalan} — kelurahan / desa}`,
  `{${awalan} — kecamatan}`,
  `{${awalan} — kota / kabupaten, provinsi}`,
  `{${awalan} — kode pos}`,
];

/** Orang tua / pasangan: kotak berjudul, Nama | Usia, Pendidikan terakhir | Pekerjaan. */
const orang = (kotak: string, awalan: string, usia: Item, muncul = false) => [
  T(`${awalan} — nama`, { tata: { kotak, kotakMuncul: muncul || undefined, labelPendek: 'Nama', lebar: SETENGAH } }),
  { ...usia, label: `${awalan} — usia`, tata: { ...usia.tata, kotak, kotakMuncul: muncul || undefined, labelPendek: 'Usia', lebar: SETENGAH } },
  PS(`${awalan} — pendidikan terakhir`, PENDIDIKAN, { tata: { kotak, kotakMuncul: muncul || undefined, labelPendek: 'Pendidikan terakhir', lebar: SETENGAH, tampil: 'pilihan' } }),
  T(`${awalan} — pekerjaan`, { tata: { kotak, kotakMuncul: muncul || undefined, labelPendek: 'Pekerjaan', lebar: SETENGAH } }),
];

const kontak = (n: 1 | 2) => {
  const kotak = `Kontak ${n}`;
  const o = n === 2 ? { wajib: false } : {};
  const kc = n === 2 ? 'opsional' : undefined;
  return [
    T(`Kontak darurat ${n} — nama`, { ...o, tata: { kotak, kotakCatatan: kc, labelPendek: 'Nama', lebar: SEPERTIGA } }),
    PS(`Kontak darurat ${n} — hubungan`, HUBUNGAN, { ...o, tata: { kotak, kotakCatatan: kc, labelPendek: 'Hubungan', lebar: SEPERTIGA, tampil: 'pilihan' } }),
    { label: `Kontak darurat ${n} — No. HP`, bentuk: 'TELEPON' as const, wajib: n === 1, tata: { kotak, kotakCatatan: kc, labelPendek: 'No. HP', lebar: SEPERTIGA } },
  ];
};

const ITEM: Item[] = [
  // ---------------------------------------------------------------- 1 · F-01
  J('Data pribadi', {
    ringkas: [
      r('Nama', ['{#nama}', '({Nama panggilan})'], ' '),
      r('Lahir', ['{Tempat lahir}', '{Tanggal lahir}'], ', '),
      r('HP / email', ['{#telepon}', '{#email}']),
      r('Nomor KTP', ['{Nomor KTP (NIK)}']),
      r('Status', ['{Status pernikahan}', '{Agama / kepercayaan}']),
    ],
  }),
  T('Nama panggilan', { tata: { lebar: SETENGAH, bakuSebelum: ['nama'] } }),
  T('Tempat lahir', { tata: { lebar: SETENGAH } }),
  { label: 'Tanggal lahir', bentuk: 'TANGGAL', wajib: true, tata: { lebar: SETENGAH, dariTes: 'birthDate', bakuSesudah: ['telepon', 'email'] } },
  S('Keterangan pribadi'),
  PS('Jenis kelamin', JK, { tata: { lebar: SETENGAH, tampil: 'tombol', dariTes: 'gender' } }),
  PS('Kewarganegaraan', ['WNI', 'WNA'], { tata: { lebar: SETENGAH, tampil: 'tombol' } }),
  T('Suku', { ...O, tata: { lebar: SEPERTIGA } }),
  A('Tinggi badan (cm)', { tata: { lebar: SEPERTIGA } }),
  A('Berat badan (kg)', { tata: { lebar: SEPERTIGA } }),
  PS('Status pernikahan', [TIDAK_MENIKAH, 'Menikah', 'Cerai hidup', 'Cerai mati'], { kunci: 'status', tata: { lebar: SEPERTIGA, tampil: 'pilihan' } }),
  PS('Agama / kepercayaan', ['Islam', 'Kristen Protestan', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Lainnya'], { kunci: 'agama', tata: { lebar: SEPERTIGA, tampil: 'pilihan' } }),
  PS('Golongan darah', ['A', 'B', 'AB', 'O', 'Tidak tahu'], { ...O, tata: { lebar: SEPERTIGA, tampil: 'pilihan' } }),
  T('Sebutkan agama / kepercayaan', { jika: { kunci: 'agama', nilai: ['Lainnya'] } }),
  T('Nomor KTP (NIK)', { tata: { lebar: 'penuh', format: 'ktp', sensitif: true } }),
  PS('Kondisi kacamata', ['Tidak berkacamata', 'Minus', 'Silinder', 'Minus & silinder'], { kunci: 'kacamata', tata: { tampil: 'tombol' } }),
  T('Ukuran kacamata (bila ingat)', { ...O, jika: { kunci: 'kacamata', cara: 'TIDAK_SAMA', nilai: ['Tidak berkacamata'] }, tata: { lebar: 'penuh', labelPendek: 'Ukuran (bila ingat)' } }),
  T('Nomor rekening BCA', {
    ...O,
    hint: 'Boleh dikosongkan sekarang — hanya diperlukan bila Bapak/Ibu diterima bekerja.',
    tata: { lebar: 'penuh', contoh: 'mis. 1234567890', sensitif: true },
  }),

  // ---------------------------------------------------------------- 2 · F-02
  J('Alamat', {
    ringkas: [r('KTP', bagianAlamat('Alamat KTP'), ', '), r('Domisili', bagianAlamat('Alamat domisili'), ', ', 'Sama seperti KTP')],
  }),
  S('Alamat sesuai KTP', { hint: 'Tulis persis seperti di KTP.' }),
  ...alamat('Alamat KTP'),
  S('Alamat domisili (tempat tinggal sekarang)'),
  YT('Apakah alamat domisili sama dengan alamat KTP?', {
    kunci: 'domisili',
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
        bagian: bagianAlamat('Alamat KTP'),
        pisah: ', ',
        keterangan: 'Bila centang dihapus, enam isian alamat domisili muncul di sini dan diisi terpisah.',
      },
    },
  }),
  S('Alamat domisili', { jika: { kunci: 'domisili', nilai: ['TIDAK'] }, tata: { gayaJudul: 'kosong' } }),
  ...alamat('Alamat domisili'),

  // ---------------------------------------------------------------- 3 · F-03
  J('Kontak darurat & keluarga', {
    ringkas: [
      r('Kontak darurat', ['{Kontak darurat 1 — nama} ({Kontak darurat 1 — hubungan|kecil})', '{Kontak darurat 1 — No. HP}']),
      r('Keluarga', ['Anak ke-{Anak ke-} dari {Dari berapa bersaudara}', '{n:Saudara kandung} saudara', 'pasangan: {Suami / istri — nama}']),
    ],
  }),
  S('Kontak darurat', { hint: 'Orang yang dapat kami hubungi dalam keadaan darurat atau penting — mohon bukan nomor Bapak/Ibu sendiri.' }),
  ...kontak(1),
  ...kontak(2),
  S('Susunan keluarga'),
  A('Anak ke-', { tata: { lebar: SETENGAH, labelPendek: 'Urutan dalam keluarga' } }),
  A('Dari berapa bersaudara', { tata: { sebaris: { sebelum: 'Anak ke-', antara: 'dari' } } }),
  A('Jumlah saudara kandung', { hint: 'Tidak termasuk Bapak/Ibu sendiri', tata: { lebar: SETENGAH } }),
  ...orang('Ayah kandung', 'Ayah kandung', T('', { hint: 'Tulis "alm." bila sudah meninggal' })),
  ...orang('Ibu kandung', 'Ibu kandung', T('', { hint: 'Tulis "alm." bila sudah meninggal' })),
  B('Saudara kandung', 5, { tata: { gayaJudul: 'label', namaBaris: 'Saudara', teksTambah: 'tidak' } }),
  T('Saudara — nama', { ...O, tata: { labelPendek: 'Nama', lebar: SETENGAH } }),
  PS('Saudara — jenis kelamin', JK, { ...O, tata: { labelPendek: 'Jenis kelamin', lebar: SETENGAH, tampil: 'tombol' } }),
  A('Saudara — usia', { ...O, tata: { labelPendek: 'Usia', lebar: SEPERTIGA } }),
  PS('Saudara — pendidikan', PENDIDIKAN, { ...O, tata: { labelPendek: 'Pendidikan', lebar: SEPERTIGA, tampil: 'pilihan' } }),
  T('Saudara — pekerjaan', { ...O, tata: { labelPendek: 'Pekerjaan', lebar: SEPERTIGA } }),
  S('Pasangan & anak', {
    jika: { kunci: 'status', cara: 'TIDAK_SAMA', nilai: [TIDAK_MENIKAH] },
    tata: { labelSyarat: 'muncul karena status: {nilai}' },
  }),
  ...orang('Suami / istri', 'Suami / istri', A(''), true),
  B('Anak kandung', 3, {
    hint: 'Lewati bila belum memiliki anak.',
    jika: { kunci: 'status', cara: 'TIDAK_SAMA', nilai: [TIDAK_MENIKAH] },
    tata: { gayaJudul: 'label', namaBaris: 'Anak', teksTambah: 'tidak' },
  }),
  T('Anak — nama', { ...O, tata: { labelPendek: 'Nama', lebar: SETENGAH } }),
  PS('Anak — jenis kelamin', JK, { ...O, tata: { labelPendek: 'Jenis kelamin', lebar: SETENGAH, tampil: 'tombol' } }),
  A('Anak — usia', { ...O, tata: { labelPendek: 'Usia', lebar: SETENGAH } }),
  T('Anak — pendidikan / sekolah', { ...O, tata: { labelPendek: 'Pendidikan / sekolah', lebar: SETENGAH } }),

  // ---------------------------------------------------------------- 4 · F-04
  J('Pendidikan & pelatihan', {
    ringkas: [
      r('Pendidikan', ['{Pendidikan terakhir} {Jurusan}', '{Nama instansi pendidikan & kota} ({Tahun masuk}–{Tahun lulus})', 'IPK {Nilai akhir / IPK}'], ', '),
      r('Pelatihan', ['{n:Pelatihan / training} pelatihan', 'bahasa {r1:Bahasa asing yang dikuasai:Bahasa} ({r1:Bahasa asing yang dikuasai:Tingkat penguasaan|kecil})']),
    ],
  }),
  S('Pendidikan terakhir'),
  PS('Pendidikan terakhir', PENDIDIKAN, { tata: { labelPendek: 'Jenjang', lebar: SETENGAH, tampil: 'pilihan', dariTes: 'lastEducation' } }),
  T('Jurusan', { tata: { lebar: SETENGAH, dariTes: 'major' } }),
  T('Nama instansi pendidikan & kota', { tata: { lebar: 'penuh' } }),
  A('Tahun masuk', { tata: { lebar: SEPERTIGA, tampil: 'tahun' } }),
  A('Tahun lulus', { tata: { lebar: SEPERTIGA, tampil: 'tahun' } }),
  T('Nilai akhir / IPK', { tata: { lebar: SEPERTIGA } }),
  B('Pelatihan / training', 4, {
    hint: 'Pelatihan atau kursus yang pernah diikuti. Lewati bila belum ada.',
    tata: { namaBaris: 'Pelatihan', teksTambah: 'maks' },
  }),
  T('Judul pelatihan', { ...O, tata: { lebar: 'penuh' } }),
  T('Penyelenggara', { ...O, tata: { lebar: SETENGAH } }),
  BT('Waktu', { ...O, tata: { lebar: SETENGAH } }),
  T('Durasi', { ...O, tata: { lebar: SETENGAH } }),
  PS('Sumber biaya', ['Pribadi', 'Perusahaan', 'Gratis/beasiswa'], { ...O, tata: { lebar: SETENGAH, tampil: 'tombol' } }),
  S('Informasi tambahan'),
  B('Bahasa asing yang dikuasai', 5, { tata: { gayaJudul: 'kosong', namaBaris: 'Bahasa asing', tagBaris: 'opsional', teksTambah: 'tidak', barisAwal: true, kataTambah: 'bahasa' } }),
  T('Bahasa', { ...O, tata: { lebar: SETENGAH } }),
  PS('Tingkat penguasaan', ['Dasar', 'Menengah', 'Lancar'], { ...O, tata: { lebar: SETENGAH, tampil: 'tombol' } }),
  S('Informasi tambahan — lainnya', { tata: { gayaJudul: 'kosong' } }),
  T('Hobi', { ...O, tata: { lebar: 'penuh' } }),
  TP('Pengalaman organisasi / aktivitas sosial', O),
  TP('Penghargaan yang pernah diterima', O),

  // ---------------------------------------------------------------- 5 · F-05
  J('Riwayat pekerjaan', {
    ringkas: [
      r('Pekerjaan', ['{n:Pekerjaan} pekerjaan', 'terakhir {r1:Pekerjaan:Jabatan terakhir}, {r1:Pekerjaan:Nama instansi / perusahaan}'], ' · ', 'Belum pernah bekerja'),
      r('Gaji terakhir', ['{r1:Pekerjaan:Gaji terakhir (per bulan)}']),
    ],
  }),
  S('Riwayat pekerjaan', { hint: 'Mulai dari pekerjaan paling akhir, paling banyak 3.' }),
  YT('Apakah Bapak/Ibu pernah bekerja?', {
    kunci: 'kerja',
    hint: 'Centang untuk melewati langkah ini (mis. lulusan baru).',
    tata: { tampil: 'centang', teksCentang: 'Saya belum pernah bekerja', nilaiCentang: 'TIDAK', nilaiLepas: 'YA', bawaan: 'YA' },
  }),
  B('Pekerjaan', 3, {
    jika: { kunci: 'kerja', nilai: ['YA'] },
    tata: {
      gayaJudul: 'kosong',
      namaBaris: 'Pekerjaan',
      catatanBaris1: 'paling akhir',
      teksTambah: 'sisa',
      ringkasBaris: r('Pekerjaan', ['{Nama instansi / perusahaan}', '{Jabatan terakhir}', '{Mulai bekerja} – {Berhenti bekerja}']),
    },
  }),
  T('Nama instansi / perusahaan', { tata: { lebar: SETENGAH } }),
  T('Bidang usaha', { tata: { lebar: SETENGAH } }),
  TP('Alamat lengkap tempat kerja'),
  T('Nomor telepon tempat kerja', { ...O, tata: { lebar: SETENGAH } }),
  T('Nama atasan langsung', { tata: { lebar: SETENGAH } }),
  BT('Mulai bekerja', { tata: { lebar: SETENGAH } }),
  YT('Masih bekerja di sini?', {
    kunci: 'masih',
    tata: { lebar: SETENGAH, tampil: 'centang', teksCentang: 'Masih bekerja di sini', nilaiCentang: 'YA', nilaiLepas: 'TIDAK', bawaan: 'TIDAK' },
  }),
  BT('Berhenti bekerja', { jika: { kunci: 'masih', nilai: ['TIDAK'] }, tata: { lebar: SETENGAH } }),
  TP('Alasan berhenti', { jika: { kunci: 'masih', nilai: ['TIDAK'] } }),
  T('Jabatan awal', { tata: { lebar: SETENGAH } }),
  T('Jabatan terakhir', { tata: { lebar: SETENGAH } }),
  { label: 'Gaji terakhir (per bulan)', bentuk: 'RUPIAH', wajib: true, tata: { lebar: 'penuh', sensitif: true } },
  YT('Bersedia menunjukkan slip gaji terakhir?', { tata: { lebar: SETENGAH } }),
  YT('Memiliki surat referensi kerja?', { tata: { lebar: SETENGAH } }),
  YT('Memiliki bawahan?', { kunci: 'bawahan' }),
  A('Jumlah bawahan', { ...jikaYa('bawahan'), tata: { lebar: SETENGAH } }),
  T('Posisi bawahan', { ...jikaYa('bawahan'), tata: { lebar: SETENGAH } }),
  TP('Tugas dan tanggung jawab'),

  // ---------------------------------------------------------------- 6 · F-06
  J('Latar belakang', { tandaiYa: true, ringkas: [r('Dijawab "Ya"', ['{ya} dari {yt} pertanyaan'])] }),
  S('Latar belakang & kondisi saat ini', { hint: 'Jawaban "Ya" tidak berarti gugur. Kami hanya perlu mengetahui keadaannya.' }),
  YT('Pernah mengikuti seleksi di perusahaan ini sebelumnya?'),
  YT('Sedang mengikuti seleksi di perusahaan lain?', { kunci: 'seleksi' }),
  TP('Mohon sebutkan perusahaannya', jikaYa('seleksi')),
  YT('Masih terikat kontrak kerja?', { kunci: 'kontrak' }),
  TP('Jenis kontrak dan masa berlakunya', jikaYa('kontrak')),
  YT('Memiliki pekerjaan sampingan / part-time?'),
  YT('Memiliki teman atau keluarga yang bekerja di grup perusahaan ini?', { kunci: 'kerabat' }),
  TP('Mohon sebutkan nama dan posisinya', jikaYa('kerabat')),
  YT('Bapak/Ibu atau keluarga memiliki bisnis yang sama/mirip dengan perusahaan ini?', { kunci: 'bisnis' }),
  TP('Mohon jelaskan bisnisnya', jikaYa('bisnis')),
  YT('Pernah menderita penyakit kronis/akut, atau menjalani operasi/kecelakaan berat?', { kunci: 'sakit', tata: { sensitif: true } }),
  TP('Mohon sebutkan penyakit/operasi/kecelakaannya', { ...jikaYa('sakit'), tata: { sensitif: true } }),
  YT('Pernah mengikuti psikotes?', { kunci: 'psikotes' }),
  TP('Untuk keperluan apa?', jikaYa('psikotes')),
  YT('Keberatan bila kami meminta referensi dari tempat kerja sebelumnya?'),
  YT('Berencana melanjutkan pendidikan dalam waktu dekat?'),
  YT('Berencana menikah/bertunangan dalam waktu dekat?', { kunci: 'nikah' }),
  TP('Perkiraan tanggalnya', jikaYa('nikah')),

  // ---------------------------------------------------------------- 7 · F-07
  J('Tentang Anda', {
    ringkas: [r('Terjawab', ['{terjawab} dari {total} pertanyaan']), r('Ekspektasi gaji', ['{Ekspektasi gaji per bulan}'])],
  }),
  S('Tentang Anda', { hint: 'Tidak ada jawaban benar atau salah. Cukup beberapa kalimat untuk tiap pertanyaan.' }),
  TP('Jenis pekerjaan yang Bapak/Ibu inginkan'),
  TP('Motivasi melamar di perusahaan ini'),
  TP('Kekuatan / kelebihan diri'),
  TP('Sifat atau kebiasaan yang ingin diubah', O),
  TP('Kondisi yang membuat Bapak/Ibu sulit mengambil keputusan', O),
  TP('Sifat Bapak/Ibu yang kurang disukai orang lain', O),
  TP('Sifat atasan terdahulu yang paling disukai, dan alasannya', { ...O, tata: { lebar: SETENGAH } }),
  TP('Sifat atasan terdahulu yang paling tidak disukai, dan alasannya', { ...O, tata: { lebar: SETENGAH } }),
  TP('Keahlian yang mendukung posisi yang dilamar'),
  TP('Kontribusi terbesar yang dapat diberikan untuk perusahaan', O),
  TP('Kegagalan terbesar yang pernah dialami, dan penjelasannya', O),
  TP('Hal paling penting bagi Bapak/Ibu dalam bekerja'),
  TP('Target / cita-cita, dan upaya untuk mencapainya', O),
  S('Harapan & informasi'),
  { label: 'Ekspektasi gaji per bulan', bentuk: 'RENTANG_RUPIAH', wajib: true, tata: { sensitif: true } },
  TP('Alasan ekspektasi gaji tersebut'),
  T('Akun media sosial', { ...O, tata: { lebar: 'penuh', contoh: 'mis. instagram.com/…, linkedin.com/in/…' } }),
  PS(
    'Dari mana Bapak/Ibu mengetahui lowongan ini?',
    ['Instagram Infarm', 'LinkedIn', 'Glints', 'JobStreet', 'Situs web Infarm', 'Teman / keluarga', 'Kampus / job fair', 'Lainnya'],
    { kunci: 'sumber', tata: { lebar: 'penuh', tampil: 'pilihan' } },
  ),
  T('Sebutkan sumber lainnya', { jika: { kunci: 'sumber', nilai: ['Lainnya'] } }),

  // ---------------------------------------------------------------- 8 · F-08
  J('Kesediaan & pernyataan', {
    ringkas: [r('Kesediaan', ['{ya} dari {yt} "Ya"']), r('Pernyataan', [`{${PERNYATAAN}}`])],
  }),
  S('Kesediaan & komitmen', { hint: 'Apakah Bapak/Ibu bersedia…' }),
  YT('…menerima konsekuensi bila melanggar peraturan dan etika perusahaan?'),
  YT('…mengajukan permohonan tertulis paling lambat 1 bulan sebelum mengundurkan diri?'),
  YT('…memakai seragam, atribut, dan perlengkapan kerja yang ditentukan?'),
  YT('…dipindahtugaskan ke bagian lain?'),
  YT('…ditugaskan di luar kota?', { kunci: 'luarkota' }),
  TP('Kota mana saja yang Bapak/Ibu bersedia?', jikaYa('luarkota')),
  YT('…tidak merokok di lokasi perusahaan?'),
  YT('…menjaga kerahasiaan perusahaan?'),
  YT('…tidak melakukan pinjaman online ilegal maupun memakai nama perusahaan untuk pinjaman?'),
  S('Pernyataan kebenaran data'),
  { label: PERNYATAAN, bentuk: 'PERSETUJUAN', wajib: true },
];

/** Daftar pertanyaan siap simpan (bentuk draf penyunting), syarat sudah jadi nomor urut. */
export function isiFormulirDataDiri(): PertanyaanDraf[] {
  const urutan = new Map<string, number>();
  ITEM.forEach((it, i) => {
    if (it.kunci) urutan.set(it.kunci, i + 1);
  });
  return ITEM.map((it) => {
    let syarat: PertanyaanDraf['syarat'] = null;
    if (it.jika) {
      const pemicu = urutan.get(it.jika.kunci);
      if (!pemicu) throw new Error(`Pemicu "${it.jika.kunci}" tidak ada (isian "${it.label}").`);
      syarat = { pemicu, cara: it.jika.cara ?? 'SAMA', nilai: it.jika.nilai };
    }
    // Buang kunci tata yang tidak terisi (mis. kotakMuncul: undefined).
    const tata = it.tata ? (JSON.parse(JSON.stringify(it.tata)) as Tata) : null;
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
      tata: tata && Object.keys(tata).length ? tata : null,
    };
  });
}
