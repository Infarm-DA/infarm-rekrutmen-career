import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertAttemptOpen, resolveCandidateSession, timeState } from '@/lib/candidate-session';

/**
 * Heartbeat: client menanyakan sisa waktu ke server secara berkala.
 * Jam client tidak dipercaya — kalau server bilang habis, client wajib
 * menghentikan test. Endpoint ini juga yang menutup attempt saat kandidat
 * masih membuka halaman melewati deadline.
 */
export async function GET(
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

  const state = await assertAttemptOpen(params.attemptId);

  await prisma.testAttempt
    .update({ where: { id: params.attemptId }, data: { lastHeartbeatAt: new Date() } })
    .catch(() => undefined);

  return NextResponse.json({
    open: state.open,
    reason: state.reason,
    status: state.attempt.status,
    time: timeState(state.attempt),
    /**
     * Jam server apa adanya.
     *
     * Dibutuhkan CFIT: batas tiap bagian datang dari server sebagai waktu
     * mutlak, jadi menghitung sisanya dengan jam browser apa adanya akan salah
     * sebanyak selisih kedua jam itu. Runner memakai ini untuk mengukur
     * selisihnya, bukan untuk menggantikan `time.remainingSeconds`.
     *
     * Bukan kebocoran apa pun — jam sekarang sudah ada di header `Date` setiap
     * jawaban HTTP.
     */
    serverNow: new Date().toISOString(),
  });
}
