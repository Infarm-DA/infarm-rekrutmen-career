import { requireHrd } from '@/lib/guards';
import { roleLabel } from '@/lib/labels';
import PasswordForm from './PasswordForm';

export const dynamic = 'force-dynamic';

export default async function AkunPage() {
  const user = await requireHrd();

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold">Akun saya</h1>
      <p className="mt-1 text-sm text-slate-500">
        {user.name} · {user.email} · {roleLabel[user.role]}
      </p>

      <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Ganti password
      </h2>
      <div className="mt-2">
        <PasswordForm />
      </div>
    </main>
  );
}
