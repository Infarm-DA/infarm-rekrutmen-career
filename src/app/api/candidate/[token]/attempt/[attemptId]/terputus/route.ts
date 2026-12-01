import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { resolveSesiTiket } from '@/lib/candidate-session';
import { catatPengaturan } from '@/lib/catatan-pengaturan';
import { BATAS_LAPORAN_TERPUTUS, layakDicatat } from '@/lib/koneksi-terputus';

/**
 * Laporan peramban kandidat Kraepelin kotak: berapa lama penyimpanan jawaban
 * terputus sampai pulih (T048). Pola yang sama dengan `tidak-terkirim` (K05):
 * KETERANGAN saja untuk HRD, tidak mengubah skor, tanpa migrasi. Laporan yang
 * gagal terkirim tidak diulang.
 */
const badan = z.object({ detik: z.number().int().min(1).max(3600) });

export async function POST(
  req: Request,
  props: { params: Promise<{ token: string; attemptId: string }> }
) {
  const params = await props.params;
  const parsed = badan.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Payload tidak valid.' }, { status: 400 });

  const guard = await resolveSesiTiket(params.token);
  if (!guard.ok) return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }
  if (!layakDicatat(parsed.data.detik)) return NextResponse.json({ ok: true });

  const sasaran = `attempt:${params.attemptId}`;
  const sudah = await prisma.catatanPengaturan.count({ where: { jenis: 'KONEKSI_TERPUTUS', sasaran } });
  if (sudah >= BATAS_LAPORAN_TERPUTUS) return NextResponse.json({ ok: true });

  await catatPengaturan(prisma, {
    jenis: 'KONEKSI_TERPUTUS',
    sasaran,
    sebelum: null,
    sesudah: { detik: parsed.data.detik, sumber: 'SIMPAN' },
    olehId: null,
  });
  return NextResponse.json({ ok: true });
}
