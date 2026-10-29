import { NextResponse } from 'next/server';
import { cocokBearer } from '@/lib/rahasia-cron';
import { readCronSecret } from '@/lib/env';
import { bersihkanSimulasiLama } from '@/lib/simulasi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Jaring pengaman harian untuk penghapusan simulasi yang tak dipakai >24 jam
 * (21 Oktober 2026). Jalur utamanya halaman Simulasi dan pembuatan simulasi
 * baru — cron paket Hobby cuma sekali sehari. Penjaganya sama dengan
 * `lamaran-sync`: `CRON_SECRET`, mati di lingkungan uji.
 *
 * Yang dihapus hanya baris bertanda `simulasi` — dijaga di perintah hapusnya
 * sendiri (`hapusSesiSimulasi()`), bukan di sini.
 */
export async function GET(req: Request) {
  const secret = readCronSecret();
  if (!secret) {
    return NextResponse.json(
      { message: 'CRON_SECRET belum diatur, pemicu cron dimatikan.' },
      { status: 404 },
    );
  }
  if (!cocokBearer(req.headers.get('authorization'), secret)) {
    return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });
  }

  const terhapus = await bersihkanSimulasiLama();
  return NextResponse.json({ ok: true, terhapus });
}
