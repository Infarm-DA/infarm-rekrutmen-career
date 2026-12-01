import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ReviewAction } from '@prisma/client';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { rebuildResultLink } from '@/lib/hasil-token';
import { lingkunganUji } from '@/lib/lingkungan';

/**
 * "Salin tautan" di panel Kirim hasil: cadangan kalau surat ke user tertahan (6 November 2026).
 * HANYA staging/preview — di produksi 404, karena tautan ini membuka hasil psikometri tanpa login.
 * Pola "Lihat link tes": harus ada yang menekan, tautannya tidak ikut dimuat, setiap pembukaan dicatat.
 */
export const dynamic = 'force-dynamic';

const schema = z.object({ positionUserId: z.string().min(1).max(60) });

export async function POST(req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  if (!lingkunganUji()) return NextResponse.json({ message: 'Tidak ditemukan.' }, { status: 404 });
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });

  const tautan = await prisma.resultLink.findFirst({
    where: { testSessionId: params.sessionId, positionUserId: parsed.data.positionUserId, revokedAt: null },
    select: { tokenId: true, positionUser: { select: { nama: true } } },
  });
  if (!tautan) return NextResponse.json({ message: 'Belum ada link yang berlaku untuk user ini. Kirim dulu.' }, { status: 404 });

  await prisma.reviewLog.create({
    data: {
      testSessionId: params.sessionId,
      testResultId: null,
      reviewerId: user.id,
      action: ReviewAction.COMMENT,
      note: `Menyalin link hasil untuk ${tautan.positionUser.nama} (lingkungan uji).`,
    },
  });
  return NextResponse.json({ ok: true, tautan: rebuildResultLink(tautan.tokenId) });
}
