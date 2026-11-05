import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { sisaJatahEmail } from '@/lib/kiriman';

export const dynamic = 'force-dynamic';

/**
 * Sisa jatah email satu jam ini (9j butir 11) — dibaca jendela jadwal massal
 * untuk konfirmasi "akan mengirim N surat, sisa jatah M per jam". Hitungannya
 * sama dengan penjaga di server (`emailTerpakaiSejamIni()`), jadi angka di
 * konfirmasi tidak bisa berselisih dengan penolakan sesudahnya.
 */
export async function GET() {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });
  return NextResponse.json({ ok: true, ...(await sisaJatahEmail()) });
}
