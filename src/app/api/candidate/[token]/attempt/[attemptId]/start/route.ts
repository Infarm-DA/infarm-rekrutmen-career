import { NextResponse } from 'next/server';
import {
  bolehBukaAttempt,
  resolveCandidateSession,
  startAttempt,
  timeState,
} from '@/lib/candidate-session';

/** Server yang menetapkan startedAt & deadlineAt. Client tidak mengirim durasi apa pun. */
export async function POST(
  _req: Request,
  { params }: { params: { token: string; attemptId: string } },
) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }

  const attempt = guard.session.attempts.find((a) => a.id === params.attemptId);
  if (!attempt) return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  if (!guard.session.candidateId) {
    return NextResponse.json({ message: 'Lengkapi data diri terlebih dahulu.' }, { status: 409 });
  }

  /**
   * Urutan test bebas, tetapi tidak boleh ada dua timer berjalan bersamaan.
   *
   * Diperiksa di sini, bukan hanya di halaman: tombol yang tidak digambar di
   * layar bukan pengamanan, dan memulai test kedua lewat permintaan langsung
   * akan membuat waktu test pertama habis tanpa ada yang mengerjakannya.
   */
  const izin = bolehBukaAttempt(guard.session, attempt.id);
  if (!izin.boleh) {
    return NextResponse.json({ message: izin.pesan, code: izin.sebab }, { status: 409 });
  }

  const updated = await startAttempt(attempt.id);
  return NextResponse.json({ ok: true, time: timeState(updated) });
}
