/**
 * Versi deployment yang SEDANG aktif (26 Oktober 2026) — dibaca pemberitahuan
 * "versi baru tersedia" (`src/app/_ui/BannerVersi.tsx`).
 *
 * STATIS per deployment: `force-static` membuat jawabannya ditulis sekali saat
 * `next build`, lalu dilayani CDN Vercel sebagai berkas — tidak ada function
 * yang berjalan per pemeriksaan. Deployment baru membawa berkasnya sendiri,
 * jadi alamat produksi selalu menjawab SHA deployment yang aktif.
 *
 * Browser tidak menyimpannya karena pemanggilnya menambah `?_=<jam>` dan
 * `cache: 'no-store'`; query diabaikan berkas statis, jadi CDN tetap melayani
 * berkas yang sama.
 *
 * Di laptop/staging tanpa `VERCEL_GIT_COMMIT_SHA` jawabannya `null`, dan
 * pemberitahuannya mati diam-diam. Di luar `middleware.ts` (tanpa login):
 * isinya SHA commit, yang memang terbaca di bundel halaman mana pun.
 */
export const dynamic = 'force-static';

export function GET() {
  return Response.json({ versi: process.env.VERCEL_GIT_COMMIT_SHA || null });
}
