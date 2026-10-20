import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAdminUser } from '@/lib/guards';
import { TesAktifError, ubahAktifTes } from '@/lib/tes-aktif-simpan';

/**
 * Saklar aktif/mati satu test (Psikotes → Tes, Tahap H4). HANYA ADMIN — peran
 * dibaca dari database lewat guard, bukan dari JWT. Semua HRD boleh melihat
 * halamannya; yang mengubah hanya admin, dan setiap perubahan dicatat di
 * `catatan_pengaturan`.
 */
const bodySchema = z.object({
  kode: z.string().trim().min(1).max(40),
  aktif: z.boolean(),
});

export async function POST(req: Request) {
  const admin = await getApiAdminUser();
  if (!admin) {
    return NextResponse.json({ message: 'Hanya admin yang bisa mengubah pengaturan psikotes.' }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });

  try {
    const hasil = await ubahAktifTes(parsed.data.kode, parsed.data.aktif, admin.id);
    return NextResponse.json({ ok: true, ...hasil });
  } catch (e) {
    if (e instanceof TesAktifError) return NextResponse.json({ message: e.message }, { status: 409 });
    throw e;
  }
}
