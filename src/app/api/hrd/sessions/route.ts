import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { createTestSession } from '@/lib/sessions';

const bodySchema = z.object({
  testCodes: z.array(z.string().min(1)).min(1),
  invitedEmail: z.string().email().optional(),
  validForDays: z.number().int().min(1).max(90).optional(),
  durationOverrides: z.record(z.number().int().min(60).max(14_400)).optional(),
});

/** Membuat link undangan test untuk satu kandidat. */
export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Payload tidak valid.' }, { status: 400 });
  }

  try {
    const { session, link, expiresAt } = await createTestSession({
      ...parsed.data,
      createdById: user.id,
    });
    // `link` hanya muncul di response ini — simpan/kirim sekarang.
    return NextResponse.json({ sessionId: session.id, link, expiresAt }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gagal membuat sesi.';
    return NextResponse.json({ message }, { status: 400 });
  }
}
