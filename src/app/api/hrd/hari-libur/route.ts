import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin, getApiHrdUser } from '@/lib/guards';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { muatKalender } from '@/lib/kalender-db';
import { HariLiburError, hapusHariLibur, tambahHariLibur, ubahHariLibur } from '@/lib/hari-libur-simpan';

export const dynamic = 'force-dynamic';

/**
 * Pengaturan → Hari libur (fitur #8, 3 Desember 2026).
 *
 * GET — semua HRD: daftar libur yang BERLAKU (database menang, berkas cadangan)
 *   beserta jam kerja Pengaturan (hari kerja, jam, istirahat), dipakai jendela
 *   jadwal di peramban (chip & kotak kuning) — bukan impor JSON.
 * POST — HANYA ADMIN (peran dari database lewat guard, 403): TAMBAH · UBAH · HAPUS.
 *   Pemeriksaan isian `periksaIsianLibur()` sama dengan layar.
 */
export async function GET() {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const kal = await muatKalender();
  return NextResponse.json({ daftar: kal.daftar, jamKerja: kal.jamKerja, sumber: kal.sumber }, { headers: { 'Cache-Control': 'no-store' } });
}

const isian = {
  tanggal: z.string().max(10),
  jenis: z.string().max(20),
  nama: z.string().max(200).nullish(),
  sumber: z.string().max(600).nullish(),
  kantorMasuk: z.boolean().optional(),
};
const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('TAMBAH'), ...isian }),
  z.object({ action: z.literal('UBAH'), id: z.string().min(1).max(60), ...isian }),
  z.object({ action: z.literal('HAPUS'), id: z.string().min(1).max(60) }),
]);

export async function POST(req: Request) {
  const cek = await cekApiAdmin();
  if (!cek.ok) {
    const message = cek.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah hari libur.';
    return NextResponse.json({ message }, { status: cek.status });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const b = parsed.data;
  try {
    if (b.action === 'HAPUS') {
      await hapusHariLibur(b.id, cek.user.id);
      return NextResponse.json({ ok: true });
    }
    const x = { tanggal: b.tanggal, jenis: b.jenis, nama: b.nama, sumber: b.sumber, kantorMasuk: b.kantorMasuk };
    if (b.action === 'TAMBAH') await tambahHariLibur(x, cek.user.id);
    else await ubahHariLibur(b.id, x, cek.user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof HariLiburError) return NextResponse.json({ message: e.message }, { status: e.status });
    console.error('[hari-libur] gagal menyimpan:', e);
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 500 });
  }
}
