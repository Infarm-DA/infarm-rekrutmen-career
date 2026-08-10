import { NextResponse } from 'next/server';
import { ApplicationSource } from '@prisma/client';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { DuplikatError, ImportError, createManualApplication } from '@/lib/applications';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  source: z.enum(['GLINTS', 'MANUAL']),
  applicantEmail: z.string().min(3).max(200),
  applicantName: z.string().max(200).optional(),
  phone: z.string().max(50).optional(),
  positionApplied: z.string().max(200).optional(),
  receivedAt: z.string().max(30).optional(),
  sourceUrl: z.string().max(500).optional(),
  note: z.string().max(1000).optional(),
  /** Diisi setelah HRD melihat peringatan duplikat dan tetap ingin lanjut. */
  paksa: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Data tidak valid.' },
      { status: 400 },
    );
  }

  const { paksa, source, ...isi } = parsed.data;

  try {
    const dibuat = await createManualApplication(
      { ...isi, source: source as ApplicationSource },
      { olehId: user.id, paksa },
    );
    return NextResponse.json({ ok: true, id: dibuat.id });
  } catch (error) {
    if (error instanceof DuplikatError) {
      // 409 dipakai supaya layar bisa membedakan "salah isi" dari "sudah ada" —
      // yang kedua bukan kesalahan, cuma butuh keputusan HRD.
      return NextResponse.json(
        {
          message: error.message,
          duplikat: error.serupa.map((s) => ({
            id: s.id,
            positionApplied: s.positionApplied,
            receivedAt: s.receivedAt.toISOString(),
            status: s.status,
          })),
        },
        { status: 409 },
      );
    }
    if (error instanceof ImportError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    throw error;
  }
}
