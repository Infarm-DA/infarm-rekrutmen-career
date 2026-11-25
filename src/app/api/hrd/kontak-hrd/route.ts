import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { periksaEmailKontak } from '@/lib/kontak-hrd';
import { simpanKontakHrd } from '@/lib/kontak-hrd-simpan';

/**
 * Kontak tim rekrutmen di halaman link mati (25 November 2026). HANYA ADMIN —
 * peran dibaca dari database lewat guard. Email diperiksa `periksaEmailKontak()`,
 * pemeriksa yang sama dengan layar. Kosong = dikosongkan (kandidat membaca
 * kalimat netral). Tanpa migrasi: disimpan sebagai catatan_pengaturan KONTAK_HRD.
 */
const bodySchema = z.object({ email: z.string().max(400) });

export async function POST(req: Request) {
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah kontak tim rekrutmen.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });

  const email = periksaEmailKontak(parsed.data.email);
  if (!email.ok) return NextResponse.json({ message: email.alasan }, { status: 400 });

  await simpanKontakHrd(email.email, cekAdmin.user.id);
  return NextResponse.json({ ok: true, email: email.email });
}
