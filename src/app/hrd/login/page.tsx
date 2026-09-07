import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { FormMasuk } from './FormMasuk';

/**
 * Halaman masuk HRD.
 *
 * ## Kenapa halamannya server component sekarang (7 September 2026)
 *
 * Sebelum ini seluruh halaman `'use client'` tanpa memeriksa sesi sama sekali,
 * jadi membuka `/hrd/login` selagi SUDAH masuk menggambar formulir masuk **di
 * dalam kerangka dashboard**: sidebar hijau lengkap dengan menu, bilah atas
 * yang menyebut "Admin Infarm", dan kotak "Masuk untuk melihat hasil test
 * kandidat" di tengahnya. Layout memang menyembunyikan sidebar saat tidak ada
 * sesi (`if (!session?.user) return <>{children}</>`), tapi di sini sesinya ADA
 * — yang keliru justru halamannya, yang tetap meminta orang masuk padahal ia
 * sudah masuk.
 *
 * Tidak ada error yang muncul saat itu terjadi. Yang melihatnya menyimpulkan
 * sesinya putus, lalu mengetik ulang email dan sandinya — dan kalau salah
 * ketik, ia menerima "Email atau password salah" untuk akun yang sedang
 * dipakainya sendiri.
 *
 * Formulirnya sendiri tetap komponen klien (`FormMasuk`) — ia butuh state untuk
 * kotak isian, tombol lihat sandi, dan pesan kesalahannya.
 */
export const dynamic = 'force-dynamic';

export default async function HalamanMasuk() {
  const session = await getServerSession(authOptions);

  /**
   * Sudah masuk -> langsung ke dashboard.
   *
   * `redirect()` di server, bukan pengalihan di browser: yang di browser baru
   * berjalan setelah halaman masuk tergambar, jadi formulirnya sempat berkelip
   * lebih dulu — persis pemandangan yang hendak dihilangkan.
   */
  if (session?.user) redirect('/hrd');

  return <FormMasuk />;
}
