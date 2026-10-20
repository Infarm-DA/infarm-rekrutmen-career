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
