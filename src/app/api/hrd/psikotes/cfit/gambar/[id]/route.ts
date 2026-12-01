import { NextResponse } from 'next/server';
import { UserRole } from '@prisma/client';
import { getApiHrdUser } from '@/lib/guards';
import { bacaGambarVersi, HEADER_GAMBAR_VERSI } from '@/lib/cfit-gambar';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

/** Diunduh dari bucket lalu dialirkan — wajib runtime Node. */
export const runtime = 'nodejs';

/**
 * Satu VERSI gambar soal CFIT menurut id barisnya (Tahap H6) — halaman bank
 * soal dan riwayat penggantian.
 *
 * Versi BERLAKU: semua HRD (sama dengan yang sudah terbaca di halaman hasil).
 * Versi LAMA: hanya admin — yang membutuhkannya hanya yang berhak mengganti,
 * untuk membandingkan atau menelusuri penggantian.
 *
 * Isi satu id tidak pernah berubah, jadi boleh disimpan browser lama — tetap
 * `private`, tidak pernah di cache bersama.
 */
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const versi = await bacaGambarVersi(params.id);
  if (!versi) return NextResponse.json({ message: 'Gambar tidak ditemukan.' }, { status: 404 });
  if (!versi.berlaku && user.role !== UserRole.ADMIN) {
    return NextResponse.json({ message: 'Gambar versi lama hanya bisa dibuka admin.' }, { status: 403 });
  }
  return new NextResponse(new Uint8Array(versi.gambar.isi), { headers: HEADER_GAMBAR_VERSI });
}
