import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { HitungUlangError, hitungUlangSatuHasil } from '@/lib/hitung-ulang';

/**
 * "Hitung ulang" SATU hasil — HANYA ADMIN (H7b, 21 Oktober 2026, temuan I1).
 *
 * Dulu terbuka untuk semua HRD dan selalu memakai norma aktif DAN rumus yang
 * berlaku, sehingga satu tekan bisa memindahkan hasil ke rumus baru tanpa ada
 * yang memutuskannya. Sekarang versi norma dipilih tegas, rumusnya rumus hasil
 * itu sendiri, alasan wajib, dan salinan yang sudah dikirim ke user tidak
 * disentuh — lihat `hitungUlangSatuHasil()`. Peran dibaca dari database lewat
 * guard, bukan dari JWT.
 */
const bodySchema = z.object({
  // null = tes tanpa tabel norma (mis. Belbin) — diperiksa `hitungUlangSatuHasil()`.
  normTableId: z.string().min(1).max(60).nullable(),
  alasan: z.string().max(1000),
});

export async function POST(req: Request, props: { params: Promise<{ resultId: string }> }) {
  const params = await props.params;
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa menghitung ulang hasil.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const admin = cekAdmin.user;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Pilih versi norma dan tulis alasannya.' }, { status: 400 });
  }

  try {
    const updated = await hitungUlangSatuHasil({
      resultId: params.resultId,
      olehId: admin.id,
      normTableId: parsed.data.normTableId,
      alasan: parsed.data.alasan,
    });
    return NextResponse.json({ ok: true, status: updated.status, error: updated.errorMessage });
  } catch (e) {
    if (e instanceof HitungUlangError) return NextResponse.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
