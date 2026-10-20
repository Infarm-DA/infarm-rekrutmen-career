import { requireAdmin } from '@/lib/guards';
import { listHrdUsers } from '@/lib/users';
import UserManager from './UserManager';
import { PageHeader } from '../_ui/StatTile';

export const dynamic = 'force-dynamic';

export default async function PenggunaPage() {
  const admin = await requireAdmin();
  const users = await listHrdUsers();

  return (
    <main className="mx-auto w-full max-w-[1240px] px-5 pb-10 pt-6">
      <PageHeader
        judul="Pengguna"
        keterangan="Akun yang bisa masuk ke dashboard HRD. Kandidat tidak punya akun — mereka memakai link undangan, jadi tidak akan pernah muncul di daftar ini."
      />

      <div className="mt-6">
        <UserManager users={users} currentUserId={admin.id} />
      </div>

      <p className="mt-6 text-xs text-zinc-400">
        Menonaktifkan akun berlaku seketika, termasuk untuk orang yang sedang membuka aplikasi.
        Mengganti password tidak memutus sesi yang sedang berjalan.
      </p>
    </main>
  );
}
