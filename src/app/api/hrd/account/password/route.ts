import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { changeOwnPasswordSchema } from '@/lib/validation';
import { UserActionError, changeOwnPassword } from '@/lib/users';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

/** Ganti password sendiri. Berlaku untuk semua peran, bukan admin saja. */
export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = changeOwnPasswordSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Data tidak valid.' },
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
