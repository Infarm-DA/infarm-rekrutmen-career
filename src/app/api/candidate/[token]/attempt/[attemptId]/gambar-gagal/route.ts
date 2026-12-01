import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveSesiTiket } from '@/lib/candidate-session';
import { catatGambarGagal } from '@/lib/perangkat-ganda-simpan';

/**
 * Laporan peramban kandidat CFIT: gambar soal tidak termuat walau sudah diulang
 * dua kali (A1, uji manual 20 November 2026). Pola yang sama dengan `terputus`:
 * KETERANGAN untuk HRD ("IQ perlu diperiksa"), tidak mengubah skor, tanpa
 * migrasi (`catatan_pengaturan` jenis `GAMBAR_CFIT_GAGAL`).
 *
 * Runner melapor sekali per soal; server tetap menyaring yang kembar dan
 * membatasi jumlahnya (`catatGambarGagal()`), karena badannya datang dari
 * peramban. Nomor = nomor soal global (`itemNumber`), nomor yang sama dengan
 * alamat gambarnya.
 */
const badan = z.object({ nomor: z.number().int().min(1).max(500) });

export async function POST(
  req: Request,
  props: { params: Promise<{ token: string; attemptId: string }> }
) {
  const params = await props.params;
  const parsed = badan.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Payload tidak valid.' }, { status: 400 });

  const guard = await resolveSesiTiket(params.token);
  if (!guard.ok) return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  // Hanya attempt CFIT: "IQ perlu diperiksa" tidak punya arti di tes lain.
  const attempt = guard.session.attempts.find((a) => a.id === params.attemptId);
  if (!attempt || attempt.testDefinition.type !== 'CFIT') {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }

  await catatGambarGagal(params.attemptId, parsed.data.nomor);
  return NextResponse.json({ ok: true });
}
