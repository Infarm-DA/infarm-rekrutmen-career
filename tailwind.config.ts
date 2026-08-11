import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Montserrat dimuat lewat next/font di src/app/layout.tsx, bukan lewat
        // <link> ke Google — supaya berkasnya ikut terbit bersama aplikasi dan
        // tidak ada permintaan ke server luar saat halaman dibuka.
        sans: ['var(--font-montserrat)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        /**
         * Palet Infarm. Tiga warna ditetapkan perusahaan:
         *   brand-600 #00843b  warna utama (tombol, tautan, penanda aktif)
         *   brand-300 #96d296  warna muda
         *   brand-50  #f5ffef  warna latar halaman
         *
         * Langkah lainnya diturunkan dari ketiganya supaya tetap satu keluarga:
         * 100-200 mengisi jarak antara latar dan warna muda, 400-500 antara
         * warna muda dan warna utama, 700-950 untuk sidebar dan teks gelap.
         *
         * brand-600 di atas putih memberi rasio kontras 4,8:1 — lolos ambang
         * teks normal, jadi tulisan putih di atas tombol tetap terbaca.
         */
        brand: {
          50: '#f5ffef',
          100: '#e8f8dd',
          200: '#c4e6bc',
          300: '#96d296',
          400: '#5eb86b',
          500: '#2c9e51',
          600: '#00843b',
          700: '#006b31',
          800: '#005426',
          900: '#00401d',
          950: '#002d14',
        },
        /**
         * Warna status. Nilainya baku dan TIDAK boleh dipakai sebagai warna
         * dekorasi atau seri data — supaya merah selalu berarti bermasalah.
         * Selalu dipasangkan dengan teks/ikon, tidak pernah warna saja.
         *
         * `good` sengaja dibuat lebih terang dan lebih kuning daripada
         * brand-600: keduanya hijau, dan lencana "baik" harus tetap terbaca
         * sebagai status, bukan sebagai warna perusahaan.
         */
        status: {
          good: '#3fa72c',
          warning: '#fab219',
          serious: '#ec835a',
          critical: '#d03b3b',
        },
      },
    },
  },
  plugins: [],
};

export default config;
