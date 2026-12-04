import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin, getApiHrdUser } from '@/lib/guards';
import { UserRole } from '@prisma/client';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { cabutDaftarHitam, DaftarHitamError, isianDariLamaran, simpanDaftarHitam } from '@/lib/daftar-hitam-db';
import { samarkanNik, samarkanNomor } from '@/lib/daftar-hitam';

export const dynamic = 'force-dynamic';

/**
 * Blacklist (putaran 4; nama tabel & route tetap `daftar-hitam`). Peran dari database
 * lewat guard. Pemeriksa isian `periksaIsianDaftarHitam()` sama dengan jendela.
 *
 * Hak (keputusan pemilik K2, 4 Desember 2026):
 *  - SEMUA HRD: GET `?lamaran=<id>` (isian awal jendela "Masukkan ke blacklist" dari satu
 *    lamaran — identitas kandidat yang memang sudah terlihat HRD) dan POST `TAMBAH` yang
 *    menyebut `lamaranId` (menu ⋯ / Detail kandidat / centang di Tidak lolos satu kandidat).
 *    Lamarannya harus ada. Siapa yang menambah tercatat (`dibuatOlehId`).
 *  - HANYA ADMIN (403): TAMBAH manual tanpa lamaran, UBAH, CABUT — dan daftarnya sendiri
 *    (tab Pengaturan, digambar server untuk admin saja).
 * Tidak ada hapus: cabut = tidak dicocokkan lagi.
 */
async function admin() {
  const cek = await cekApiAdmin();
  if (cek.ok) return { user: cek.user, tolak: null };
  const message = cek.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa melihat dan mengubah blacklist.';
  return { user: null, tolak: NextResponse.json({ message }, { status: cek.status }) };
}

export async function GET(req: Request) {
  if (!(await getApiHrdUser())) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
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
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const b = parsed.data;
  // K2: menambah DARI KANDIDAT boleh semua HRD; selebihnya admin saja.
  const dariKandidat = b.action === 'TAMBAH' && Boolean(b.lamaranId);
  if (!dariKandidat && user.role !== UserRole.ADMIN) {
    const { tolak } = await admin();
    if (tolak) return tolak;
  }
  if (dariKandidat && !(await isianDariLamaran(b.lamaranId!))) {
    return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });
  }
  try {
    if (b.action === 'CABUT') {
      await cabutDaftarHitam(b.id, user.id);
      return NextResponse.json({ ok: true });
    }
    const id = await simpanDaftarHitam(b.action === 'UBAH' ? { ...b, id: b.id } : { ...b, id: null, lamaranId: b.lamaranId ?? null }, user.id);
    return NextResponse.json({ ok: true, id });
  } catch (e) {
    if (e instanceof DaftarHitamError) return NextResponse.json({ message: e.message }, { status: e.status });
    console.error('[daftar-hitam] gagal menyimpan:', e);
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 500 });
  }
}
