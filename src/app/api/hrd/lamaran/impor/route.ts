import { NextResponse } from 'next/server';
import { ApplicationSource } from '@prisma/client';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { ImportError, importApplications } from '@/lib/applications';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS, pesanIsian } from '@/lib/galat-klien';

export const dynamic = 'force-dynamic';
// BUG-017: 2.000 baris × beberapa kueri berurutan melewati batas bawaan
// function; paket Pro mengizinkan 300 detik.
export const maxDuration = 300;

const bodySchema = z.object({
  source: z.enum(['GLINTS', 'MANUAL']),
  rows: z.array(z.record(z.string().max(500), z.string().max(20_000))).min(1).max(2000),
  mapping: z.object({
    applicantEmail: z.string().min(1).max(200),
    applicantName: z.string().max(200).optional(),
    phone: z.string().max(200).optional(),
    positionApplied: z.string().max(200).optional(),
    receivedAt: z.string().max(200).optional(),
    externalId: z.string().max(200).optional(),
    sourceUrl: z.string().max(200).optional(),
  }),
});

/**
 * Impor lamaran dari CSV. CSV-nya diurai di browser lalu dikirim sebagai JSON,
 * jadi tidak ada berkas yang perlu disimpan atau ditangani di server.
 */
export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) },
      { status: 400 },
    );
  }

  try {
    const hasil = await importApplications({
      source: parsed.data.source as ApplicationSource,
      rows: parsed.data.rows,
      mapping: parsed.data.mapping,
      olehId: user.id,
    });
    return NextResponse.json({ ok: true, ...hasil });
  } catch (error) {
    if (error instanceof ImportError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    throw error;
  }
}
