import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { PengaturanError, simpanPengaturan } from '@/lib/pengaturan-db';
import { KUNCI_PENGATURAN } from '@/lib/pengaturan-aturan';

export const dynamic = 'force-dynamic';

/**
 * Pengaturan → Jam kerja · Batas waktu · Batas "diam" (3 Desember 2026).
 *
 * POST — HANYA ADMIN (peran dari database lewat guard, 403): `{ kunci, isian }`.
 * Isian diperiksa `pengaturan-aturan.ts` — pemeriksa yang SAMA dengan layar; salah
 * isi → 400 beserta kalimatnya. Riwayat ke `catatan_pengaturan` jenis PENGATURAN
 * (siapa, kapan, sebelum → sesudah), satu transaksi dengan perubahannya.
 * Membaca tidak lewat route ini: halaman memuatnya di server (`muatPengaturan`).
 */
const angka = z.record(z.string().max(40), z.string().max(10));
const bodySchema = z.discriminatedUnion('kunci', [
  z.object({
    kunci: z.literal('JAM_KERJA'),
    isian: z.object({
      hari: z.array(z.number().int()).max(7),
      mulai: z.string().max(10),
      selesai: z.string().max(10),
      istirahatMulai: z.string().max(10),
      istirahatSelesai: z.string().max(10),
    }),
  }),
  z.object({ kunci: z.literal('BATAS_WAKTU'), isian: angka }),
  z.object({ kunci: z.literal('BATAS_DIAM'), isian: angka }),
]);

export async function POST(req: Request) {
  const cek = await cekApiAdmin();
  if (!cek.ok) {
    const message = cek.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah pengaturan.';
    return NextResponse.json({ message }, { status: cek.status });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !(KUNCI_PENGATURAN as readonly string[]).includes(parsed.data.kunci)) {
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  }
  try {
    const hasil = await simpanPengaturan(parsed.data.kunci, parsed.data.isian, cek.user.id);
    return NextResponse.json({ ok: true, berubah: hasil.berubah });
  } catch (e) {
    if (e instanceof PengaturanError) return NextResponse.json({ message: e.message }, { status: e.status });
    console.error('[pengaturan] gagal menyimpan:', e);
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 500 });
  }
}
