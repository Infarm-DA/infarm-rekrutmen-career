import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { hasilHrdSesi, penilaiSesi, perubahanBelumDilihat, tandaiPenilaianDilihat } from '@/lib/lembar-kandidat';
import { penilaianTerkunci } from '@/lib/penilaian-interview';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';

/**
 * Penilaian interview para penilai untuk satu sesi — tab "Penilaian interview"
 * di jendela Tinjau hasil dan ringkasan di halaman sesi (Lembar Kandidat,
 * Oktober 2026). Dibaca saat tabnya dibuka, tidak ikut dimuat bersama daftar.
 */
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: { sessionId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const sesi = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: { interviewAt: true, interviewLocation: true },
  });
  if (!sesi) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });
  const [penilai, perubahan, hasilHrd] = await Promise.all([
    penilaiSesi(params.sessionId),
    perubahanBelumDilihat(params.sessionId),
    hasilHrdSesi(params.sessionId),
  ]);
  return NextResponse.json({
    interviewAt: sesi.interviewAt?.toISOString() ?? null,
    lokasi: sesi.interviewLocation,
    terkunci: penilaianTerkunci(hasilHrd),
    adaHasilAkhir: hasilHrd !== null,
    penilai,
    perubahan,
  });
}

const schema = z.object({ action: z.literal('TANDAI_DILIHAT') });

export async function POST(req: Request, { params }: { params: { sessionId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const jumlah = await tandaiPenilaianDilihat(params.sessionId, user.id);
  return NextResponse.json({ ok: true, jumlah });
}
