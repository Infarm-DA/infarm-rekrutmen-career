import { NextResponse } from 'next/server';
import { TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { resolveCandidateSession } from '@/lib/candidate-session';
import { bacaBagianCfit } from '@/lib/cfit';
import { bacaVideoCfit } from '@/lib/cfit-video';

/** Berkasnya dibaca dari disk, jadi wajib runtime Node. */
export const runtime = 'nodejs';

/**
 * Video instruksi satu bagian CFIT, untuk kandidat.
 *
 * Yang diperiksa, dan semuanya perlu:
 *
 *  1. **Tokennya sah**, dan attempt-nya memang milik sesi itu.
 *  2. **Test-nya CFIT.**
 *  3. **Nama berkasnya benar-benar tertulis di config test itu.** Ini yang
 *     terpenting: tanpa pemeriksaan ini, nama berkas dari URL akan langsung
 *     dipakai membuka berkas di disk. `bacaVideoCfit()` sudah menyaring bentuk
 *     namanya, tapi menyaring bentuk saja berarti apa pun yang berakhiran `.mp4`
 *     di folder itu bisa diminta. Dicocokkan ke daftar yang memang dipakai test
 *     ini, jadi yang bisa diambil hanya video yang memang miliknya.
 *
 * Status attempt tidak diperiksa: video instruksi tidak memberi keuntungan waktu
 * dan gagal memuatnya justru tampak seperti aplikasi yang rusak.
 */
export async function GET(
  _req: Request,
  { params }: { params: { token: string; attemptId: string; nama: string } },
) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }

  const attempt = await prisma.testAttempt.findUnique({
    where: { id: params.attemptId },
    select: { testDefinition: { select: { type: true, config: true } } },
  });
  if (!attempt || attempt.testDefinition.type !== TestType.CFIT) {
    return NextResponse.json({ message: 'Test ini tidak punya video.' }, { status: 404 });
  }

  const nama = decodeURIComponent(params.nama);
  const dipakai = bacaBagianCfit(attempt.testDefinition.config).some((b) => b.video === nama);
  if (!dipakai) {
    return NextResponse.json({ message: 'Video tidak ditemukan.' }, { status: 404 });
  }

  const video = await bacaVideoCfit(nama);
  if (!video) {
    return NextResponse.json({ message: 'Video tidak ditemukan.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(video.isi), {
    headers: {
      'Content-Type': video.tipe,
      'Content-Length': String(video.isi.byteLength),
      // `private`: yang mengizinkan pembukaannya adalah token pada URL-nya, dan
      // cache bersama yang membagikan hasilnya berarti membagikan izinnya juga.
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
