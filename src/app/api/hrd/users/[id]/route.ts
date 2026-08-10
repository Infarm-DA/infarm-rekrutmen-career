import { NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { getApiAdminUser } from '@/lib/guards';
import { passwordSchema } from '@/lib/validation';
import { UserActionError, resetUserPassword, setUserActive, setUserRole } from '@/lib/users';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('SET_ROLE'), role: z.enum(['ADMIN', 'HRD']) }),
  z.object({ action: z.literal('SET_ACTIVE'), isActive: z.boolean() }),
  z.object({ action: z.literal('RESET_PASSWORD'), password: passwordSchema }),
]);

/** Tindakan admin atas satu akun HRD. */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const admin = await getApiAdminUser();
  if (!admin) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 403 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Data tidak valid.' },
      { status: 400 },
    );
  }
  const body = parsed.data;

  try {
    switch (body.action) {
      case 'SET_ROLE':
        await setUserRole(admin.id, params.id, body.role as UserRole);
        break;
      case 'SET_ACTIVE':
        await setUserActive(admin.id, params.id, body.isActive);
        break;
      case 'RESET_PASSWORD':
        await resetUserPassword(params.id, body.password);
        break;
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof UserActionError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    throw error;
  }
}
