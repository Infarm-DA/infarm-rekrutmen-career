import { NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { getApiAdminUser } from '@/lib/guards';
import { newHrdUserSchema } from '@/lib/validation';
import { UserActionError, createHrdUser } from '@/lib/users';

/** Menambah akun HRD. Hanya admin. */
export async function POST(req: Request) {
  const admin = await getApiAdminUser();
  if (!admin) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 403 });

  const parsed = newHrdUserSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    // Pesan zod ditulis berbahasa Indonesia, jadi bisa langsung ditampilkan.
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Data tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const user = await createHrdUser({
      ...parsed.data,
      role: parsed.data.role as UserRole,
    });
    return NextResponse.json({ ok: true, user }, { status: 201 });
  } catch (error) {
    if (error instanceof UserActionError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    throw error;
  }
}
