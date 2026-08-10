import { NextResponse } from 'next/server';
import { ApplicationStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { createTestSession } from '@/lib/sessions';

export const dynamic = 'force-dynamic';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ABAIKAN'), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('BUKA_LAGI') }),
  z.object({
    action: z.literal('BUAT_LINK'),
    testCodes: z.array(z.string().min(1)).min(1),
    validForDays: z.number().int().min(1).max(90).default(7),
  }),
]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  }
  const body = parsed.data;

  const lamaran = await prisma.application.findUnique({ where: { id: params.id } });
  if (!lamaran) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });

  try {
    switch (body.action) {
      case 'ABAIKAN':
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.IGNORED,
            note: body.note || null,
            handledById: user.id,
            handledAt: new Date(),
          },
        });
        return NextResponse.json({ ok: true });

      case 'BUKA_LAGI':
        await prisma.application.update({
          where: { id: lamaran.id },
          data: { status: ApplicationStatus.NEW, handledById: user.id, handledAt: new Date() },
        });
        return NextResponse.json({ ok: true });

      case 'BUAT_LINK': {
        if (lamaran.testSessionId) {
          return NextResponse.json(
            {
              message:
                'Lamaran ini sudah pernah dibuatkan link. Kalau linknya hilang, terbitkan link ' +
                'baru dari halaman sesinya — jangan membuat sesi kedua untuk orang yang sama.',
            },
            { status: 409 },
          );
        }

        const { session, link, expiresAt } = await createTestSession({
          testCodes: body.testCodes,
          invitedEmail: lamaran.applicantEmail,
          validForDays: body.validForDays,
          createdById: user.id,
        });

        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.LINKED,
            testSessionId: session.id,
            handledById: user.id,
            handledAt: new Date(),
          },
        });

        // `link` hanya muncul di response ini — sama seperti pembuatan sesi biasa.
        return NextResponse.json({ ok: true, sessionId: session.id, link, expiresAt });
      }
    }
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
