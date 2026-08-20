import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError, buatDraf } from '@/lib/screening-store';

export const dynamic = 'force-dynamic';

/**
 * Membuat draf form screening baru, disalin dari versi yang sedang dipakai.
 *
 * Boleh HRD biasa, bukan hanya admin. Draf belum bisa dibuka kandidat mana pun,
 * jadi membuatnya tidak berakibat apa-apa di luar aplikasi — yang dibatasi
 * seharusnya penerbitan, bukan penyusunan.
 *
 * Kalau sudah ada draf, draf itu yang dikembalikan. Dua draf berarti dua naskah
 * yang kelihatan sama-sama siap, dan tidak ada layar yang bisa memberi tahu mana
 * yang akan terbit.
 */
export async function POST() {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  try {
    const form = await buatDraf(user.id);
    return NextResponse.json({ ok: true, id: form.id });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
