/**
 * ISI "Formulir Data Diri Lengkap" (26 November 2026, keputusan pemilik) —
 * daftar isian A–K pemilik, disusun menurut tabel pemetaan kajian
 * `formulir-data-diri-2026-11-26/laporan.md` dan mockup F-01…F-09.
 *
 * MURNI (tanpa database): dipakai `scripts/isi-formulir-data-diri.ts` untuk
 * menulis, dan `cek:screening` untuk memeriksa isinya lolos `periksaFormTerbit()`
 * tanpa menyambung ke mana pun.
 *
 * Isian baku (nama, email, No. WA, posisi) TIDAK ditulis di sini — halaman
 * kandidat menampilkannya sendiri. Mengubah isi = sunting berkas ini lalu
 * jalankan skrip dengan `--perbarui` (versi baru), atau sunting lewat layar HRD.
 */

import type { BentukJawaban, PertanyaanDraf } from '../src/lib/screening';
import type { CaraSyarat } from '../src/lib/syarat-tampil';

export const JUDUL_FORMULIR = 'Formulir Data Diri Lengkap';
export const NAMA_JENIS = 'Data diri lengkap';

/** Teks pernyataan — persis kalimat pemilik. */
export const PERNYATAAN =
  'Data yang saya berikan berdasarkan kondisi dan keadaan saya yang sebenar-benarnya, tanpa rekayasa atau kebohongan. Apabila di kemudian hari ditemukan adanya ketidaksesuaian atau kebohongan dalam data yang saya berikan, saya bersedia menerima konsekuensi sesuai dengan peraturan dan ketentuan yang berlaku.';

const PENDIDIKAN = ['SD', 'SMP', 'SMA/SMK', 'D1', 'D2', 'D3', 'S1/D4', 'S2', 'S3', 'Lainnya'];
const JK = ['Laki-laki', 'Perempuan'];
const TIDAK_MENIKAH = 'Belum menikah';

type Item = {
  label: string;
  bentuk: BentukJawaban;
  wajib?: boolean;
  pilihan?: string[];
  hint?: string;
  /** Nama pendek untuk dirujuk syarat (bukan disimpan). */
  kunci?: string;
  sub?: boolean;
  berulang?: number;
  jika?: { kunci: string; cara?: CaraSyarat; nilai: string[] };
};

const J = (label: string, hint?: string): Item => ({ label, bentuk: 'JUDUL_BAGIAN', hint });
const S = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'JUDUL_BAGIAN', sub: true, ...o });
const B = (label: string, maks: number, o: Partial<Item> = {}): Item => ({ label, bentuk: 'JUDUL_BAGIAN', sub: true, berulang: maks, ...o });
const T = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'TEKS_SINGKAT', wajib: true, ...o });
const TP = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'TEKS_PANJANG', wajib: true, ...o });
const A = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'ANGKA', wajib: true, ...o });
const PS = (label: string, pilihan: string[], o: Partial<Item> = {}): Item => ({ label, bentuk: 'PILIHAN_SATU', wajib: true, pilihan, ...o });
const YT = (label: string, o: Partial<Item> = {}): Item => ({ label, bentuk: 'YA_TIDAK', wajib: true, ...o });
const O = { wajib: false } as const;
/** "Ya/Tidak + jika ya": pertanyaan lanjutan wajib saat tampil. */
const jikaYa = (kunci: string) => ({ jika: { kunci, nilai: ['YA'] } });

const ITEM: Item[] = [
  // ---------------------------------------------------------------- 1
  J('Data pribadi'),
  T('Nama panggilan'),
  T('Tempat lahir'),
  { label: 'Tanggal lahir', bentuk: 'TANGGAL', wajib: true },
  S('Keterangan pribadi'),
  PS('Jenis kelamin', JK),
  PS('Kewarganegaraan', ['WNI', 'WNA']),
  T('Suku', O),
  A('Tinggi badan (cm)'),
  A('Berat badan (kg)'),
  PS('Status pernikahan', [TIDAK_MENIKAH, 'Menikah', 'Cerai hidup', 'Cerai mati'], { kunci: 'status' }),
  PS('Agama / kepercayaan', ['Islam', 'Kristen Protestan', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Lainnya'], { kunci: 'agama' }),
  T('Sebutkan agama / kepercayaan', { jika: { kunci: 'agama', nilai: ['Lainnya'] } }),
  PS('Golongan darah', ['A', 'B', 'AB', 'O', 'Tidak tahu'], O),
  T('Nomor KTP (NIK)', { hint: '16 angka sesuai KTP.' }),
  PS('Kondisi kacamata', ['Tidak berkacamata', 'Minus', 'Silinder', 'Minus & silinder'], { kunci: 'kacamata' }),
  T('Ukuran kacamata (bila ingat)', { ...O, jika: { kunci: 'kacamata', cara: 'TIDAK_SAMA', nilai: ['Tidak berkacamata'] } }),
  T('Nomor rekening BCA', { ...O, hint: 'Boleh dikosongkan — akan kami minta bila Bapak/Ibu diterima.' }),

  // ---------------------------------------------------------------- 2
  J('Alamat'),
  S('Alamat sesuai KTP', { hint: 'Tulis persis seperti di KTP.' }),
  TP('Alamat (jalan, nomor rumah)'),
  T('RT / RW'),
  T('Kelurahan / desa'),
  T('Kecamatan'),
  T('Kota / kabupaten, provinsi'),
  A('Kode pos', O),
  S('Alamat domisili (tempat tinggal sekarang)'),
  YT('Apakah alamat domisili sama dengan alamat KTP?', { kunci: 'domisili' }),
  S('Alamat domisili', { jika: { kunci: 'domisili', nilai: ['TIDAK'] } }),
  TP('Alamat (jalan, nomor rumah)'),
  T('RT / RW'),
  T('Kelurahan / desa'),
  T('Kecamatan'),
  T('Kota / kabupaten, provinsi'),
  A('Kode pos', O),

  // ---------------------------------------------------------------- 3
  J('Kontak darurat & keluarga'),
  S('Kontak darurat', { hint: 'Orang yang dapat kami hubungi dalam keadaan darurat atau penting — mohon bukan nomor Bapak/Ibu sendiri.' }),
  T('Kontak darurat 1 — nama'),
  PS('Kontak darurat 1 — hubungan', ['Ayah', 'Ibu', 'Suami/istri', 'Saudara kandung', 'Anak', 'Kerabat lain', 'Teman']),
  { label: 'Kontak darurat 1 — No. HP', bentuk: 'TELEPON', wajib: true },
  T('Kontak darurat 2 — nama', O),
  PS('Kontak darurat 2 — hubungan', ['Ayah', 'Ibu', 'Suami/istri', 'Saudara kandung', 'Anak', 'Kerabat lain', 'Teman'], O),
  { label: 'Kontak darurat 2 — No. HP', bentuk: 'TELEPON', wajib: false },
  S('Susunan keluarga'),
  A('Anak ke-'),
  A('Dari berapa bersaudara'),
  A('Jumlah saudara kandung', { hint: 'Tidak termasuk Bapak/Ibu sendiri.' }),
  S('Ayah kandung'),
  T('Nama'),
  T('Usia', { hint: 'Tulis "alm." bila sudah meninggal.' }),
  PS('Pendidikan', PENDIDIKAN),
  T('Pekerjaan'),
  S('Ibu kandung'),
  T('Nama'),
  T('Usia', { hint: 'Tulis "almh." bila sudah meninggal.' }),
  PS('Pendidikan', PENDIDIKAN),
  T('Pekerjaan'),
  B('Saudara kandung', 5, { hint: 'Lewati bila tidak memiliki saudara kandung.' }),
  T('Nama', O),
  PS('Jenis kelamin', JK, O),
  A('Usia', O),
  PS('Pendidikan', PENDIDIKAN, O),
  T('Pekerjaan', O),
  S('Suami / istri', { jika: { kunci: 'status', cara: 'TIDAK_SAMA', nilai: [TIDAK_MENIKAH] } }),
  T('Nama'),
  A('Usia'),
  PS('Pendidikan', PENDIDIKAN),
  T('Pekerjaan'),
  B('Anak kandung', 3, { hint: 'Lewati bila belum memiliki anak.', jika: { kunci: 'status', cara: 'TIDAK_SAMA', nilai: [TIDAK_MENIKAH] } }),
  T('Nama', O),
  PS('Jenis kelamin', JK, O),
  A('Usia', O),
  T('Pendidikan / sekolah', O),

  // ---------------------------------------------------------------- 4
  J('Pendidikan & pelatihan'),
  S('Pendidikan terakhir'),
  PS('Pendidikan terakhir', PENDIDIKAN),
  T('Jurusan', { ...O, hint: 'Kosongkan bila tidak ada jurusan.' }),
  T('Nama instansi pendidikan & kota'),
  A('Tahun masuk'),
  A('Tahun lulus'),
  T('Nilai akhir / IPK', O),
  B('Pelatihan / training', 4, { hint: 'Pelatihan atau kursus yang pernah diikuti. Lewati bila belum ada.' }),
  T('Judul pelatihan', O),
  T('Penyelenggara', O),
  { label: 'Waktu', bentuk: 'BULAN_TAHUN', wajib: false },
  T('Durasi', O),
  PS('Sumber biaya', ['Pribadi', 'Perusahaan', 'Gratis/beasiswa'], O),
  B('Bahasa asing yang dikuasai', 5, { hint: 'Lewati bila tidak ada.' }),
  T('Bahasa', O),
  PS('Tingkat penguasaan', ['Dasar', 'Menengah', 'Lancar'], O),
  S('Informasi tambahan'),
  T('Hobi', O),
  TP('Pengalaman organisasi / aktivitas sosial', O),
  TP('Penghargaan yang pernah diterima', O),

  // ---------------------------------------------------------------- 5
  J('Riwayat pekerjaan'),
  S('Riwayat pekerjaan', { hint: 'Mulai dari pekerjaan paling akhir, paling banyak 3.' }),
  YT('Apakah Bapak/Ibu pernah bekerja?', { kunci: 'kerja' }),
  B('Pekerjaan', 3, { jika: { kunci: 'kerja', nilai: ['YA'] } }),
  T('Nama instansi / perusahaan'),
  T('Bidang usaha'),
  TP('Alamat lengkap tempat kerja'),
  T('Nomor telepon tempat kerja', O),
  T('Nama atasan langsung'),
  { label: 'Mulai bekerja', bentuk: 'BULAN_TAHUN', wajib: true },
  YT('Masih bekerja di sini?', { kunci: 'masih' }),
  { label: 'Berhenti bekerja', bentuk: 'BULAN_TAHUN', wajib: true, jika: { kunci: 'masih', nilai: ['TIDAK'] } },
  TP('Alasan berhenti', { jika: { kunci: 'masih', nilai: ['TIDAK'] } }),
  T('Jabatan awal'),
  T('Jabatan terakhir'),
  { label: 'Gaji terakhir (per bulan)', bentuk: 'RUPIAH', wajib: true },
  YT('Bersedia menunjukkan slip gaji terakhir?'),
  YT('Memiliki surat referensi kerja?'),
  YT('Memiliki bawahan?', { kunci: 'bawahan' }),
  A('Jumlah bawahan', jikaYa('bawahan')),
  T('Posisi bawahan', jikaYa('bawahan')),
  TP('Tugas dan tanggung jawab'),

  // ---------------------------------------------------------------- 6
  J('Latar belakang'),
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
  YT('Pernah menderita penyakit kronis/akut, atau menjalani operasi/kecelakaan berat?', { kunci: 'sakit' }),
  TP('Mohon sebutkan penyakit/operasi/kecelakaannya', jikaYa('sakit')),
  YT('Pernah mengikuti psikotes?', { kunci: 'psikotes' }),
  T('Untuk keperluan apa?', jikaYa('psikotes')),
  YT('Keberatan bila kami meminta referensi dari tempat kerja sebelumnya?'),
  YT('Berencana melanjutkan pendidikan dalam waktu dekat?'),
  YT('Berencana menikah/bertunangan dalam waktu dekat?', { kunci: 'nikah' }),
  T('Perkiraan tanggalnya', jikaYa('nikah')),

  // ---------------------------------------------------------------- 7
  J('Tentang Anda'),
  S('Tentang Anda', { hint: 'Tidak ada jawaban benar atau salah. Cukup beberapa kalimat untuk tiap pertanyaan.' }),
  TP('Jenis pekerjaan yang Bapak/Ibu inginkan'),
  TP('Motivasi melamar di perusahaan ini'),
  TP('Kekuatan / kelebihan diri'),
  TP('Sifat atau kebiasaan yang ingin diubah', O),
  TP('Kondisi yang membuat Bapak/Ibu sulit mengambil keputusan', O),
  TP('Sifat Bapak/Ibu yang kurang disukai orang lain', O),
  TP('Sifat atasan terdahulu yang paling disukai, dan alasannya', O),
  TP('Sifat atasan terdahulu yang paling tidak disukai, dan alasannya', O),
  TP('Keahlian yang mendukung posisi yang dilamar'),
  TP('Kontribusi terbesar yang dapat diberikan untuk perusahaan', O),
  TP('Kegagalan terbesar yang pernah dialami, dan penjelasannya', O),
  TP('Hal paling penting bagi Bapak/Ibu dalam bekerja'),
  TP('Target / cita-cita, dan upaya untuk mencapainya', O),
  S('Harapan & informasi'),
  { label: 'Ekspektasi gaji per bulan', bentuk: 'RENTANG_RUPIAH', wajib: true },
  TP('Alasan ekspektasi gaji tersebut'),
  T('Akun media sosial', { ...O, hint: 'Mis. instagram.com/…, linkedin.com/in/…' }),
  PS(
    'Dari mana Bapak/Ibu mengetahui lowongan ini?',
    ['Instagram Infarm', 'LinkedIn', 'Glints', 'JobStreet', 'Situs web Infarm', 'Teman / keluarga', 'Kampus / job fair', 'Lainnya'],
    { kunci: 'sumber' },
  ),
  T('Sebutkan sumber lainnya', { jika: { kunci: 'sumber', nilai: ['Lainnya'] } }),

  // ---------------------------------------------------------------- 8
  J('Kesediaan & pernyataan'),
  S('Kesediaan & komitmen', { hint: 'Apakah Bapak/Ibu bersedia…' }),
  YT('…menerima konsekuensi bila melanggar peraturan dan etika perusahaan?'),
  YT('…mengajukan permohonan tertulis paling lambat 1 bulan sebelum mengundurkan diri?'),
  YT('…memakai seragam, atribut, dan perlengkapan kerja yang ditentukan?'),
  YT('…dipindahtugaskan ke bagian lain?'),
  YT('…ditugaskan di luar kota?', { kunci: 'luarkota' }),
  T('Kota mana saja yang Bapak/Ibu bersedia?', jikaYa('luarkota')),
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
    };
  });
}
