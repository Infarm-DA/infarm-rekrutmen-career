import { NextResponse } from 'next/server';
import { AttemptStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { PESAN_GAGAL_KANDIDAT } from '@/lib/riwayat-aturan';
import {
  assertAttemptOpen,
  closeAttempt,
  isAttemptFinished,
  resolveCandidateSession,
} from '@/lib/candidate-session';
import { bolehKirimAttempt } from '@/lib/attempt-kirim';
import { bacaBagianCfit } from '@/lib/cfit';
import { batasiSoalSimulasi, simulasiRekamVideo } from '@/lib/simulasi-soal';

/**
 * Submit test. Menutup attempt, lalu menghitung skornya secara best-effort di
 * dalam closeAttempt(). Jawaban mentah tetap utuh dan bisa dihitung ulang —
 * kegagalan scoring tidak membuat submit kandidat gagal.
 *
 * ## Yang diperiksa (21 Oktober 2026, temuan I2)
 *
 * Sebelumnya route ini cuma memeriksa token, jadi attempt yang belum dimulai,
 * yang waktunya sudah habis, atau yang soalnya masih tersisa bisa ditutup lewat
 * satu panggilan langsung. Sekarang, berurutan:
 *
 *  1. Sesi sah, belum dibatalkan/selesai/kedaluwarsa — `resolveCandidateSession()`.
 *  2. Attempt milik paket sesi itu.
 *  3. Sudah selesai → **409 `CLOSED`**. Kiriman dobel bukan kesalahan: semua
 *     runner menganggap 409 "sudah tertutup" dan lanjut ke halaman selesai.
 *  4. Belum dimulai → ditolak.
 *  5. Batas waktu SERVER lewat → ditutup sebagai waktu habis (bukan kiriman
 *     manual), lalu **409 `TIME_UP`** — runner tetap lanjut seperti biasa.
 *  6. Aturan per tes — `bolehKirimAttempt()` di `src/lib/attempt-kirim.ts`.
 *
 * Penolakan langkah 4 & 6 berbunyi SAMA dan tidak menyebut sebabnya; sebab
 * sebenarnya ditulis ke log server. Kandidat jujur tidak pernah sampai ke sana:
 * tombol kirimnya baru muncul setelah syarat yang sama terpenuhi di layar. 403,
 * bukan 409, dengan sengaja — 409 membuat runner pindah ke halaman selesai
 * sementara attempt-nya masih terbuka.
 */
const TOLAK = () =>
  NextResponse.json(
    { message: 'Pengiriman tidak dapat diproses.', code: 'TIDAK_BISA_DIKIRIM' },
    { status: 403 },
  );

export async function POST(
  _req: Request,
  props: { params: Promise<{ token: string; attemptId: string }> }
) {
  const params = await props.params;
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }

  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: params.attemptId },
    select: {
      id: true,
      status: true,
      startedAt: true,
      deadlineAt: true,
      durationSeconds: true,
      testDefinition: {
        select: {
          code: true,
          type: true,
          scoringMethod: true,
          config: true,
          items: {
            where: { isActive: true },
            orderBy: { itemNumber: 'asc' },
            select: { id: true, itemNumber: true },
          },
        },
      },
      responses: { select: { testItemId: true, answer: true } },
      sections: { select: { bagian: true } },
    },
  });

  if (isAttemptFinished(attempt.status)) {
    return NextResponse.json({ message: 'Test sudah ditutup.', code: 'CLOSED' }, { status: 409 });
  }
  if (attempt.status !== AttemptStatus.IN_PROGRESS || !attempt.deadlineAt) {
    console.warn(`[submit] ditolak ${attempt.id}: belum dimulai`);
    return TOLAK();
  }

  const keadaan = await assertAttemptOpen(attempt.id);
  if (!keadaan.open) {
    return NextResponse.json({ message: 'Test sudah ditutup.', code: 'TIME_UP' }, { status: 409 });
  }

  const def = attempt.testDefinition;
  const rekamVideo = simulasiRekamVideo(guard.session.simulasi, attempt.durationSeconds);
  const config = (def.config as Record<string, unknown> | null) ?? {};
  const izin = bolehKirimAttempt({
    jenis: def.type,
    metode: def.scoringMethod,
    rekamVideo,
    // Daftar yang SAMA dengan halaman tes — dipotong dengan fungsi yang sama.
    soal: batasiSoalSimulasi(rekamVideo, def.code, def.items),
    jawaban: attempt.responses,
    mulaiPada: attempt.startedAt,
    sekarang: new Date(),
    durasiTesDetik: typeof config.durasiTesDetik === 'number' ? config.durasiTesDetik : 8 * 60,
    bagianCfit: bacaBagianCfit(def.config).map((b) => b.nomor),
    bagianDimulai: attempt.sections.map((s) => s.bagian),
  });
  if (!izin.boleh) {
    console.warn(`[submit] ditolak ${attempt.id}: ${izin.sebab}`);
    return TOLAK();
  }

  // Lihat route start: kegagalan transaksi (termasuk riwayat tahap, M2a)
  // tidak menutup apa pun, dan pesannya tidak menyebut sebab teknis.
  try {
    const ditutup = await closeAttempt(attempt.id, 'MANUAL');
    return NextResponse.json({ ok: true, status: ditutup.status });
  } catch (e) {
    console.error('[submit] gagal menutup', attempt.id, e);
    return NextResponse.json({ message: PESAN_GAGAL_KANDIDAT }, { status: 500 });
  }
}
