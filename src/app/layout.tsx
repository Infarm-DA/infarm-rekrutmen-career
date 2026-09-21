import type { Metadata, Viewport } from 'next';
import { Montserrat } from 'next/font/google';
import './globals.css';

/**
 * Montserrat dimuat lewat next/font, bukan lewat <link> ke Google Fonts.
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
    <html lang="id" className={montserrat.variable}>
      <body>{children}</body>
    </html>
  );
}
