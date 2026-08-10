import { requireHrd } from '@/lib/guards';
import { roleLabel } from '@/lib/labels';
import PasswordForm from './PasswordForm';
import { PageHeader } from '../_ui/StatTile';

export const dynamic = 'force-dynamic';

export default async function AkunPage() {
  const user = await requireHrd();

  return (
    <main className="mx-auto max-w-6xl p-6 lg:p-8">
      <PageHeader
        judul="Akun saya"
        keterangan={`${user.name} · ${user.email} · ${roleLabel[user.role]}`}
      />

      <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Ganti password
      </h2>
      <div className="mt-2">
        <PasswordForm />
      </div>
    </main>
  );
}
