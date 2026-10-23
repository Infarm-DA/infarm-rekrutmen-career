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
  // Tidak ada satu halaman pun di aplikasi ini yang pantas muncul di hasil
  // pencarian. Yang paling berbahaya adalah link kandidat: tanda tangannya ada
  // di URL, jadi satu link yang terindeks sama dengan sesi test yang terbuka
  // untuk umum. Link bisa bocor tanpa ada yang salah — kandidat menempelkannya
  // di forum, atau toolbar peramban mengirimkan alamat yang dibuka.
  //
  // Sengaja lewat header, BUKAN robots.txt: `Disallow` justru membuat perayap
  // tidak pernah membuka halamannya, sehingga larangan indeksnya tidak terbaca,
  // dan alamatnya tetap bisa muncul kalau ditemukan dari tautan lain.
  { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' },
];

const nextConfig = {
  reactStrictMode: true,
  // `uji:alur` menyalakan server staging dengan folder build sendiri
  // (`.next-uji`). Tanpa itu ia menimpa `.next/` milik `npm run dev` yang
  // sedang berjalan, dan server itu mati dengan 500 di setiap halaman.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Versi Next & server tidak perlu diumumkan ke penyerang.
  poweredByHeader: false,
  // Paket huruf `geist` memanggil next/font/local dari dalam node_modules, dan
  // Next di bawah 15 tidak mentranspilasinya sendiri — tanpa baris ini build
  // gagal dengan "localFont is not a function".
  transpilePackages: ['geist'],
  experimental: {
    // Body kecil saja — semua submit test berupa JSON ringkas.
    serverActions: { bodySizeLimit: '1mb' },
    /**
     * Gambar soal & video instruksi CFIT ikut terkirim ke Vercel.
     *
     * Berkasnya sengaja di luar `public/` (lihat `src/lib/cfit-gambar.ts` dan
     * `src/lib/cfit-video.ts`), dan Next hanya menyertakan berkas yang bisa ia
     * lacak dari kode. Nama berkasnya di sini dirangkai saat berjalan, jadi tidak
     * ada yang bisa dilacak — tanpa baris ini, berkasnya ada saat `npm run dev`
     * dan HILANG di produksi. Kegagalannya pun tidak terlihat sampai ada kandidat
     * yang membuka tesnya dan menemukan kotak kosong.
     */
    outputFileTracingIncludes: {
      // GAMBAR SOAL CFIT — SEMENTARA, Deploy 1 Tahap H6 (27 Oktober 2026).
      //
      // Gambarnya sekarang dilayani dari bucket PRIVAT Supabase `soal-cfit`
      // (`src/lib/cfit-gambar.ts`). Berkas repo di bawah ini hanya CADANGAN
      // selama pemindahan: soal yang belum punya baris di bucket, atau Supabase
      // yang tidak menjawab. Kelima baris cfit di sini DIBUANG di Deploy 2,
      // HANYA setelah `npm run periksa:gambar-cfit` bersih di produksi dan
      // Simulasi "sama persis" menampilkan seluruh gambarnya.
      '/api/candidate/[token]/attempt/[attemptId]/gambar/[nomor]': [
        './prisma/data/cfit/**',
        './prisma/data/cfit-contoh/**',
      ],
      // Video instruksi TIDAK disertakan lagi (14 September 2026): pindah ke
      // Supabase Storage, dan route videonya cuma mengarahkan ke sana. Lihat
      // `src/lib/video-instruksi.ts`.
      '/api/hrd/cfit/gambar/[nomor]': ['./prisma/data/cfit/**', './prisma/data/cfit-contoh/**'],
      '/api/hrd/psikotes/cfit/gambar/[id]': ['./prisma/data/cfit/**', './prisma/data/cfit-contoh/**'],
      // Bank soal & panel Kelengkapan membaca lebar berkas repo untuk soal yang
      // belum punya baris di bucket.
      '/hrd/psikotes/cfit': ['./prisma/data/cfit/**', './prisma/data/cfit-contoh/**'],
      // Psikotes → Tes: panel Kelengkapan membandingkan norma aktif dengan berkas
      // repo ("norma ≠ berkas repo", 22 Okt 2026) — tanpa ini sidiknya tak terbaca
      // di produksi dan butirnya diam.
      '/hrd/psikotes': [
        './prisma/data/cfit/**',
        './prisma/data/papi-norms.csv',
        './prisma/data/disc-norms-conversion.csv',
        './prisma/data/disc-norms-line3.csv',
        './prisma/data/kraepelin-norma.csv',
        './prisma/data/cfit-norma.csv',
        // Tafsir berversi (1 November 2026): sidik berkas tafsir repo — "tafsir ≠
        // berkas repo" dan kotak sama/berbeda di halaman Norma & tafsir.
        './prisma/data/papi-factors.txt',
        './prisma/data/belbin-roles.txt',
        './prisma/data/disc-profile-rules.json',
        './prisma/data/disc-profiles.txt',
        './prisma/data/kraepelin-interpretasi.json',
        './prisma/data/cfit-kategori.json',
      ],
      // Psikotes → Norma membandingkan sidik versi berlaku dengan berkas norma di
      // repo (Tahap H5). Tanpa baris ini produksi tidak bisa membacanya, dan
      // layar berbunyi "tidak terbaca" — bukan "sama" atau "berbeda".
      '/hrd/psikotes/norma/[kode]': [
        './prisma/data/papi-norms.csv',
        './prisma/data/disc-norms-conversion.csv',
        './prisma/data/disc-norms-line3.csv',
        './prisma/data/kraepelin-norma.csv',
        './prisma/data/cfit-norma.csv',
        // Tafsir berversi (1 November 2026): sidik berkas tafsir repo — "tafsir ≠
        // berkas repo" dan kotak sama/berbeda di halaman Norma & tafsir.
        './prisma/data/papi-factors.txt',
        './prisma/data/belbin-roles.txt',
        './prisma/data/disc-profile-rules.json',
        './prisma/data/disc-profiles.txt',
        './prisma/data/kraepelin-interpretasi.json',
        './prisma/data/cfit-kategori.json',
      ],
    },
    /**
     * Yang TIDAK boleh ikut ke function mana pun (23 Oktober 2026).
     *
     * `cfit-gambar.ts` membaca `join(process.cwd(), …)` dengan nama yang
     * dirangkai saat berjalan. Pelacak berkas Next tidak bisa menebaknya, lalu
     * menyeret SELURUH folder proyek ke function yang memakainya (halaman Bank
     * soal CFIT, Psikotes, dan route gambar & kunci CFIT) — `docs/`, `src/`,
     * `scripts/`, dan cache build `.next/cache` yang dipulihkan Vercel sebelum
     * build. Diukur di build lokal dengan cache: ±269 MB per function, padahal
     * yang lain ±0,2–3 MB, dan itu tersimpan di setiap deployment (Functions
     * Storage). Yang benar-benar dibaca saat berjalan sudah disebut tegas di
     * `outputFileTracingIncludes`, jadi tidak ada yang hilang.
     *
     * Jangan menambahkan `prisma/data/**` ke sini — norma, tafsir, dan gambar
     * CFIT dibaca saat berjalan. Hilang setelah "Deploy 2" Tahap H6 membuang
     * cadangan berkas repo di `cfit-gambar.ts`; daftarnya boleh tetap tinggal.
     */
    outputFileTracingExcludes: {
      // '**', bukan '*': kuncinya dicocokkan dengan alamat route, dan '*' tidak
      // melewati garis miring — sempat dipasang begitu dan tidak berakibat apa pun.
      '**': [
        './.git/**',
        // Hanya cache — kode function sendiri ada di .next/server.
        './.next/cache/**',
        './.next-*/**',
        './.vercel/**',
        './src/**',
        './scripts/**',
        './uji/**',
        './docs/**',
        './ui-reference/**',
        './prisma/migrations/**',
        './**/*.md',
        './**/*.tsbuildinfo',
        './package-lock.json',
      ],
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  /**
   * Alamat lama halaman HRD (20 Oktober 2026, keputusan bagian 9a): empat menu
   * digabung jadi Pengaturan lowongan dan Psikotes. Tautannya sudah tersimpan
   * di catatan orang, jadi alamatnya tetap bisa dibuka — dialihkan, bukan 404.
   *
   * PERMANEN (308) sejak 22 Oktober 2026, setelah isi H2–H6 final. Dulu 307
   * karena tujuannya masih bisa bergeser. 308 DISIMPAN peramban: kalau suatu
   * hari tujuannya harus berubah lagi, buat alamat baru — jangan menggeser
   * baris ini, karena peramban yang sudah menyimpannya tidak akan bertanya.
   *
   * Query alamat lama ikut diteruskan Next, tapi `tab` milik TUJUAN yang
   * menang (Next 14.2, `prepare-destination`): halaman lama tidak pernah
   * memakai `?tab=`, jadi `?tab=` apa pun di alamat lama tetap mendarat di
   * tab yang benar. `uji/alur/06-alamat.spec.ts` menguncinya.
   */
  async redirects() {
    return [
      { source: '/hrd/lowongan', destination: '/hrd/pengaturan-lowongan?tab=lowongan', permanent: true },
      { source: '/hrd/screening', destination: '/hrd/pengaturan-lowongan?tab=dokumen', permanent: true },
      { source: '/hrd/tes', destination: '/hrd/psikotes?tab=tes', permanent: true },
      { source: '/hrd/simulasi', destination: '/hrd/psikotes?tab=simulasi', permanent: true },
    ];
  },
};

export default nextConfig;
