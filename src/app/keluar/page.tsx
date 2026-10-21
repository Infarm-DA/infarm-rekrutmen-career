import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { KartuAkses } from '../hrd/login/KartuAkses';
import { kelasTombol } from '../hrd/_ui/Tombol';
import { TombolKeluar } from './TombolKeluar';

export const dynamic = 'force-dynamic';

/**
 * Penegasan keluar HRD (21 Oktober 2026) — menggantikan halaman bawaan
 * NextAuth lewat `pages.signOut` di `auth.ts`, jadi tautan lama
 * `/api/auth/signout` pun mendarat di sini.
 *
 * Di LUAR `/hrd` dengan sengaja: layout `/hrd` menggambar bilah atas setiap
 * kali ada sesi, dan halaman ini justru dibuka selagi sesi masih ada —
 * kartunya akan terjepit di bawah menu, tidak lagi sewajah halaman masuk.
 *
 * Tetap menanyakan dulu, tidak langsung keluar: butir "Keluar" berdempetan
 * dengan "Akun saya" di menu yang sama, dan salah tekan di sana membuang
 * pekerjaan yang belum disimpan (pop-up yang sedang diisi, antrean WhatsApp).
 */
export default async function HalamanKeluar() {
  const session = await getServerSession(authOptions);
  // Sudah keluar -> tidak ada yang perlu ditegaskan.
  if (!session?.user) redirect('/hrd/login');

  return (
    <KartuAkses>
      <h1 className="text-center text-judul font-bold tracking-tight text-tinta">
        Keluar dari Infarm Rekrutmen?
      </h1>
      <p className="mt-1.5 text-center text-dasar text-tinta-redup">
        Anda masuk sebagai{' '}
        <span className="font-medium text-tinta">{session.user.email ?? session.user.name}</span>.
        Pekerjaan yang belum disimpan akan hilang.
      </p>

      <div className="mt-8 space-y-3">
        <TombolKeluar />
        <Link href="/hrd" className={kelasTombol('sekunder', 'besar', 'w-full text-dasar')}>
          Batal, kembali ke dashboard
        </Link>
      </div>
    </KartuAkses>
  );
}
