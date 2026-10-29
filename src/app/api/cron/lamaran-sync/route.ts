import { NextResponse } from 'next/server';
import { cocokBearer } from '@/lib/rahasia-cron';
import { readCronSecret } from '@/lib/env';
import { MailboxError, syncMailbox } from '@/lib/mailbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Pemicu cron untuk menarik lamaran.
 *
 * Sengaja TIDAK diletakkan di bawah /api/hrd/**, karena dua hal:
 *   - middleware melindungi seluruh /api/hrd/** dengan sesi login, sedangkan
 *     permintaan cron tidak membawa cookie apa pun dan pasti ditolak;
 *   - Vercel memanggil cron dengan GET, bukan POST.
 *
 * Yang mengizinkan hanya CRON_SECRET. Kalau env itu kosong, endpoint ini mati
 * sepenuhnya — lebih aman daripada terbuka tanpa syarat.
 *
 * Paket Hobby hanya mengizinkan cron sekali sehari, jadi ini jaring pengaman;
 * pemicu sehari-hari tetap tombol "Tarik email sekarang" di dashboard.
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

  try {
    const hasil = await syncMailbox();
    return NextResponse.json({ ok: true, ...hasil });
  } catch (error) {
    // Cron tidak ada yang menonton. Kegagalannya sudah dicatat ke
    // mail_sync_state.lastError dan tampil di halaman Progress rekrutmen.
    const pesan = error instanceof MailboxError ? error.message : 'Penarikan gagal.';
    return NextResponse.json({ ok: false, message: pesan }, { status: 200 });
  }
}
