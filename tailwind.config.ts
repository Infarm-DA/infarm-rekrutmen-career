import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Nilai 50/100/500/600/700 tidak diubah — sudah dipakai di banyak layar.
        // Sisanya ditambahkan supaya ada langkah gelap untuk sidebar.
        brand: {
          50: '#eefbf3',
          100: '#d6f5e2',
          200: '#aeead0',
          300: '#7bd8b0',
          400: '#43be86',
          500: '#16a34a',
          600: '#15803d',
          700: '#166534',
          800: '#14532d',
          900: '#0d3b21',
          950: '#072a17',
        },
        /**
         * Warna status. Nilainya baku dan TIDAK boleh dipakai sebagai warna
         * dekorasi atau seri data — supaya merah selalu berarti bermasalah.
         * Selalu dipasangkan dengan teks/ikon, tidak pernah warna saja.
         */
        status: {
          good: '#0ca30c',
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
