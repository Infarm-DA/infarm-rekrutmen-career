/**
 * Koreksi bagian C (dijalankan sekali; uji yang sudah selesai TIDAK diulang):
 * dua harapan di skrip uji keliru, data yang tercatat membuktikan perilaku benar.
 */
import { koreksi } from './_bukti';

koreksi(
  'C0 Persiapan',
  'kandidat di tab Psikotes',
  'Galat spek: daftar memuat SEMUA kandidat data uji (bagian A–B ikut terbaca dari berkas data). Sepuluh nilai terakhir = kandidat bagian C, semuanya PSIKOTES.',
);
koreksi(
  'C9 Hasil ke user',
  'kirim hasil',
  'Galat spek: penilai uji juga bercentang "terima prescreening", jadi tautannya memuat PRESCREENING di samping izin gabungan PSIKOTES + UJIAN — sesuai pengaturan user.',
);
koreksi(
  'C9 Hasil ke user',
  'cabut izin "Hasil tes"',
  'Galat spek: sesudah "Hasil tes" dicabut, PSIKOTES & UJIAN hilang dan tautan tetap hidup untuk PRESCREENING yang masih diizinkan — penyempitan yang benar (dicabut penuh hanya kalau tidak tersisa bagian apa pun).',
);
