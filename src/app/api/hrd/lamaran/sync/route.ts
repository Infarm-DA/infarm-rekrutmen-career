import { NextResponse } from 'next/server';
import { galatKlien, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { getApiHrdUser } from '@/lib/guards';
import { MailboxError, syncMailbox } from '@/lib/mailbox';

/** IMAP butuh koneksi TCP — runtime Edge tidak bisa membukanya. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Menarik lamaran baru dari mailbox — dipicu tombol "Tarik email sekarang".
 *
 * Inilah pemicu utamanya sehari-hari, bukan cadangan: cron di Vercel paket
 * Hobby hanya bisa sekali sehari. Pemicu cron-nya sendiri ada di
 * /api/cron/lamaran-sync, di luar /api/hrd/** yang dilindungi middleware login.
 */
export async function POST() {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  try {
    const hasil = await syncMailbox(user.id);
    return NextResponse.json({ ok: true, ...hasil });
  } catch (error) {
    if (error instanceof MailboxError) {
      return NextResponse.json({ message: error.message }, { status: 502 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, 'Penarikan gagal.');
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 500 });
  }
}
