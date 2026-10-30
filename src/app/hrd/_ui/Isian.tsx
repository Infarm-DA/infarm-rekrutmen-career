/**
 * Kotak isian baku (mockup Oktober 2026, kelas `.inp`): 13px, garis zinc-300,
 * sudut 8px. Dipakai input, select, dan textarea supaya ketiganya setinggi
 * tombol `kecil` di sebelahnya.
 *
 * Kelas, bukan komponen: isian di aplikasi ini membawa ref, id, list, dan
 * penangan yang berbeda-beda — membungkusnya cuma menambah satu lapis yang
 * harus meneruskan semua itu.
 */
export const KELAS_ISIAN =
  'rounded-lg border border-zinc-300 bg-white px-2.5 py-[7px] text-isi text-tinta outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 disabled:bg-zinc-50';

/**
 * Kotak isian di halaman KANDIDAT (/t, /s): 16px di bawah 640px, 13px di atasnya
 * (audit tampilan ponsel, 30 Oktober 2026). Safari iPhone MEMPERBESAR layar
 * saat kotak berhuruf < 16px disentuh, lalu tidak mengecilkannya lagi — pelamar
 * mengisi formulir sambil menggeser layar ke samping. Di layar lebar tetap
 * 13px seperti sebelumnya: `text-dasar` yang dulu ditambahkan pemanggil tidak
 * pernah berlaku, karena `.text-isi` tertulis SESUDAHNYA di CSS — urutan itu
 * pula sebabnya `text-isi` tanpa awalan tidak boleh ikut di sini.
 */
export const KELAS_ISIAN_KANDIDAT = KELAS_ISIAN.replace('text-isi', 'text-base sm:text-isi');

/**
 * Label isian & label bagian (mockup Oktober 2026, kelas `.lbl`): 11px 600,
 * HURUF BESAR berjarak .06em, cokelat tanah. Satu kelas, karena di mockup
 * kepala kotak isian di pop-up dan label bagian di kartu memang satu gaya —
 * label abu "uppercase tracking-wide" yang tertinggal dari tampilan lama
 * terbaca seperti kepala kolom tabel.
 */
export const KELAS_LABEL = 'text-label font-semibold uppercase tracking-label text-soil';

/**
 * Tautan di dalam kalimat: hijau utama, bergaris bawah, hijau tua saat
 * disentuh (tabel 8.2). Bukan tombol — yang berupa tindakan memakai
 * `kelasTombol()`.
 */
export const KELAS_TAUTAN = 'font-medium text-brand-600 underline hover:text-brand-750';
