import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { BATAS_NAMA_DEPARTEMEN } from '@/lib/departemen';
import { DepartemenError, buatDepartemen, hapusDepartemen } from '@/lib/departemen-store';
import { PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';

export const dynamic = 'force-dynamic';

/**
 * Daftar departemen — ditambah dan dihapus HRD lewat layar, pola yang sama
 * dengan jenis form. Boleh HRD biasa: departemen cuma label lowongan, tidak
 * mengirim apa pun dan tidak mengubah tahap siapa pun.
 */
const schema = z.object({ nama: z.string().min(1).max(BATAS_NAMA_DEPARTEMEN) });

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });

  try {
    const d = await buatDepartemen(parsed.data.nama);
    return NextResponse.json({ ok: true, id: d.id, nama: d.nama });
  } catch (error) {
    if (error instanceof DepartemenError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    return NextResponse.json({ message: PESAN_GALAT_SERVER }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ message: 'Departemen mana yang dihapus?' }, { status: 400 });

  try {
    const hasil = await hapusDepartemen(id);
    return NextResponse.json({ ok: true, nama: hasil.nama });
  } catch (error) {
    if (error instanceof DepartemenError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    return NextResponse.json({ message: PESAN_GALAT_SERVER }, { status: 400 });
  }
}
