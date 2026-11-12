import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, pesanIsian } from '@/lib/galat-klien';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { SimulasiError, hapusSimulasi, mulaiSimulasi } from '@/lib/simulasi';

export const dynamic = 'force-dynamic';

/**
 * Simulasi psikotes untuk HRD.
 *
 * Di balik `middleware.ts` seperti seluruh `/api/hrd/**`, jadi tidak ada
 * kandidat yang bisa menyentuhnya. Aturannya sendiri di `src/lib/simulasi.ts`.
 */
const bodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('MULAI'),
    testCodes: z.array(z.string().min(1).max(50)).min(1, 'Pilih dulu test yang ingin dicoba.').max(20),
    // Bawaannya SAMA PERSIS — pemanggil yang tidak menyebutnya mendapat layar
    // kandidat apa adanya, bukan layar yang menyimpang diam-diam.
    mode: z.enum(['SAMA_PERSIS', 'REKAM_VIDEO']).default('SAMA_PERSIS'),
    isiFormulir: z.boolean().default(true),
  }),
  z.object({ action: z.literal('HAPUS'), sessionId: z.string().min(1).max(100) }),
]);

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: pesanIsian(parsed.error, 'Permintaan tidak dikenali.', z.defaultErrorMap) },
      { status: 400 },
    );
  }
  const body = parsed.data;

  try {
    if (body.action === 'MULAI') {
      const out = await mulaiSimulasi({
        testCodes: body.testCodes,
        olehId: user.id,
        email: user.email ?? null,
        mode: body.mode,
        isiFormulir: body.isiFormulir,
      });
      /**
       * Tautannya dikembalikan supaya layar bisa langsung membukanya.
       *
       * Berbeda dari link kandidat, tidak ada alasan menyembunyikannya di sini:
       * ia milik orang yang sedang menekan tombolnya sendiri, dan sesi ini tidak
       * pernah dikirim ke siapa pun.
       */
      return NextResponse.json({ ok: true, ...out });
    }

    await hapusSimulasi({ sessionId: body.sessionId, olehId: user.id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof SimulasiError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 500 });
  }
}
