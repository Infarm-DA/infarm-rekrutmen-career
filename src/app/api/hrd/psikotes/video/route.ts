import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { kunciVideoSah, type KunciVideo } from '@/lib/video-instruksi';
import { simpanTautanVideo, TautanVideoError } from '@/lib/video-tautan';

/**
 * Menyimpan tautan YouTube video instruksi (Psikotes → Video instruksi,
 * Tahap H4). HANYA ADMIN. Berlaku seketika untuk kandidat berikutnya — tanpa
 * deploy.
 *
 * Kunci dicocokkan ke daftar tertutup `KUNCI_VIDEO`; tiap isian diperiksa
 * `periksaTautanVideo()` di `simpanTautanVideo()` — satu ditolak, tidak ada
 * yang disimpan.
 */
const bodySchema = z.object({
  tautan: z.record(z.string().max(1000)),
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

  const isian: Partial<Record<KunciVideo, string>> = {};
  for (const [k, v] of Object.entries(parsed.data.tautan)) {
    if (!kunciVideoSah(k)) return NextResponse.json({ message: `Video "${k}" tidak dikenal.` }, { status: 400 });
    isian[k] = v;
  }

  try {
    const hasil = await simpanTautanVideo(isian, admin.id);
    return NextResponse.json({ ok: true, ...hasil });
  } catch (e) {
    if (e instanceof TautanVideoError) return NextResponse.json({ message: e.message }, { status: 400 });
    throw e;
  }
}
