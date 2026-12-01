import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { HasilLinkError, cabutTautanHasil } from '@/lib/hasil-link';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';

/**
 * "Cabut tautan" di panel Kirim hasil ke user (Lembar Kandidat, Oktober 2026).
 * Penilaian yang sudah diisi tetap tersimpan; mengirim lagi menerbitkan token
 * baru, jadi URL lama tetap mati.
 */
export const dynamic = 'force-dynamic';

const schema = z.object({ positionUserId: z.string().min(1).max(60) });

export async function POST(req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  try {
    const r = await cabutTautanHasil({ sessionId: params.sessionId, positionUserId: parsed.data.positionUserId, olehId: user.id });
    return NextResponse.json({ ok: true, nama: r.nama });
  } catch (e) {
    if (e instanceof HasilLinkError) return NextResponse.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
