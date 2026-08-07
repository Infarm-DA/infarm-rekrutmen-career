import Link from 'next/link';
import { headers } from 'next/headers';
import { AttemptStatus } from '@prisma/client';
import {
  isAttemptFinished,
  nextAttempt,
  resolveCandidateSession,
  touchAccess,
  type SessionGuardError,
} from '@/lib/candidate-session';

export const dynamic = 'force-dynamic';

const messages: Record<SessionGuardError, string> = {
  INVALID_TOKEN: 'Link tidak valid. Pastikan Anda membuka link lengkap dari email undangan.',
  NOT_FOUND: 'Link tidak ditemukan. Silakan hubungi tim rekrutmen Infarm.',
  EXPIRED: 'Masa berlaku link ini sudah habis. Silakan hubungi tim rekrutmen Infarm.',
  CANCELLED: 'Sesi test ini dibatalkan. Silakan hubungi tim rekrutmen Infarm.',
  ALREADY_COMPLETED: 'Test Anda sudah selesai. Terima kasih.',
};

export default async function SessionLandingPage({ params }: { params: { token: string } }) {
  const guard = await resolveCandidateSession(params.token);

  if (!guard.ok) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
        <div className="w-full rounded-lg border border-slate-200 bg-white p-6">
          <h1 className="mb-2 text-lg font-semibold">Tidak dapat melanjutkan</h1>
          <p className="text-slate-600">{messages[guard.error]}</p>
        </div>
      </main>
    );
  }

  const { session } = guard;
  const h = headers();
  await touchAccess(session.id, h.get('x-forwarded-for'), h.get('user-agent'));

  const profileDone = Boolean(session.candidateId);
  const upcoming = nextAttempt(session);

  return (
    <main className="mx-auto min-h-screen max-w-2xl p-6">
      <h1 className="text-2xl font-semibold">Test Rekrutmen Infarm</h1>
      <p className="mt-1 text-slate-600">
        {session.candidate ? `Halo, ${session.candidate.fullName}.` : 'Selamat datang.'} Ikuti
        tahapan di bawah secara berurutan.
      </p>

      <ol className="mt-6 space-y-3">
        <li className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">1. Formulir data diri</p>
              <p className="text-sm text-slate-500">
                {profileDone ? 'Sudah dilengkapi' : 'Belum diisi'}
              </p>
            </div>
            {!profileDone && (
              <Link
                href={`/t/${params.token}/profile`}
                className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
              >
                Isi sekarang
              </Link>
            )}
          </div>
        </li>

        {session.attempts.map((attempt, i) => {
          const locked = !profileDone || (upcoming && upcoming.id !== attempt.id);
          const finished = isAttemptFinished(attempt.status);
          return (
            <li key={attempt.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">
                    {i + 2}. {attempt.testDefinition.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    Durasi {Math.round(attempt.durationSeconds / 60)} menit ·{' '}
                    {finished
                      ? 'Selesai'
                      : attempt.status === AttemptStatus.IN_PROGRESS
                        ? 'Sedang dikerjakan'
                        : 'Belum dimulai'}
                  </p>
                </div>
                {!finished && !locked && (
                  <Link
                    href={`/t/${params.token}/test/${attempt.id}`}
                    className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
                  >
                    {attempt.status === AttemptStatus.IN_PROGRESS ? 'Lanjutkan' : 'Mulai'}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mt-6 text-sm text-slate-500">
        Setiap test punya batas waktu yang dihitung di server. Begitu waktu habis, jawaban Anda
        otomatis terkirim dan test tidak dapat dibuka lagi. Jangan menutup browser saat mengerjakan.
      </p>
    </main>
  );
}
