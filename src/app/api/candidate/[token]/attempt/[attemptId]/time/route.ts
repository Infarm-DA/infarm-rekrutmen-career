import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  assertAttemptOpen,
  bacaWaktuAttempt,
  perluTulisDetak,
  sebabAttemptTertutup,
  timeState,
} from '@/lib/candidate-session';
import { HEADER_PERANGKAT } from '@/lib/perangkat-ganda';
import { periksaPerangkat } from '@/lib/perangkat-ganda-simpan';

/**
 * Heartbeat: client menanyakan sisa waktu ke server secara berkala.
 * Jam client tidak dipercaya — kalau server bilang habis, client wajib
 * menghentikan test. Endpoint ini juga yang menutup attempt saat kandidat
 * masih membuka halaman melewati deadline.
 *
 * Dipanggil tiap 15 detik per kandidat, jadi jalur biasanya satu kueri sempit
 * (`bacaWaktuAttempt()`). Hanya saat batasnya lewat ia turun ke
 * `assertAttemptOpen()`, yang menutup attempt — aturan yang sama dengan
 * /answer & /submit.
 */
export async function GET(
  req: Request,
  props: { params: Promise<{ token: string; attemptId: string }> }
) {
  const params = await props.params;
  const guard = await bacaWaktuAttempt(params.token, params.attemptId);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (!guard.attempt) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }

  const attempt = guard.attempt;
  const sebab = sebabAttemptTertutup(attempt);
  const state =
    sebab === 'TIME_UP'
      ? await assertAttemptOpen(params.attemptId)
      : { open: sebab === null, reason: sebab, attempt };

  const sekarang = Date.now();
  if (perluTulisDetak(attempt.lastHeartbeatAt, sekarang)) {
    await prisma.testAttempt
      .update({ where: { id: params.attemptId }, data: { lastHeartbeatAt: new Date(sekarang) } })
      .catch(() => undefined);
  }

  // A7: tab yang hanya membuka soal tanpa menjawab tetap terbaca lewat detak ini.
  const perangkatLain = state.open
    ? await periksaPerangkat(params.attemptId, req.headers.get(HEADER_PERANGKAT), guard.simulasi)
    : false;

  return NextResponse.json({
    open: state.open,
    reason: state.reason,
    ...(perangkatLain ? { perangkatLain: true } : {}),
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
