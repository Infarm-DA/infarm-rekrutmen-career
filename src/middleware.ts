import { NextResponse } from 'next/server';
import { withAuth } from 'next-auth/middleware';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

/**
 * Semua /hrd/** dan /api/hrd/** butuh login. Halaman kandidat (/t/**) sama
 * sekali tidak lewat sini — aksesnya divalidasi via signed token per request.
 *
 * T015 (18 November 2026): /api/hrd/** tanpa sesi login dijawab **401 JSON**
 * berisi `PESAN_SESI_HABIS`, bukan dialihkan ke halaman login. Dulu `fetch` di
 * jendela yang masih terbuka mengikuti pengalihan, menerima HTML halaman login
 * (status 200), lalu jendelanya membaca "berhasil" atau galat tanpa arti — dan
 * isian yang sedang diketik hilang begitu halamannya ikut berpindah. Sekarang
 * setiap jendela menampilkan pesan route-nya apa adanya (pola yang sudah
 * dipakai guard route untuk akun nonaktif), dan isiannya tetap di tempat.
 * Halaman /hrd/** tetap dialihkan ke login seperti biasa.
 */
export default withAuth(
  function middleware(req) {
    if (req.nextUrl.pathname.startsWith('/api/hrd') && !req.nextauth.token) {
      return NextResponse.json({ message: PESAN_SESI_HABIS, code: 'SESI_HABIS' }, { status: 401 });
    }
    return NextResponse.next();
  },
  {
    pages: { signIn: '/hrd/login' },
    callbacks: {
      // API dibiarkan masuk ke fungsi di atas supaya bisa dijawab 401 JSON;
      // halaman tanpa token tetap dialihkan withAuth ke login.
      authorized: ({ req, token }) => req.nextUrl.pathname.startsWith('/api/hrd') || Boolean(token),
    },
  },
);

export const config = {
  matcher: ['/hrd/:path((?!login).*)', '/hrd', '/api/hrd/:path*'],
};
