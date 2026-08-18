import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { rapikanNama, slugPosisi } from '@/lib/posisi';

export const dynamic = 'force-dynamic';

const schema = z.object({ nama: z.string().min(2).max(120) });

/**
 * Menambah lowongan.
 *
 * Boleh dilakukan HRD biasa, bukan hanya admin. Lowongan baru muncul justru
 * saat rekrutmen sedang berjalan, dan memaksa menunggu admin akan membuat orang
 * kembali mengetik bebas — persis kebiasaan yang hendak dihentikan daftar ini.
 */
export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Nama lowongan minimal 2 huruf.' }, { status: 400 });
  }

  const nama = rapikanNama(parsed.data.nama);
  const slug = slugPosisi(nama);

  const ada = await prisma.position.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (ada) {
    return NextResponse.json(
      { message: `Sudah ada lowongan dengan nama itu: “${ada.name}”.` },
      { status: 409 },
    );
  }

  const posisi = await prisma.position.create({ data: { name: nama, slug } });
  return NextResponse.json({ ok: true, posisi });
}
