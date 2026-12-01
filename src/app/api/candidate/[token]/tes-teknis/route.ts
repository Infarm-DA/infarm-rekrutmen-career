import { NextResponse } from 'next/server';
import { z } from 'zod';
import { JawabanError, kirimTesTeknisSesi, simpanTesTeknisSementara } from '@/lib/screening-link';
import { isianSchema } from '@/lib/isian-kandidat-skema';
import { bukaTesTeknisKandidat } from '@/lib/tes-teknis-kandidat';

export const dynamic = 'force-dynamic';

/**
 * Tes teknis alur gabung (9i Tahap 6) — dibuka lewat link `/t/` sesinya, tanpa
 * token sendiri. Gerbangnya `bukaTesTeknisKandidat()` (sama dengan halamannya):
 * tes teknis TERKUNCI sampai semua psikotes selesai, dijaga di sini, bukan cuma
 * tampilan. Hanya POST, alasan yang sama dengan route `/s/`.
 *
 * Nama, email, jenjang, dan posisi yang dikirim browser DIABAIKAN — server
 * menyusunnya dari data diri & lowongan sesi (9i butir 2).
 */
const schema = z.discriminatedUnion('aksi', [
  z.object({ aksi: z.literal('SETUJU'), ...isianSchema }),
  z.object({ aksi: z.literal('SIMPAN_SEMENTARA'), langkah: z.number().int().min(0).max(500), isian: z.object(isianSchema) }),
]);

export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data yang dikirim tidak dikenali.' }, { status: 400 });

  const buka = await bukaTesTeknisKandidat(params.token);
  if (!buka.ok) return NextResponse.json({ message: buka.pesan, alasan: buka.alasan }, { status: 409 });

  const body = parsed.data;
  try {
    if (body.aksi === 'SIMPAN_SEMENTARA') {
      await simpanTesTeknisSementara(buka.tautan.id, { ...body.isian, ...buka.baku });
      return NextResponse.json({ ok: true });
    }
    const hasil = await kirimTesTeknisSesi({
      tautan: buka.tautan,
      testSessionId: buka.sesi.id,
      isian: { ...buka.baku, jawaban: body.jawaban },
      pilihan: buka.pilihan,
      jejak: {
        ip: req.headers.get('x-forwarded-for'),
        userAgent: req.headers.get('user-agent'),
      },
    });
    return NextResponse.json({
      ok: true,
      selesai: hasil.selesai,
      // Psikotes tambahan yang belum dikerjakan (28 November 2026): kandidat boleh
      // mengirim tes teknis lebih dulu, jadi pesannya menyebut sisa tesnya.
      pesanSelesai: hasil.selesai
        ? 'Terima kasih. Jawaban tes teknis Anda sudah kami terima.'
        : 'Terima kasih. Jawaban tes teknis Anda sudah kami terima. Masih ada tes lain di daftar tes.',
    });
  } catch (error) {
    if (error instanceof JawabanError) {
      return NextResponse.json({ message: error.message, masalah: error.masalah }, { status: 409 });
    }
    console.error('[tes-teknis] gagal menyimpan jawaban', error);
    return NextResponse.json({ message: 'Jawaban gagal disimpan. Coba lagi.' }, { status: 500 });
  }
}
