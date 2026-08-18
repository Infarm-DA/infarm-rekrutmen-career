import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiAdminUser, getApiHrdUser } from '@/lib/guards';
import { PosisiError, gabungPosisi, rapikanNama, slugPosisi } from '@/lib/posisi';

export const dynamic = 'force-dynamic';

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('RENAME'), nama: z.string().min(2).max(120) }),
  z.object({ action: z.literal('AKTIF'), aktif: z.boolean() }),
  /**
   * Menggabungkan lowongan yang ternyata satu. Yang di URL adalah lowongan yang
   * DIHAPUS; isinya pindah ke `keId`.
   *
   * Khusus admin. Menggabungkan tidak bisa dibatalkan — begitu dua lowongan
   * menyatu, tidak ada catatan yang bisa memisahkannya lagi. Membuat dan
   * menutup lowongan boleh siapa saja karena keduanya bisa diperbaiki.
   */
  z.object({ action: z.literal('GABUNG'), keId: z.string().min(1) }),
]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  const body = parsed.data;

  const user =
    body.action === 'GABUNG' ? await getApiAdminUser() : await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const posisi = await prisma.position.findUnique({ where: { id: params.id } });
  if (!posisi) return NextResponse.json({ message: 'Lowongan tidak ditemukan.' }, { status: 404 });

  try {
    switch (body.action) {
      case 'RENAME': {
        const nama = rapikanNama(body.nama);
        const slug = slugPosisi(nama);

        // Mengganti nama sampai bentuk bakunya bertabrakan dengan lowongan lain
        // BUKAN penggantian nama — itu penggabungan, dan penggabungan menghapus
        // satu baris. Bedanya terlalu besar untuk terjadi diam-diam.
        const bentrok = await prisma.position.findUnique({
          where: { slug },
          select: { id: true, name: true },
        });
        if (bentrok && bentrok.id !== posisi.id) {
          return NextResponse.json(
            {
              message:
                `Nama itu bentrok dengan lowongan “${bentrok.name}”. Kalau keduanya memang ` +
                'lowongan yang sama, pakai "Gabungkan" — bukan ganti nama.',
            },
            { status: 409 },
          );
        }

        const out = await prisma.position.update({
          where: { id: posisi.id },
          data: { name: nama, slug },
        });
        return NextResponse.json({ ok: true, posisi: out });
      }

      case 'AKTIF': {
        const out = await prisma.position.update({
          where: { id: posisi.id },
          data: { isActive: body.aktif },
        });
        return NextResponse.json({ ok: true, posisi: out });
      }

      case 'GABUNG': {
        const hasil = await gabungPosisi(posisi.id, body.keId);
        return NextResponse.json({ ok: true, ...hasil });
      }
    }
  } catch (error) {
    if (error instanceof PosisiError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}

/**
 * Menghapus lowongan yang belum pernah dipakai.
 *
 * Yang sudah pernah dipakai tidak dihapus — `onDelete: SetNull` akan memutus
 * lamaran dan sesi lama dari lowongannya tanpa peringatan apa pun, dan laporan
 * periode itu langsung berubah. Untuk yang sudah terpakai, yang benar adalah
 * menutupnya (nonaktif) atau menggabungkannya.
 */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const user = await getApiAdminUser();
  if (!user) return NextResponse.json({ message: 'Khusus administrator.' }, { status: 401 });

  const posisi = await prisma.position.findUnique({
    where: { id: params.id },
    select: { id: true, _count: { select: { applications: true, sessions: true } } },
  });
  if (!posisi) return NextResponse.json({ message: 'Lowongan tidak ditemukan.' }, { status: 404 });

  const dipakai = posisi._count.applications + posisi._count.sessions;
  if (dipakai > 0) {
    return NextResponse.json(
      {
        message:
          `Lowongan ini sudah dipakai ${dipakai} lamaran/sesi. Menghapusnya akan memutus ` +
          'hubungan itu dan mengubah laporan yang sudah ada. Tutup saja lowongannya, atau ' +
          'gabungkan ke lowongan lain.',
      },
      { status: 409 },
    );
  }

  await prisma.position.delete({ where: { id: posisi.id } });
  return NextResponse.json({ ok: true });
}
