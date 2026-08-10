/** @type {import('next').NextConfig} */

/**
 * Header keamanan.
 *
 * Semuanya berupa perintah ke browser, bukan ke server — gunanya mempersempit
 * apa yang bisa dilakukan halaman ini kalau ada celah lain yang terlewat.
 *
 * Content-Security-Policy sengaja BELUM dipasang: Next App Router menyisipkan
 * script inline untuk hydration, jadi CSP yang benar butuh nonce per request
 * lewat middleware. Memasang CSP setengah jadi (`unsafe-inline`) tidak menambah
 * perlindungan apa pun tapi terlihat seolah sudah aman.
 */
const securityHeaders = [
  // Halaman ini tidak boleh dibingkai situs lain — mencegah klik yang
  // sebenarnya mengenai tombol tersembunyi di halaman HRD.
  { key: 'X-Frame-Options', value: 'DENY' },
  // Browser tidak boleh menebak-nebak tipe berkas. Penting untuk lampiran CV,
  // yang selalu dikirim sebagai unduhan.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Link kandidat mengandung tanda tangan di URL-nya; jangan sampai ikut
  // terkirim sebagai referer ke situs luar.
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  // Wajib HTTPS selama dua tahun ke depan, termasuk subdomain.
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
];

const nextConfig = {
  reactStrictMode: true,
  // Versi Next & server tidak perlu diumumkan ke penyerang.
  poweredByHeader: false,
  experimental: {
    // Body kecil saja — semua submit test berupa JSON ringkas.
    serverActions: { bodySizeLimit: '1mb' },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
