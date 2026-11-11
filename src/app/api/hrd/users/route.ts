import { NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { newHrdUserSchema } from '@/lib/validation';
import { UserActionError, createHrdUser } from '@/lib/users';

/** Menambah akun HRD. Hanya admin. */
export async function POST(req: Request) {
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengelola akun pengguna.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const admin = cekAdmin.user;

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
