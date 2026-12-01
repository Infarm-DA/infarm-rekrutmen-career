import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { bacaLamaranLain } from '@/lib/lamaran-ganda-baca';
import { ringkasSemuaLowongan } from '@/lib/screening-paket';

export const dynamic = 'force-dynamic';

/**
 * SELURUH lamaran lain dari orang yang sama untuk SATU lamaran — dibaca saat lipatan
 * "Tampilkan N lamaran lainnya" di Riwayat lamaran (Detail kandidat) dibuka (optimasi
 * kecepatan #6, 30 November 2026). Halaman Progress rekrutmen hanya mengirim butir yang
 * tampil di awal + jumlahnya; pencocokan, tab, dan kalimatnya tetap satu pembaca
 * (`bacaLamaranLain()`), jadi isinya sama dengan yang dulu ikut termuat. BACA saja.
 */
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const paketPer = new Map((await ringkasSemuaLowongan()).map((l) => [l.id, l.memakai]));
  const lain = (await bacaLamaranLain([{ id: params.id }], paketPer, new Date())).get(params.id) ?? [];
  return NextResponse.json({ lain });
}
