import { requireHrd } from '@/lib/guards';
import { roleLabel } from '@/lib/labels';
import PasswordForm from './PasswordForm';
import { PageHeader } from '../_ui/StatTile';
import { KELAS_JUDUL_BAGIAN_S05 } from '../_ui/pola-kelas';

export const dynamic = 'force-dynamic';

export default async function AkunPage() {
  const user = await requireHrd();

  return (
    <div>
      <PageHeader
        judul="Akun saya"
        keterangan={`${user.name} · ${user.email} · ${roleLabel[user.role]}`}
      />

      {/* Pola halaman (mockup H-17, 30 November 2026): judul bagian skala S-05, bukan label 12px abu.
          Susunannya sama dengan BagianHalaman, ditulis langsung supaya halaman ini tidak ikut memuat
          next/link (BagianHalaman tinggal di modul yang mengimpornya). */}
      <section className="mt-8">
        <h2 className={KELAS_JUDUL_BAGIAN_S05}>Ganti password</h2>
        <div className="mt-3">
          <PasswordForm />
        </div>
      </section>
    </div>
  );
}
