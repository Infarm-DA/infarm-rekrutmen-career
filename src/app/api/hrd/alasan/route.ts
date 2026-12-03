import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { AlasanError, simpanAlasan } from '@/lib/alasan-db';
import { JENIS_ALASAN } from '@/lib/alasan-aturan';

export const dynamic = 'force-dynamic';

/**
 * Pengaturan → Alasan (3 Desember 2026). POST — HANYA ADMIN (peran dari database
 * lewat guard, 403): UBAH · TAMBAH · AKTIF. Tidak ada HAPUS — kode tidak pernah
 * dihapus. Pemeriksa isian `periksaIsianAlasan()` sama dengan layar.
 */
const jenis = z.enum(JENIS_ALASAN);
const isian = z.object({ label: z.string().max(400), labelPendek: z.string().max(200), catatanWajib: z.boolean() });
const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('UBAH'), jenis, kode: z.string().min(1).max(60), isian }),
  z.object({ action: z.literal('TAMBAH'), jenis, isian }),
  z.object({ action: z.literal('AKTIF'), jenis, kode: z.string().min(1).max(60), aktif: z.boolean() }),
]);

export async function POST(req: Request) {
  const cek = await cekApiAdmin();
  if (!cek.ok) {
    const message = cek.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah alasan.';
    return NextResponse.json({ message }, { status: cek.status });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  try {
    const r = await simpanAlasan(parsed.data, cek.user.id);
    return NextResponse.json({ ok: true, kode: r.kode });
  } catch (e) {
    if (e instanceof AlasanError) return NextResponse.json({ message: e.message }, { status: e.status });
    console.error('[alasan] gagal menyimpan:', e);
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 500 });
  }
}
