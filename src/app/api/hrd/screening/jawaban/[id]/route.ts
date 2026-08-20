import { NextResponse } from 'next/server';
import { HasilTinjauanScreening } from '@prisma/client';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError } from '@/lib/screening-store';
import { tinjauJawaban } from '@/lib/screening-link';

export const dynamic = 'force-dynamic';

/**
 * Mencatat keputusan HRD atas satu jawaban screening.
 *
 * Yang TIDAK dilakukan di sini, dan keduanya disengaja:
 *
 *  - **Tidak membuat link tes**, bahkan untuk LANJUT. Membuat link berarti
 *    memilih tes apa saja dan berapa lama masa berlakunya; kalau dijalankan
 *    diam-diam dari sini, kandidat menerima tes yang tidak pernah dipilih
 *    siapa pun.
 *  - **Tidak mengirim surat.** Sama seperti penandaan tahap lain di
 *    `pipeline.ts` — ini pencatatan atas keputusan, bukan pemberitahuan.
 */
const schema = z.object({
  hasil: z.enum([
    HasilTinjauanScreening.LANJUT,
    HasilTinjauanScreening.CADANGAN,
    HasilTinjauanScreening.TIDAK_LOLOS,
  ]),
  catatan: z.string().max(2000).nullable().optional(),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });

  try {
    const out = await tinjauJawaban({
      id: params.id,
      hasil: parsed.data.hasil,
      catatan: parsed.data.catatan ?? null,
      olehId: user.id,
    });
    return NextResponse.json({ ok: true, hasil: out.hasilTinjauan });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
