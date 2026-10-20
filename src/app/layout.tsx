import type { Metadata, Viewport } from 'next';
import { Montserrat } from 'next/font/google';
import { GeistSans } from 'geist/font/sans';
import './globals.css';

/**
 * Dua huruf (20 Oktober 2026, mockup Oktober): Geist untuk teks dasar,
 * Montserrat untuk judul dan wordmark.
 *
 * Keduanya dimuat lewat next/font, bukan lewat <link> ke Google Fonts. Geist
 * datang dari paket resmi `geist` (next/font/local) karena next/font/google di
 * Next 14.2 belum mengenalnya; Montserrat dari next/font/google, yang mengunduh
 * berkasnya saat BUILD, bukan saat halaman dibuka.
 *
 * Berkas fontnya ikut diterbitkan bersama aplikasi, jadi tidak ada permintaan
 * ke server luar saat halaman dibuka — halaman test kandidat tetap tampil benar
 * walau koneksi mereka terbatas, dan alamat halaman tidak bocor ke pihak ketiga.
 *
 * `display: swap` membuat teks langsung terbaca memakai huruf cadangan selama
 * font utama masih dimuat. Untuk halaman test yang berbatas waktu, tulisan yang
 * telat muncul berarti waktu kandidat terbuang.
 */
const montserrat = Montserrat({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-montserrat',
});

export const metadata: Metadata = {
  title: 'Test Rekrutmen — Infarm',
  description: 'Platform test rekrutmen online Infarm',
  robots: { index: false, follow: false },
};

/** `<meta name="color-scheme" content="only light">` — lihat catatan di globals.css. */
export const viewport: Viewport = {
  colorScheme: 'only light',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${GeistSans.variable} ${montserrat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
