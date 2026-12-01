import { NextResponse } from 'next/server';
import { AttemptStatus, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { resolveCandidateSession } from '@/lib/candidate-session';
import { bacaBagianCfit, bolehAmbilGambarCfit } from '@/lib/cfit';
import { bacaGambarCfit, bankDariKode, HEADER_GAMBAR_CFIT } from '@/lib/cfit-gambar';

/**
 * Pelayan gambar soal CFIT untuk KANDIDAT.
 *
 * Wajib runtime Node: berkasnya diunduh dari bucket privat lalu DIALIRKAN
 * (Tahap H6). Sejak Deploy 2 berkas repo hanya dibaca di lingkungan uji
 * (`cfit-gambar.ts`).
 */
export const runtime = 'nodejs';

/**
 * Satu gambar soal, hanya untuk pemegang token sesi yang memang punya attempt
 * CFIT ini.
 *
 * Empat hal yang diperiksa berurutan, dan keempatnya perlu:
 *
 *  1. **Tokennya sah** — kalau tidak, ini sama dengan `public/` yang lama.
 *  2. **Attempt-nya memang milik sesi itu** — tanpa ini, satu token yang sah
 *     bisa membuka soal seluruh tes milik siapa pun sekadar dengan menukar id
 *     pada URL-nya.
 *  3. **Soalnya memang ada di bank soal tes itu** — supaya nomor di URL tidak
 *     bisa dipakai menyisir seluruh berkas gambar yang ada di disk, termasuk yang
 *     bukan bagian dari tes yang sedang dikerjakan.
 *  4. **Bagian soal itu SEDANG berjalan** (21 Oktober 2026, temuan I9) —
 *     `bolehAmbilGambarCfit()`. Tanpa ini seluruh bank soal bisa diunduh
 *     sebelum bagian 1 dimulai, lalu dipikirkan tanpa batas waktu. Kelonggaran
 *     detiknya sama dengan route jawaban, jadi gambar yang dimuat beberapa
 *     detik sebelum batas tidak tampil sebagai soal rusak.
 *
 * Penolakan sesudah token berbunyi sama ("Soal tidak ditemukan"), supaya
 * jawaban route ini tidak bisa dipakai menebak bagian mana yang sedang berjalan.
 *
 * Simulasi HRD lewat jalur yang sama: mode rekam video batas bagiannya 30 hari,
 * mode sama persis memang harus berperilaku seperti kandidat.
 */
const TIDAK_ADA = () => NextResponse.json({ message: 'Soal tidak ditemukan.' }, { status: 404 });

export async function GET(
  _req: Request,
  props: { params: Promise<{ token: string; attemptId: string; nomor: string }> }
) {
  const params = await props.params;
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) return TIDAK_ADA();

  const nomor = Number(params.nomor);
  if (!Number.isInteger(nomor)) return TIDAK_ADA();

  const attempt = await prisma.testAttempt.findUnique({
    where: { id: params.attemptId },
    select: {
      testDefinitionId: true,
      status: true,
      deadlineAt: true,
      testDefinition: { select: { type: true, code: true, config: true } },
      sections: { select: { bagian: true, startedAt: true, deadlineAt: true } },
    },
  });
  if (!attempt || attempt.testDefinition.type !== TestType.CFIT) return TIDAK_ADA();

  const ada = await prisma.testItem.findFirst({
    where: { testDefinitionId: attempt.testDefinitionId, itemNumber: nomor, isActive: true },
    select: { payload: true },
  });
  if (!ada) return TIDAK_ADA();

  const bagianSoal = (ada.payload as { bagian?: unknown } | null)?.bagian;
  const boleh = bolehAmbilGambarCfit({
    berjalan: attempt.status === AttemptStatus.IN_PROGRESS,
    batasAttempt: attempt.deadlineAt,
    bagianSoal: typeof bagianSoal === 'number' ? bagianSoal : null,
    punyaBagian: bacaBagianCfit(attempt.testDefinition.config).length > 0,
    sesi: attempt.sections,
    sekarang: new Date(),
  });
  if (!boleh) return TIDAK_ADA();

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
  if (!gambar) return TIDAK_ADA();

  return new NextResponse(new Uint8Array(gambar.isi), { headers: HEADER_GAMBAR_CFIT });
}
