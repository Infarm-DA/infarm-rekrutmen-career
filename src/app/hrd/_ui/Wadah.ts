/**
 * Lebar area kerja HRD — SATU sumber untuk bilah atas dan isi halaman.
 *
 * Dipakai tepat dua kali, keduanya di `hrd/layout.tsx`: pembungkus isi bilah
 * atas dan `<main>` yang membungkus setiap halaman. Karena keduanya membaca
 * kelas yang sama, wordmark "infarm" selalu sejajar dengan judul halaman.
 *
 * Halaman TIDAK menulis lebarnya sendiri. Sebelum ini tiga belas halaman
 * menulis `max-w-[1240px]` atau `max-w-5xl` masing-masing, dan bilah atas
 * menulisnya sekali lagi — begitu satu angka diganti, sisanya tertinggal dan
 * judul halaman bergeser dari wordmark tanpa ada yang menyadarinya.
 *
 * 1600px dengan tepi 24px (16px di ponsel) menggantikan 1240/20 dari mockup
 * (keputusan HRD 20 Oktober 2026): di layar lebar, 1240px menyisakan tepi
 * kosong yang lebih lebar daripada kolom tabelnya sendiri. Yang memakai lebar
 * tambahannya tabel; paragraf keterangan tetap dibatasi `max-w-baca` (75ch),
 * dan pop-up punya batas lebarnya sendiri di `Modal`.
 */
export const KELAS_WADAH = 'mx-auto w-full max-w-[1600px] px-4 sm:px-6';
