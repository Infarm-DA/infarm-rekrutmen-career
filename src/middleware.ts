import { withAuth } from 'next-auth/middleware';

/**
 * Semua /hrd/** dan /api/hrd/** butuh login. Halaman kandidat (/t/**) sama
 * sekali tidak lewat sini — aksesnya divalidasi via signed token per request.
 */
export default withAuth({
  pages: { signIn: '/hrd/login' },
});

export const config = {
  matcher: ['/hrd/:path((?!login).*)', '/hrd', '/api/hrd/:path*'],
};
