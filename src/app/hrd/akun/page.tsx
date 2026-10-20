import { requireHrd } from '@/lib/guards';
import { roleLabel } from '@/lib/labels';
import PasswordForm from './PasswordForm';
import { PageHeader } from '../_ui/StatTile';

export const dynamic = 'force-dynamic';

export default async function AkunPage() {
  const user = await requireHrd();

  return (
    <main className="mx-auto w-full max-w-[1240px] px-5 pb-10 pt-6">
      <PageHeader
        judul="Akun saya"
        keterangan={`${user.name} · ${user.email} · ${roleLabel[user.role]}`}
      />

      <h2 className="mt-6 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
        Ganti password
      </h2>
      <div className="mt-2">
        <PasswordForm />
      </div>
    </main>
  );
}
