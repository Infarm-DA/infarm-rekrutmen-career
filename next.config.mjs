import { readdirSync } from 'node:fs';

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
  // BUG-026: lapisan minimal sambil menunggu CSP ber-nonce. Tidak menyentuh
  // script/style (itu yang menuntut nonce), hanya yang bisa dikunci tanpa
  // mematahkan apa pun: plugin, <base> sisipan, dibingkai situs lain, dan
  // iframe selain pemutar YouTube (PemutarVideo, youtube-nocookie).
  {
    key: 'Content-Security-Policy',
    value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; frame-src https://www.youtube-nocookie.com",
  },
  // Jendela lain (wa.me, tab CV) tidak mendapat pegangan ke jendela ini.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

/**
 * Gambar soal CFIT hanya boleh dimuat halaman aplikasi ini sendiri (BUG-026).
 * Sengaja TIDAK untuk semua jalur: logo di surat dimuat klien email dari
 * domain lain, dan CORP same-origin di sana mematahkannya.
 */
const gambarSoal = [{ key: 'Cross-Origin-Resource-Policy', value: 'same-origin' }];

/** Gambar soal CFIT dari berkas repo — HANYA build Preview Vercel (lihat outputFileTracingIncludes). */
const BERKAS_CFIT = ['./prisma/data/cfit/**', './prisma/data/cfit-contoh/**'];
/**
 * Kapan berkas gambar CFIT ikut paket (P4, 20 November 2026). Dulu HANYA
 * `VERCEL_ENV === 'preview'` — variabel SISTEM Vercel, yang baru terbaca saat
 * build kalau "Automatically expose System Environment Variables" menyala.
 * Preview 3196b9b membuktikan berkasnya tidak ikut (/api/hrd/cfit/gambar/1 →
 * 404). Sekarang juga `APP_LINGKUNGAN === 'staging'`: variabel Preview yang
 * diisi sendiri, jadi selalu terbaca saat build. Production tidak pernah
 * `APP_LINGKUNGAN=staging` (boot menolak ref produksi di lingkungan uji), jadi
 * paket Production tetap kosong dari berkas ini.
 */
export const BUILD_LINGKUNGAN_UJI = process.env.VERCEL_ENV === 'preview' || process.env.APP_LINGKUNGAN === 'staging';
export const GAMBAR_CFIT_PREVIEW =
  BUILD_LINGKUNGAN_UJI
    ? {
        '/api/candidate/[token]/attempt/[attemptId]/gambar/[nomor]': BERKAS_CFIT,
        '/api/hrd/cfit/gambar/[nomor]': BERKAS_CFIT,
        '/api/hrd/psikotes/cfit/gambar/[id]': BERKAS_CFIT,
      }
    : {};

/**
 * Satu baris log build (P4, 20 November 2026) supaya keadaan paket CFIT terbaca di
 * log build Vercel tanpa membuka Env Vars. Aman: hanya ya/tidak, nama sumber
 * syaratnya, dan JUMLAH berkas gambar yang ada di mesin build — tidak ada nilai
 * rahasia. `jpg=0` di Preview berarti berkasnya memang tidak ada di checkout
 * (gambar CFIT di-.gitignore sejak 30 Oktober 2026), bukan salah aturan tracing.
 */
function hitungJpg(folder) {
  try {
    return readdirSync(folder).filter((f) => f.toLowerCase().endsWith('.jpg')).length;
  } catch {
    return 0;
  }
}
if (process.env.NEXT_PHASE === 'phase-production-build' || process.argv.includes('build')) {
  const sumber = [process.env.VERCEL_ENV ? `VERCEL_ENV=${process.env.VERCEL_ENV}` : 'VERCEL_ENV kosong', process.env.APP_LINGKUNGAN ? `APP_LINGKUNGAN=${process.env.APP_LINGKUNGAN}` : 'APP_LINGKUNGAN kosong'];
  console.log(
    `[cfit-paket] sertakan=${BUILD_LINGKUNGAN_UJI ? 'ya' : 'tidak'} · ${sumber.join(' · ')} · jpg cfit=${hitungJpg('prisma/data/cfit')} · jpg cfit-contoh=${hitungJpg('prisma/data/cfit-contoh')}`,
  );
}

const nextConfig = {
  reactStrictMode: true,
  // `uji:alur` menyalakan server staging dengan folder build sendiri
  // (`.next-uji`). Tanpa itu ia menimpa `.next/` milik `npm run dev` yang
  // sedang berjalan, dan server itu mati dengan 500 di setiap halaman.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Versi Next & server tidak perlu diumumkan ke penyerang.
  poweredByHeader: false,
  // Image Optimization dimatikan: tidak ada satu pun pemakai `next/image`, dan
  // optimizer next@14 membawa dua RCE (GHSA-2xp9-vwfh-vxw4 AVIF,
  // GHSA-2464-fhr4-w9xw SVG). Endpoint yang tidak dipakai tidak perlu terbuka.
  images: { unoptimized: true },
  // Paket huruf `geist` memanggil next/font/local dari dalam node_modules, dan
  // Next di bawah 15 tidak mentranspilasinya sendiri — tanpa baris ini build
  // gagal dengan "localFont is not a function".
  transpilePackages: ['geist'],
  experimental: {
    // Body kecil saja — semua submit test berupa JSON ringkas.
    serverActions: { bodySizeLimit: '1mb' },
    /**
     * Cache router peramban untuk halaman dinamis: 30 detik, bawaan Next 14
     * (keputusan pemilik 1 Desember 2026, upgrade ke Next 15 — Next 15
     * menurunkannya jadi 0).
     *
     * DIUKUR TIDAK BERPENGARUH di Progress rekrutmen (build produksi, 1 Desember
     * 2026): kembali ke tab dalam < 30 detik tetap memuat ulang dari server di
     * Next 15, sedangkan Next 14 memakai cache. Angkanya masuk bundel klien;
     * penyebabnya belum ditelusuri (dugaan: `force-dynamic` + cara tab
     * melakukan prefetch). Pemilik menerima perilaku Next 15 (data selalu
     * segar). Dibiarkan karena tidak merugikan — jangan dikira sudah bekerja.
     */
    staleTimes: { dynamic: 30 },
  },
  // Next 15: kedua kunci tracing pindah dari `experimental` ke tingkat atas. Di
  // dalam `experimental` keduanya DIABAIKAN (peringatan "Unrecognized key") —
  // dan berkas norma/tafsir tidak ikut terbit.
  /**
   * Berkas `prisma/data/` yang dibaca saat berjalan ikut terkirim ke Vercel.
   *
   * Next hanya menyertakan berkas yang bisa ia lacak dari kode. Nama berkasnya
   * di sini dirangkai saat berjalan, jadi tidak ada yang bisa dilacak — tanpa
   * baris ini, berkasnya ada saat `npm run dev` dan HILANG di produksi.
   *
   * Gambar soal CFIT TIDAK disebut lagi (Deploy 2 Tahap H6): produksi
   * melayaninya dari bucket privat Supabase `soal-cfit`; berkas repo hanya
   * dibaca di lingkungan uji (`lingkunganUji()`) di laptop. Preview Vercel juga
   * lingkungan uji: tanpa pengecualian di bawah, gambar CFIT di sana 404.
   *
   * KECUALI build PREVIEW (20 November 2026, temuan uji manual A1): Preview
   * memakai database staging, yang barisnya menunjuk berkas bucket PRODUKSI
   * (staging:salin-psikotes tidak menyalin berkasnya), jadi satu-satunya
   * sumber gambar di sana berkas repo. `GAMBAR_CFIT_PREVIEW` kosong di build
   * Production — paket function produksi tidak berubah.
   */
  outputFileTracingIncludes: {
    ...GAMBAR_CFIT_PREVIEW,
    // Video instruksi TIDAK disertakan lagi (14 September 2026): pindah ke
    // Supabase Storage, dan route videonya cuma mengarahkan ke sana. Lihat
    // `src/lib/video-instruksi.ts`.
    // Psikotes → Tes: panel Kelengkapan membandingkan norma aktif dengan berkas
    // repo ("norma ≠ berkas repo", 22 Okt 2026) — tanpa ini sidiknya tak terbaca
    // di produksi dan butirnya diam.
    '/hrd/psikotes': [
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
   * Jangan menambahkan `prisma/data/**` ke sini — norma & tafsir dibaca saat
   * berjalan. Sejak "Deploy 2" Tahap H6 produksi tidak membaca gambar CFIT
   * dari disk, tapi `join(process.cwd(), …)` itu MASIH ada di `cfit-gambar.ts`
   * untuk lingkungan uji, jadi pengecualian ini tetap perlu sampai jalur itu
   * dibuang.
   */
  outputFileTracingExcludes: {
    // '**', bukan '*': kuncinya dicocokkan dengan alamat route, dan '*' tidak
    // melewati garis miring — sempat dipasang begitu dan tidak berakibat apa pun.
    '**': [
      './.git/**',
      // Hanya cache — kode function sendiri ada di .next/server.
      './.next/cache/**',
      // Next 16 (1 Desember 2026): berkas kunci build, dihapus sendiri di akhir
      // `next build`. Route CFIT yang menjejak seluruh proyek ikut mencatatnya,
      // lalu build Vercel gagal "ENOENT … lstat '/vercel/path0/.next/lock'".
      './.next/lock',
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
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/api/candidate/:token/attempt/:attemptId/gambar/:nomor', headers: gambarSoal },
      { source: '/api/hrd/cfit/gambar/:path*', headers: gambarSoal },
      { source: '/api/hrd/psikotes/cfit/gambar/:path*', headers: gambarSoal },
    ];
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
