import { requireAdmin } from '@/lib/guards';
import { listHrdUsers } from '@/lib/users';
import UserManager from './UserManager';

export const dynamic = 'force-dynamic';

export default async function PenggunaPage() {
  const admin = await requireAdmin();
  const users = await listHrdUsers();

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold">Pengguna</h1>
      <p className="mt-1 text-sm text-slate-500">
        Akun yang bisa masuk ke dashboard HRD. Kandidat tidak punya akun — mereka memakai link
        undangan, jadi tidak akan pernah muncul di daftar ini.
      </p>

      <div className="mt-6">
        <UserManager users={users} currentUserId={admin.id} />
      </div>

      <p className="mt-6 text-xs text-slate-400">
        Menonaktifkan akun berlaku seketika, termasuk untuk orang yang sedang membuka aplikasi.
        Mengganti password tidak memutus sesi yang sedang berjalan.
      </p>
    </main>
  );
}
