import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { parseResultToken, verifyResultHash, verifyResultSignature } from '@/lib/hasil-token';
import { punyaInterview } from '@/lib/hasil-user';
import { PenilaianError, simpanPenilaian, tautanLembarHidup } from '@/lib/lembar-kandidat';
import { BATAS_CATATAN_PENILAIAN, REKOMENDASI_INTERVIEW, periksaPenilaian } from '@/lib/penilaian-interview';

/**
 * Penilaian interview dari Lembar Kandidat (/u) — jalur TANPA LOGIN, di luar
 * `middleware.ts`, sama seperti halaman /u. Identitas penilai = tautannya:
 * tanda tangan HMAC + sidik yang tersimpan, tidak pernah dari isian.
 *
 * Penolakan sengaja berbunyi umum ("Tautan tidak berlaku") — sebabnya tidak
 * dibeberkan ke pemegang tautan.
 */
export const dynamic = 'force-dynamic';

const schema = z.object({
  rekomendasi: z.enum(REKOMENDASI_INTERVIEW),
  catatan: z.string().max(BATAS_CATATAN_PENILAIAN).default(''),
});

const tidakBerlaku = () => NextResponse.json({ message: 'Link ini sudah tidak berlaku.' }, { status: 403 });

export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const parsed = parseResultToken(params.token);
  if (!parsed || !verifyResultSignature(parsed.tokenId, parsed.signature)) return tidakBerlaku();

  const tautan = await prisma.resultLink.findUnique({
    where: { tokenId: parsed.tokenId },
    select: {
      id: true,
      tokenHash: true,
      revokedAt: true,
      expiresAt: true,
      firstAccessAt: true,
      berlakuIkutProses: true,
      bagian: true,
      testSessionId: true,
      positionUserId: true,
      positionUser: { select: { isActive: true } },
      testSession: { select: { interviewAt: true } },
    },
  });
  if (!tautan || !verifyResultHash(parsed.signature, tautan.tokenHash)) return tidakBerlaku();
  if (!(await tautanLembarHidup(tautan))) return tidakBerlaku();
  // Hanya penilai, dan hanya setelah interviewnya dijadwalkan.
  if (!punyaInterview(tautan.bagian) || !tautan.testSession.interviewAt) {
    return NextResponse.json({ message: 'Link ini tidak memuat penilaian interview.' }, { status: 403 });
  }

  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ message: 'Isian tidak terbaca. Salin catatan Anda, muat ulang halaman, lalu isi lagi.' }, { status: 400 });
  const masalah = periksaPenilaian(body.data);
  if (masalah.length > 0) return NextResponse.json({ message: masalah.join(' ') }, { status: 400 });

  try {
    const r = await simpanPenilaian({
      resultLinkId: tautan.id,
      sessionId: tautan.testSessionId,
      positionUserId: tautan.positionUserId,
      rekomendasi: body.data.rekomendasi,
      catatan: body.data.catatan,
    });
    return NextResponse.json({ ok: true, berubah: r.berubah });
  } catch (e) {
    if (e instanceof PenilaianError) return NextResponse.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
