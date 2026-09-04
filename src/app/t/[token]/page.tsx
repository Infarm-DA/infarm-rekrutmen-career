import Link from 'next/link';
import { headers } from 'next/headers';
import { AttemptStatus } from '@prisma/client';
import {
  bolehBukaAttempt,
  isAttemptFinished,
  resolveCandidateSession,
  touchAccess,
  type SessionGuardError,
} from '@/lib/candidate-session';
import { namaUntukKandidat } from '@/lib/nama-tes';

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
          const finished = isAttemptFinished(attempt.status);
          const izin = bolehBukaAttempt(session, attempt.id);
          // Urutan test bebas — yang mengunci hanya formulir yang belum diisi,
          // dan test lain yang timernya sedang berjalan.
          const alasanKunci = !profileDone
            ? 'Isi formulir data diri dulu.'
            : izin.boleh || finished
              ? null
              : izin.pesan;

          return (
            <li key={attempt.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {i + 2}. {namaUntukKandidat(attempt.testDefinition.code, i + 1)}
                  </p>
                  {/* LAMANYA TES TIDAK DISEBUT DI SINI (4 September 2026,
                      keputusan HRD). Yang tampil hanya keadaannya.

                      Angka waktu cuma ada satu tempat sekarang: hitungan mundur
                      di halaman pengerjaannya. Sebelumnya ia muncul di tiga
                      layar dengan tiga arti yang berbeda — dan pada CFIT
                      angkanya bahkan bukan lama tesnya melainkan batas luar 45
                      menit, sehingga kandidat mengatur tempo untuk waktu yang
                      tidak pernah ia punya. */}
                  <p className="text-sm text-slate-500">
                    {finished
                      ? 'Selesai'
                      : attempt.status === AttemptStatus.IN_PROGRESS
                        ? 'Sedang dikerjakan'
                        : 'Belum dimulai'}
                  </p>
                </div>
                {!finished && !alasanKunci && (
                  <Link
                    href={`/t/${params.token}/test/${attempt.id}`}
                    className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
                  >
                    {attempt.status === AttemptStatus.IN_PROGRESS ? 'Lanjutkan' : 'Mulai'}
                  </Link>
                )}
              </div>
              {/* Alasannya ditulis di tempat tombolnya, bukan baru muncul
                  setelah diklik — tombol yang hilang tanpa penjelasan terbaca
                  sebagai aplikasi rusak. */}
              {alasanKunci && !finished && (
                <p className="mt-2 rounded bg-slate-50 p-2.5 text-xs text-slate-500">
                  {alasanKunci}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <p className="mt-6 text-sm text-slate-500">
        Test boleh dikerjakan dalam urutan mana pun — silakan mulai dari yang Anda mau. Yang perlu
        diperhatikan: begitu sebuah test dimulai, waktunya berjalan terus sampai habis, jadi
        selesaikan dulu sebelum berpindah ke test lain.
      </p>
      <p className="mt-2 text-sm text-slate-500">
        Batas waktu dihitung di server. Begitu waktu habis, jawaban Anda otomatis terkirim dan test
        tidak dapat dibuka lagi. Jangan menutup browser saat mengerjakan.
      </p>
    </main>
  );
}
