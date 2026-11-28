import { NextResponse } from 'next/server';
import { PESAN_GAGAL_KANDIDAT } from '@/lib/riwayat-aturan';
import {
  bolehBukaAttempt,
  MulaiDitolakError,
  resolveCandidateSession,
  startAttempt,
  timeState,
} from '@/lib/candidate-session';
import { menungguTesTeknisSesi } from '@/lib/tes-teknis-kandidat';

/** Server yang menetapkan startedAt & deadlineAt. Client tidak mengirim durasi apa pun. */
export async function POST(
  _req: Request,
  { params }: { params: { token: string; attemptId: string } },
) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Link ini sudah tidak berlaku. Muat ulang halaman untuk melihat keterangannya.', code: guard.error }, { status: 403 });
  }

  const attempt = guard.session.attempts.find((a) => a.id === params.attemptId);
  // Tes yang dikeluarkan lewat "Ubah tes" (12 November 2026, link tetap sama):
  // halaman kandidat yang masih terbuka menampilkan daftar lama.
  if (!attempt) {
    return NextResponse.json({ message: 'Daftar tes Anda sudah diperbarui. Muat ulang halaman ini.' }, { status: 404 });
  }
  if (!guard.session.candidateId) {
    return NextResponse.json({ message: 'Isi formulir data diri dulu.' }, { status: 409 });
  }

  /**
   * Urutan test bebas, tetapi tidak boleh ada dua timer berjalan bersamaan.
   *
   * Diperiksa di sini, bukan hanya di halaman: tombol yang tidak digambar di
   * layar bukan pengamanan, dan memulai test kedua lewat permintaan langsung
   * akan membuat waktu test pertama habis tanpa ada yang mengerjakannya.
   */
  const izin = bolehBukaAttempt(guard.session, attempt.id, await menungguTesTeknisSesi(guard.session));
  if (!izin.boleh) {
    return NextResponse.json({ message: izin.pesan, code: izin.sebab }, { status: 409 });
  }

  // Gagal di tengah transaksi (termasuk riwayat tahap, M2a) = tidak ada yang
  // berubah. Kandidat cukup diberi tahu untuk mencoba lagi — tanpa nama tabel
  // atau sebab teknis apa pun.
  try {
    const updated = await startAttempt(attempt.id);
    return NextResponse.json({ ok: true, time: timeState(updated) });
  } catch (e) {
    if (e instanceof MulaiDitolakError) {
      return NextResponse.json({ message: e.message, code: e.sebab }, { status: 409 });
    }
    console.error('[start] gagal memulai', attempt.id, e);
    return NextResponse.json({ message: PESAN_GAGAL_KANDIDAT }, { status: 500 });
  }
}
