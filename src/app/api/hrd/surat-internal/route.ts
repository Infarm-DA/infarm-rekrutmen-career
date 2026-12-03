import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { JENIS_SURAT_INTERNAL } from '@/lib/surat-internal';
import { SuratInternalError, simpanTemplateSurat } from '@/lib/surat-internal-db';

export const dynamic = 'force-dynamic';

/**
 * Template pesan → Surat internal (3 Desember 2026). POST — HANYA ADMIN (peran dari
 * database lewat guard, 403): `{ jenis, template }`. Pemeriksa `periksaTemplateSurat()`
 * sama dengan layar — penanda wajib yang hilang ditolak (400).
 */
const teks = z.string().max(8000).optional();
const bodySchema = z.object({
  jenis: z.enum(JENIS_SURAT_INTERNAL),
  template: z.object({ perihal: teks, perihalBaru: teks, perihalBerubah: teks, pembukaBaru: teks, pembukaBerubah: teks, isi: teks }),
});

export async function POST(req: Request) {
  const cek = await cekApiAdmin();
  if (!cek.ok) {
    const message = cek.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah surat internal.';
    return NextResponse.json({ message }, { status: cek.status });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  try {
    await simpanTemplateSurat(parsed.data.jenis, parsed.data.template, cek.user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof SuratInternalError) return NextResponse.json({ message: e.message }, { status: e.status });
    console.error('[surat-internal] gagal menyimpan:', e);
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 500 });
  }
}
