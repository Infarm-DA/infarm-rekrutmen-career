import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError, buatDrafNaskah, buatNaskah } from '@/lib/screening-store';

export const dynamic = 'force-dynamic';

/**
 * Menambah naskah baru, atau membuat versi baru dari naskah yang sudah ada.
 *
 * Dua tindakan di satu route karena keduanya menghasilkan hal yang sama — satu
 * draf yang siap disunting — tapi maksudnya berbeda dan tidak boleh tertukar:
 *
 *  - `BARU` membuat naskah yang belum pernah ada, dimulai dari KOSONG. Isinya
 *    sengaja tidak diisi contoh: naskah perjanjian mengikat orang, dan contoh
 *    yang terpasang di aplikasi cepat atau lambat terbit apa adanya.
 *  - `VERSI` membuat draf berikutnya dari satu naskah, DISALIN dari versi
 *    aktifnya — perubahan naskah hampir selalu berupa penyesuaian satu-dua
 *    kalimat.
 *
 * Boleh HRD biasa, bukan hanya admin. Draf belum bisa dibuka kandidat mana pun,
 * jadi membuatnya tidak berakibat apa-apa di luar aplikasi — yang dibatasi
 * seharusnya penerbitan, bukan penyusunan.
 */
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('BARU'), judul: z.string().max(200).optional() }),
  z.object({ action: z.literal('VERSI'), akarId: z.string().min(1).max(60) }),
]);

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });

  try {
    const naskah =
      parsed.data.action === 'BARU'
        ? await buatNaskah(user.id, parsed.data.judul)
        : await buatDrafNaskah(parsed.data.akarId, user.id);
    return NextResponse.json({ ok: true, id: naskah.id });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}
