import { NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS, pesanIsian } from '@/lib/galat-klien';
import { passwordSchema } from '@/lib/validation';
import { UserActionError, resetUserPassword, setUserActive, setUserRole } from '@/lib/users';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('SET_ROLE'), role: z.enum(['ADMIN', 'HRD']) }),
  z.object({ action: z.literal('SET_ACTIVE'), isActive: z.boolean() }),
  z.object({ action: z.literal('RESET_PASSWORD'), password: passwordSchema }),
]);

/** Tindakan admin atas satu akun HRD. */
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengelola akun pengguna.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const admin = cekAdmin.user;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) },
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
