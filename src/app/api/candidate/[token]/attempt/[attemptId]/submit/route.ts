import { NextResponse } from 'next/server';
import { closeAttempt, resolveCandidateSession } from '@/lib/candidate-session';

/**
 * Submit test. Tidak menghitung skor — hanya menutup attempt dan membuat
 * TestResult berstatus PENDING_CALCULATION. Jawaban mentah tetap utuh.
 */
export async function POST(
  _req: Request,
  { params }: { params: { token: string; attemptId: string } },
) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }

  const attempt = await closeAttempt(params.attemptId, 'MANUAL');
  return NextResponse.json({ ok: true, status: attempt.status });
}
