import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import {
  ScreeningError,
  aktifkanNaskah,
  hapusDrafNaskah,
  simpanDrafNaskah,
  terbitkanNaskah,
} from '@/lib/screening-store';

export const dynamic = 'force-dynamic';

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('SIMPAN'),
    judul: z.string().max(200),
    naskah: z.string().max(20000),
    labelSetuju: z.string().max(120),
    labelTolak: z.string().max(120),
    pesanSelesai: z.string().max(2000).nullable().optional(),
  }),
  z.object({ action: z.literal('TERBITKAN') }),
  z.object({ action: z.literal('PAKAI') }),
]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  const body = parsed.data;

  try {
    switch (body.action) {
      case 'SIMPAN': {
        // Draf sengaja disimpan APA ADANYA, tanpa pemeriksaan penerbitan. HRD
        // harus bisa meninggalkan pekerjaan setengah jadi dan melanjutkannya
        // besok; yang dijaga ketat adalah tombol Terbitkan.
        const naskah = await simpanDrafNaskah(params.id, {
          judul: body.judul,
          naskah: body.naskah,
          labelSetuju: body.labelSetuju,
          labelTolak: body.labelTolak,
          pesanSelesai: body.pesanSelesai ?? null,
        });
        return NextResponse.json({ ok: true, updatedAt: naskah.updatedAt });
      }

      case 'TERBITKAN': {
        const naskah = await terbitkanNaskah(params.id);
        return NextResponse.json({ ok: true, versi: naskah.version });
      }

      case 'PAKAI': {
        const naskah = await aktifkanNaskah(params.id);
        return NextResponse.json({ ok: true, versi: naskah.version });
      }
    }
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}

/**
 * Membuang draf.
 *
 * Hanya draf. Versi yang sudah terbit tidak pernah bisa dihapus — persetujuan
 * kandidat merujuknya, dan riwayat yang hilang tidak bisa dipulihkan. Penolakan
 * itu ditegakkan di `hapusDrafNaskah()`, bukan di sini, supaya jalan mana pun
 * yang dipakai tetap kena aturan yang sama.
 */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  try {
    await hapusDrafNaskah(params.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    return NextResponse.json({ message: 'Tindakan gagal.' }, { status: 400 });
  }
}
