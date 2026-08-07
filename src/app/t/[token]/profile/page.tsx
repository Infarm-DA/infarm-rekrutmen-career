import { redirect } from 'next/navigation';
import { resolveCandidateSession } from '@/lib/candidate-session';
import ProfileForm from './ProfileForm';

export const dynamic = 'force-dynamic';

export default async function ProfilePage({ params }: { params: { token: string } }) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) redirect(`/t/${params.token}`);
  if (guard.session.candidateId) redirect(`/t/${params.token}`);

  return (
    <main className="mx-auto min-h-screen max-w-2xl p-6">
      <h1 className="text-xl font-semibold">Formulir Data Diri</h1>
      <p className="mt-1 text-sm text-slate-600">
        Isi dengan data yang benar. Data ini dipakai tim rekrutmen untuk mengidentifikasi hasil test
        Anda.
      </p>
      <ProfileForm token={params.token} defaultEmail={guard.session.invitedEmail ?? ''} />
    </main>
  );
}
