import type { Config } from 'tailwindcss';
import { ARANG, BATA, BILAH, BIRU, BRAND, DAUN, JENDELA, SOIL, STATUS, TINTA } from './src/lib/warna';

/**
 * Seluruh hex datang dari `src/lib/warna.ts` — lihat catatan di sana. Skala
 * mengikuti `docs/keputusan-alur-ui-2026-10.md` bagian 8 (mockup Oktober 2026).
 *
 * Netral memakai `zinc` dan merah memakai `rose` bawaan Tailwind; nilainya sama
 * persis dengan tabel 8.2, jadi tidak didefinisikan ulang. TIDAK ADA BIRU di
 * chrome — satu pengecualian sejak 5 November 2026: lencana "Perlu keputusan"
 * (`biru`, lihat warna.ts). Cadangan memakai cokelat tanah (`soil`).
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Keduanya lewat next/font (Geist dari paket `geist`, Montserrat dari
        // next/font/google), bukan <link> ke Google — berkasnya ikut terbit, jadi
        // halaman kandidat tidak memanggil server luar. Lihat src/app/layout.tsx.
        sans: ['var(--font-geist-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        judul: ['var(--font-montserrat)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      // Skala tabel 8.1. Nama menurut pemakaian, bukan ukuran, supaya layar
      // yang menyebut `text-meta` tetap benar kalau angkanya suatu hari diganti.
      fontSize: {
        label: ['11px', '16px'],
        meta: ['12px', '16px'],
        isi: ['13px', '18px'],
        dasar: ['14px', '20px'],
        'judul-modal': ['18px', '24px'],
        wordmark: ['20px', '28px'],
        judul: ['24px', '32px'],
      },
      letterSpacing: {
        label: '.06em',
        kolom: '.04em',
      },
      // Paragraf keterangan dibatasi ±75 huruf per baris supaya tetap enak
      // dibaca walau area kerjanya selebar 1600px (lihat hrd/_ui/Wadah.ts).
      maxWidth: {
        baca: '75ch',
      },
      boxShadow: {
        kartu: '0 1px 3px 0 rgb(0 0 0 / 0.1)',
      },
      colors: {
        brand: BRAND,
        soil: { ...SOIL, DEFAULT: SOIL[600] },
        tinta: { DEFAULT: TINTA.utama, redup: TINTA.redup },
        /**
         * Warna status. Nilainya baku dan TIDAK boleh dipakai sebagai warna
         * dekorasi atau seri data — supaya merah selalu berarti bermasalah.
         * Selalu dipasangkan dengan teks/ikon, tidak pernah warna saja.
         *
         * `good` sengaja dibuat lebih terang dan lebih kuning daripada
         * brand-600: keduanya hijau, dan lencana "baik" harus tetap terbaca
         * sebagai status, bukan sebagai warna perusahaan.
         */
        status: STATUS,
        // Mockup tab Interview (9j, keputusan pemilik 5 November 2026) — lihat warna.ts.
        arang: ARANG,
        bilah: BILAH,
        biru: BIRU,
        bata: BATA,
        daun: DAUN,
        // Pop-up HRD & /u — nilai persis mockup pemilik (putaran 5). Lihat warna.ts.
        jendela: JENDELA,
      },
    },
  },
  plugins: [],
};

export default config;
