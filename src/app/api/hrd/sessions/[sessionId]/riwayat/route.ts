import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { namaPengguna } from '@/lib/catatan-pengaturan';
import { susunRiwayatSesi } from '@/lib/riwayat-sesi';

export const dynamic = 'force-dynamic';

/**
 * Riwayat tindakan satu sesi untuk Detail kandidat (9i butir 10) — BACA saja,
 * semua HRD. Dibaca saat bagiannya dibuka, bukan ikut dimuat bersama daftar.
 */
export async function GET(_req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const sesi = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: { id: true, applications: { select: { screenings: { select: { id: true } } } } },
  });
  if (!sesi) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });

  const [log, catatan] = await Promise.all([
    prisma.reviewLog.findMany({
      where: { OR: [{ testSessionId: sesi.id }, { testResult: { testAttempt: { testSessionId: sesi.id } } }] },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { createdAt: true, action: true, note: true, reviewer: { select: { name: true } } },
    }),
    prisma.catatanPengaturan.findMany({
      where: {
        jenis: 'PERPANJANG_LINK',
        sasaran: {
          in: [
            `sesi:${sesi.id}`,
            ...sesi.applications.flatMap((a) => a.screenings.map((s) => `tautan:${s.id}`)),
          ],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);
  const nama = await namaPengguna(catatan.map((c) => c.olehId));

  return NextResponse.json({
    ok: true,
    riwayat: susunRiwayatSesi({
      log: log.map((l) => ({ pada: l.createdAt.toISOString(), oleh: l.reviewer.name, action: l.action, note: l.note })),
      perpanjang: catatan.map((c) => ({
        pada: c.createdAt.toISOString(),
        oleh: c.olehId ? (nama.get(c.olehId) ?? 'akun yang sudah dihapus') : 'lewat terminal',
        sasaran: c.sasaran,
        sebelum: c.sebelum,
        sesudah: c.sesudah,
      })),
    }),
  });
}
