import { z } from 'zod';
import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { changeOwnPasswordSchema } from '@/lib/validation';
import { UserActionError, changeOwnPassword } from '@/lib/users';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS, pesanIsian } from '@/lib/galat-klien';

/** Ganti password sendiri. Berlaku untuk semua peran, bukan admin saja. */
export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = changeOwnPasswordSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) },
      { status: 400 },
    );
  }

  try {
    await changeOwnPassword(user.id, parsed.data.currentPassword, parsed.data.newPassword);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof UserActionError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    throw error;
  }
}
