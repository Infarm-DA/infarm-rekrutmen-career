/**
 * Palet Infarm — SATU-SATUNYA tempat hex ditulis (20 Oktober 2026).
 *
 * Nilainya dari `docs/keputusan-alur-ui-2026-10.md` bagian 8.2 dan mockup di
 * `docs/mockup/progress-rekrutmen/`. `tailwind.config.ts` membacanya untuk
 * kelas `brand-*`, `soil-*`, dan `tinta`; grafik SVG dan HTML surat membacanya
 * langsung karena keduanya tidak bisa memakai kelas Tailwind.
 *
 * Komponen tidak boleh menulis hex sendiri. Warna yang ditulis di dua tempat
 * cepat atau lambat berselisih, dan selisihnya tidak memunculkan error — yang
 * muncul cuma dua hijau yang hampir sama di layar yang berdampingan.
 *
 * Berkas ini murni dan tanpa impor: `tailwind.config.ts` memuatnya saat build,
 * di luar Next.
 */

/**
 * Tiga warna ditetapkan perusahaan: 600 (utama), 300 (muda), 50 (latar).
 * Langkah lain mengikuti mockup Oktober 2026 atau diturunkan dari ketiganya.
 * brand-600 di atas putih memberi rasio kontras 4,8:1, jadi tulisan putih di
 * atas tombol tetap terbaca.
 */
export const BRAND = {
  25: '#f7fdf3', // latar baris terpilih
  50: '#f5ffef', // latar halaman
  100: '#e8f5e0', // hijau muda: lencana hijau, menu aktif, chip aktif
  200: '#c9e9c9', // garis chip paket tes
  300: '#96d296',
  400: '#5eb86b',
  500: '#2c9e51',
  600: '#00843b', // hijau utama: tombol utama, tab aktif, tautan
  700: '#007534', // hijau utama saat disentuh
  750: '#006a2f', // tautan saat disentuh
  800: '#00652d', // teks hijau gelap di atas hijau muda
  900: '#00401d',
  950: '#002d14',
} as const;

/**
 * Cokelat tanah: label bagian dan semua yang berarti Cadangan. 100 adalah
 * warna TURUNAN untuk latar lencana — mockup tidak punya lencana cokelat
 * berlatar muda, dan pola lencana lain memang selalu berlatar muda.
 */
export const SOIL = {
  /** Latar & garis kotak 'Riwayat lamaran kandidat ini' (mockup R-02, 27 Nov 2026). */
  25: '#fbf8f5',
  200: '#eadfd6',
  100: '#f1ebe6',
  600: '#6b4e3d',
  700: '#5a4133',
} as const;

export const TINTA = {
  utama: '#1a1a1a',
  redup: '#6b7280',
} as const;

/**
 * Salinan skala bawaan Tailwind yang dipakai grafik dan surat. Kelas `zinc-*`,
 * `amber-*`, dan `rose-*` di komponen memakai skala bawaan itu langsung —
 * nilainya sama persis dengan tabel 8.2.
 */
export const ZINC = {
  50: '#fafafa',
  100: '#f4f4f5',
  200: '#e4e4e7',
  300: '#d4d4d8',
  400: '#a1a1aa',
  500: '#71717a',
  600: '#52525b',
  700: '#3f3f46',
  800: '#27272a',
} as const;

export const AMBER = {
  50: '#fffbeb',
  100: '#fef3c7',
  200: '#fde68a',
  800: '#92400e',
  900: '#78350f',
} as const;

export const ROSE = {
  50: '#fff1f2',
  100: '#ffe4e6',
  200: '#fecdd3',
  // "Jawaban salah per soal" di grafik Kraepelin (M3, keputusan HRD 23 Oktober
  // 2026) — fakta per soal, bukan penilaian kandidat. Nilai Tailwind rose-300.
  300: '#fda4af',
  600: '#e11d48',
  700: '#be123c',
} as const;

export const PUTIH = '#ffffff';

/** Warna status — lihat catatan di `tailwind.config.ts`. */
export const STATUS = {
  good: '#3fa72c',
  warning: '#fab219',
  serious: '#ec835a',
  critical: '#d03b3b',
} as const;

/**
 * Warna dari mockup tab Interview (papan 1, 9j) — keputusan pemilik
 * 5 November 2026, MEMBALIK keputusan 4 November butir 1–2 untuk bagian ini:
 *
 * - `arang`  latar chip saringan yang aktif (dulu hijau muda).
 * - `bilah`  bilah aksi massal berlatar gelap + tombol-tombolnya di atasnya
 *            (berlaku di SEMUA tab yang punya aksi massal).
 * - `biru`   lencana "Perlu keputusan" — PENGECUALIAN tertulis atas larangan
 *            biru: hanya untuk lencana yang menuntut keputusan HRD, supaya
 *            berbeda dari hijau (merek/selesai) dan amber (perhatian).
 * - `biru`   JUGA (putaran 5–6, keputusan pemilik 3 Desember 2026): pertanyaan penegasan
 *            tingkat 1 di baris / bilah massal (`PenegasanTingkat.tsx`) dan pil "Draf AI ·
 *            belum disetujui" (`PanelRingkasanAi.tsx`) — mockup memakai sky; token ini
 *            yang dipakai, tidak ada hex baru.
 * - `bata`   lencana "Tidak hadir" (merah bata, bukan merah galat).
 *
 * Nilainya dibaca dari CSS papan mockup apa adanya.
 */
export const ARANG = '#1d241f';

export const BILAH = {
  latar: '#1d3a28',
  hijau: '#00a14b',
  hijauSentuh: '#008f42',
  cadanganGaris: '#fbbf24',
  cadanganTeks: '#fde68a',
  bahayaGaris: '#9b3c4e',
  bahayaTeks: '#ffb8c4',
} as const;

export const BIRU = {
  100: '#dbeaf9',
  800: '#16426e',
} as const;

export const BATA = {
  100: '#f3dcd2',
  800: '#7b2e14',
} as const;

/**
 * Lencana "Terjadwal" tab Interview — hijau daun mockup papan 1 (keputusan
 * pemilik 5 November 2026, jawaban atas laporan Tahap 4 butir 2). Di mockup
 * warna yang sama juga dipakai "formulir diisi"; di aplikasi yang kedua
 * bergaris (lihat `KELAS_LENCANA.hijauGaris`) supaya keduanya bisa dibedakan.
 */
export const DAUN = {
  100: '#d9f0d5',
  800: '#00672e',
} as const;

/**
 * Warna JENDELA (pop-up) — nilai PERSIS mockup pemilik
 * `perbaikan-putaran-3-2026-11-20/mockup/M-*.html` (putaran 5, 20 November
 * 2026): setiap pop-up HRD & /u memakai satu gaya ini. Sengaja token
 * tersendiri, bukan `brand-*`/`zinc-*`: nilai mockup berbeda dari token lama
 * (mis. hijau tombol #17703c ≠ brand-600 #00843b), dan pemilik meminta jendela
 * yang tidak terlihat beda dari mockup bila disandingkan.
 */
export const JENDELA = {
  teks: '#1c1f1d', // teks utama
  abu: '#5b6660', // teks abu: label, keterangan, baris kecil kepala
  samar: '#8a948e', // teks samar: isian kosong, "WIB"
  isi: '#3d4842', // isi daftar "Yang akan terjadi", ikon ✕
  pesan: '#2a302c', // teks pratinjau pesan
  'garis-kepala': '#e7ebe8', // garis bawah kepala & atas kaki
  'garis-bagian': '#eef1ef', // garis antar bagian
  'garis-tutup': '#d9dfdb', // garis tombol tutup
  'garis-isian': '#cfd6d2', // garis isian, tombol sekunder, chip
  'garis-kartu': '#dfe4e1', // garis kartu baca (user, pesan)
  'garis-centang': '#c9cfcb', // kotak centang kosong
  radio: '#9aa49e', // bulatan pilihan kosong
  hijau: '#17703c', // tombol utama, tautan, angka bagian, pilihan aktif
  'hijau-sentuh': '#0f5a2f', // tautan & tombol saat disentuh
  'hijau-muda': '#e8f4ec', // bulatan nomor bagian, segmen aktif
  'kartu-aktif': '#f1f8f3', // latar kartu pilihan aktif
  'garis-hijau-muda': '#cfe6d6', // garis kotak info hijau
  'hijau-sangat-muda': '#fbfdfb', // latar kartu user tercentang
  latar: '#f6f8f7', // kotak "Yang akan terjadi"
  panel: '#fafbfa', // kolom pratinjau, kartu nonaktif
  inisial: '#f0f2f1', // bulatan inisial
  kurang: '#c2410c', // isian kurang & sebab tombol mati (jingga)
  merah: '#b42318', // tombol penolakan, tautan "Cabut"
  'amber-teks': '#9a5b00', // peringatan kecil (cek nama)
  stabilo: '#fff4d6', // sorotan bagian pesan yang diisi aplikasi
  'amber-muda': '#fdf0d5', // latar lencana amber
  'amber-tua': '#7a4a00', // teks lencana amber
} as const;
