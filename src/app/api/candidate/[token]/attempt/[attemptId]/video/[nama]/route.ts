import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveCandidateSession } from '@/lib/candidate-session';
import { kunciVideoSah, videoBolehUntuk } from '@/lib/video-instruksi';
import { tautanVideo } from '@/lib/video-storage';

export const runtime = 'nodejs';

/**
 * Video instruksi untuk kandidat — MENGARAHKAN ke Supabase Storage
 * (14 September 2026). Tidak ada satu byte video pun yang lewat sini.
 *
 * Sebelumnya berkasnya dibaca dari disk lalu dikirim utuh. Videonya sekarang
 * sampai ±60 MB, dan function Vercel membatasi satu kiriman sekitar 4,5 MB —
 * lihat `src/lib/video-instruksi.ts`.
 *
 * Yang diperiksa, dan semuanya perlu:
 *
 *  1. **Tokennya sah**, dan attempt-nya memang milik sesi itu.
 *  2. **Kuncinya ada di daftar tertutup.** Letak berkasnya diambil dari daftar
 *     itu, tidak pernah disusun dari teks URL.
 *  3. **Videonya memang milik test attempt itu** — video CFIT untuk attempt
 *     CFIT, video Kraepelin untuk Kraepelin bentuk kotak.
 *
 * Status attempt tidak diperiksa: video instruksi tidak memberi keuntungan waktu,
 * dan gagal memuatnya justru tampak seperti aplikasi yang rusak.
 *
 * Tautan tujuannya **tertanda dan sementara** (3 jam), dibuat baru tiap kali
 * diminta. Alamat halaman kandidat — yang memuat tanda tangan sesinya — tidak
 * ikut terkirim ke Supabase: `Referrer-Policy: no-referrer` dipasang untuk
 * seluruh aplikasi di `next.config.mjs`.
 */
export async function GET(
  _req: Request,
  props: { params: Promise<{ token: string; attemptId: string; nama: string }> }
) {
  const params = await props.params;
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }

  const kunci = decodeURIComponent(params.nama);
  if (!kunciVideoSah(kunci)) {
    return NextResponse.json({ message: 'Video tidak ditemukan.' }, { status: 404 });
  }

  const attempt = await prisma.testAttempt.findUnique({
    where: { id: params.attemptId },
    select: { testDefinition: { select: { type: true, scoringMethod: true } } },
  });
  if (!attempt || !videoBolehUntuk(kunci, attempt.testDefinition)) {
    return NextResponse.json({ message: 'Video tidak ditemukan.' }, { status: 404 });
  }

  const tautan = await tautanVideo(kunci);
  if (!tautan) {
    return NextResponse.json({ message: 'Video belum tersedia.' }, { status: 404 });
  }

  const res = NextResponse.redirect(tautan, 307);
  // Pengarahannya sendiri tidak boleh disimpan cache: tautan tujuannya kedaluwarsa.
  res.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return res;
}
