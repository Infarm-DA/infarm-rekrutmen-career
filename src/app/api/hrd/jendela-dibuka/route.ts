import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { catatDanBacaJendela, lepasJendela } from '@/lib/jendela-dibuka';
import { JENDELA_DIBUKA, MAKS_JENDELA_SEKALI, type JendelaDibuka } from '@/lib/jendela-dibuka-aturan';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

/**
 * Peringatan dua HRD (H7c, 21 Oktober 2026).
 *
 *   BUKA   catat "akun ini membuka pop-up atas kandidat ini", balas catatan
 *          akun LAIN yang masih berlaku (≤ 10 menit)
 *   TUTUP  hapus catatan akun ini — dipanggil saat pop-up ditutup
 *
 * Tidak mengunci apa pun, dan kegagalan tabelnya = tanpa peringatan, bukan
 * error. Yang dibalas hanya nama akun HRD dan jamnya.
 */
export const runtime = 'nodejs';

const KUNCI_JENDELA = Object.keys(JENDELA_DIBUKA) as [JendelaDibuka, ...JendelaDibuka[]];

const Badan = z.object({
  aksi: z.enum(['BUKA', 'TUTUP']),
  lamaranIds: z.array(z.string().min(1).max(64)).min(1).max(MAKS_JENDELA_SEKALI),
  jendela: z.enum(KUNCI_JENDELA),
});

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = Badan.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Permintaan tidak valid.' }, { status: 400 });
  const { aksi, lamaranIds, jendela } = parsed.data;

  if (aksi === 'TUTUP') {
    await lepasJendela(lamaranIds, user);
    return NextResponse.json({ ok: true });
  }
  const lain = await catatDanBacaJendela(lamaranIds, user, jendela);
  return NextResponse.json({ lain: lain.map((c) => ({ ...c, dibukaPada: c.dibukaPada.toISOString() })) });
}
