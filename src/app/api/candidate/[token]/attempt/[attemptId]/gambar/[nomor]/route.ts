import { NextResponse } from 'next/server';
import { TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { resolveCandidateSession } from '@/lib/candidate-session';
import { bacaGambarCfit, bankDariKode, HEADER_GAMBAR_CFIT } from '@/lib/cfit-gambar';

/**
 * Pelayan gambar soal CFIT untuk KANDIDAT.
 *
 * Wajib runtime Node: berkasnya diunduh dari bucket privat lalu DIALIRKAN
 * (Tahap H6), dengan cadangan berkas repo selama Deploy 1 — Edge tidak punya
 * akses berkas.
 */
export const runtime = 'nodejs';

/**
 * Satu gambar soal, hanya untuk pemegang token sesi yang memang punya attempt
 * CFIT ini.
 *
 * Tiga hal yang diperiksa berurutan, dan ketiganya perlu:
 *
 *  1. **Tokennya sah** — kalau tidak, ini sama dengan `public/` yang lama.
 *  2. **Attempt-nya memang milik sesi itu** — tanpa ini, satu token yang sah
 *     bisa membuka soal seluruh tes milik siapa pun sekadar dengan menukar id
 *     pada URL-nya.
 *  3. **Soalnya memang ada di bank soal tes itu** — supaya nomor di URL tidak
 *     bisa dipakai menyisir seluruh berkas gambar yang ada di disk, termasuk yang
 *     bukan bagian dari tes yang sedang dikerjakan.
 *
 * Status attempt SENGAJA tidak diperiksa. Gambar yang gagal dimuat karena
 * tenggat lewat beberapa detik akan tampak sebagai soal yang rusak, dan kandidat
 * tidak punya cara membedakan keduanya. Yang menjaga waktu adalah route jawaban
 * dan `assertAttemptOpen()`, bukan gambarnya.
 */
export async function GET(
  _req: Request,
  { params }: { params: { token: string; attemptId: string; nomor: string } },
) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }

  const nomor = Number(params.nomor);
  if (!Number.isInteger(nomor)) {
    return NextResponse.json({ message: 'Nomor soal tidak dikenali.' }, { status: 400 });
  }

  const attempt = await prisma.testAttempt.findUnique({
    where: { id: params.attemptId },
    select: {
      testDefinitionId: true,
      testDefinition: { select: { type: true, code: true } },
    },
  });
  if (!attempt || attempt.testDefinition.type !== TestType.CFIT) {
    return NextResponse.json({ message: 'Test ini tidak memakai gambar.' }, { status: 404 });
  }

  const ada = await prisma.testItem.findFirst({
    where: { testDefinitionId: attempt.testDefinitionId, itemNumber: nomor, isActive: true },
    select: { id: true },
  });
  if (!ada) {
    return NextResponse.json({ message: 'Soal tidak ditemukan.' }, { status: 404 });
  }

  /**
   * Bank gambar mana yang dibaca — ditentukan KODE test pada attempt-nya, di
   * server.
   *
   * Sengaja bukan dari URL: kalau foldernya ikut datang dari luar, satu huruf
   * pada alamatnya sudah cukup untuk meminta soal aslinya lewat sesi simulasi,
   * dan justru soal asli itulah yang tidak boleh terlihat di luar pengerjaan
   * kandidat.
   */
  const sumber = bankDariKode(attempt.testDefinition.code);

  const gambar = await bacaGambarCfit(attempt.testDefinitionId, nomor, sumber);
  if (!gambar) {
    return NextResponse.json({ message: 'Gambar soal tidak ditemukan.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(gambar.isi), { headers: HEADER_GAMBAR_CFIT });
}
