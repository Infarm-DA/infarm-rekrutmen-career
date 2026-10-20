import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { hitungUlangHasil } from '@/lib/hitung-ulang';

/**
 * Menghitung ulang hasil dari jawaban mentah — mungkin karena norma diperbarui
 * atau formula diperbaiki. Snapshot hasil sebelumnya disimpan di review_logs
 * supaya angka lama tidak hilang. Isinya `hitungUlangHasil()`, yang juga
 * dipakai hitung ulang massal setelah norma diganti (Tahap H5).
 *
 * Selalu memakai norma AKTIF — halaman hasil menyebutnya kalau hasil ini
 * dihitung dengan versi lain.
 */
export async function POST(_req: Request, { params }: { params: { resultId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const updated = await hitungUlangHasil(params.resultId, user.id);
  if (!updated) return NextResponse.json({ message: 'Hasil tidak ditemukan.' }, { status: 404 });

  return NextResponse.json({ ok: true, status: updated.status, error: updated.errorMessage });
}
