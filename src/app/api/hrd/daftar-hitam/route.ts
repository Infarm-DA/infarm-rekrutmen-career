import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { cabutDaftarHitam, DaftarHitamError, isianDariLamaran, simpanDaftarHitam } from '@/lib/daftar-hitam-db';
import { samarkanNik, samarkanNomor } from '@/lib/daftar-hitam';

export const dynamic = 'force-dynamic';

/**
 * Daftar hitam (putaran 4). SELURUHNYA HANYA ADMIN — peran dari database lewat guard
 * (403), termasuk membaca: HRD biasa tidak melihat daftarnya, hanya kapsul merah di
 * baris kandidat. Pemeriksa isian `periksaIsianDaftarHitam()` sama dengan jendela.
 *
 * GET `?lamaran=<id>` — isian awal jendela "Masukkan ke daftar hitam" dari satu lamaran
 *   (nama, email, nomor, NIK formulir). NIK & nomor ikut tersamar untuk teks keterangan.
 * POST — TAMBAH · UBAH · CABUT. Tidak ada hapus: cabut = tidak dicocokkan lagi.
 */
async function admin() {
  const cek = await cekApiAdmin();
  if (cek.ok) return { user: cek.user, tolak: null };
  const message = cek.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa melihat dan mengubah daftar hitam.';
  return { user: null, tolak: NextResponse.json({ message }, { status: cek.status }) };
}

export async function GET(req: Request) {
  const { tolak } = await admin();
  if (tolak) return tolak;
  const id = new URL(req.url).searchParams.get('lamaran');
  if (!id) return NextResponse.json({ message: 'Lamaran tidak disebut.' }, { status: 400 });
  const isian = await isianDariLamaran(id);
  if (!isian) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });
  return NextResponse.json({ isian, samar: { nomor: samarkanNomor(isian.nomor), nik: samarkanNik(isian.nik) } });
}

const isian = {
  nama: z.string().max(200),
  email: z.string().max(254).nullish(),
  nomor: z.string().max(40).nullish(),
  nik: z.string().max(40).nullish(),
  alasan: z.string().max(40),
  catatan: z.string().max(600).nullish(),
  berlaku: z.string().max(10),
};
const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('TAMBAH'), ...isian, lamaranId: z.string().min(1).max(60).nullish() }),
  z.object({ action: z.literal('UBAH'), id: z.string().min(1).max(60), ...isian }),
  z.object({ action: z.literal('CABUT'), id: z.string().min(1).max(60) }),
]);

export async function POST(req: Request) {
  const { user, tolak } = await admin();
  if (tolak) return tolak;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const b = parsed.data;
  try {
    if (b.action === 'CABUT') {
      await cabutDaftarHitam(b.id, user!.id);
      return NextResponse.json({ ok: true });
    }
    const id = await simpanDaftarHitam(b.action === 'UBAH' ? { ...b, id: b.id } : { ...b, id: null, lamaranId: b.lamaranId ?? null }, user!.id);
    return NextResponse.json({ ok: true, id });
  } catch (e) {
    if (e instanceof DaftarHitamError) return NextResponse.json({ message: e.message }, { status: e.status });
    console.error('[daftar-hitam] gagal menyimpan:', e);
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 500 });
  }
}
