import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { TesAktifError, lowonganDibukaPerTes, ubahAktifTes } from '@/lib/tes-aktif-simpan';

/**
 * Saklar aktif/mati satu test (Psikotes → Tes, Tahap H4). HANYA ADMIN — peran
 * dibaca dari database lewat guard, bukan dari JWT. Semua HRD boleh melihat
 * halamannya; yang mengubah hanya admin, dan setiap perubahan dicatat di
 * `catatan_pengaturan`.
 */
const bodySchema = z.object({
  kode: z.string().trim().min(1).max(40),
  aktif: z.boolean(),
  /**
   * Mematikan tes yang masih dipakai paket lowongan yang dibuka DITOLAK tanpa
   * ini (H7b, 21 Oktober 2026): sejak tes mati di paket menolak link baru,
   * mematikannya menghentikan pengiriman link seluruh lowongan itu. Layar
   * mengirimnya hanya dari kotak penegasan yang menyebut lowongannya.
   */
  sadarLowongan: z.boolean().optional(),
});

export async function POST(req: Request) {
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah pengaturan psikotes.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const admin = cekAdmin.user;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });

  if (!parsed.data.aktif && !parsed.data.sadarLowongan) {
    const dipakai = (await lowonganDibukaPerTes(parsed.data.kode)).get(parsed.data.kode) ?? [];
    if (dipakai.length > 0) {
      return NextResponse.json(
        {
          message:
            `Tes ini dipakai paket lowongan yang masih dibuka: ${dipakai.join(', ')}. ` +
            'Mematikannya membuat link baru untuk kandidat lowongan itu ditolak — tegaskan dulu.',
          lowongan: dipakai,
        },
        { status: 409 },
      );
    }
  }

  try {
    const hasil = await ubahAktifTes(parsed.data.kode, parsed.data.aktif, admin.id);
    return NextResponse.json({ ok: true, ...hasil });
  } catch (e) {
    if (e instanceof TesAktifError) return NextResponse.json({ message: e.message }, { status: 409 });
    throw e;
  }
}
