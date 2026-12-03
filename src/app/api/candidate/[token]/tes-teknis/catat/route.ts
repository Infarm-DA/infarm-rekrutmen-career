import { NextResponse } from 'next/server';
import { bukaTesTeknisKandidat } from '@/lib/tes-teknis-kandidat';
import { bacaKirimanCatat } from '@/lib/catatan-pengerjaan';
import { catatKejadian } from '@/lib/catatan-pengerjaan-db';

/**
 * Catatan pengerjaan tes teknis (putaran 4): mulai dibuka, keluar halaman / pindah tab,
 * dan tempel teks (per soal). KETERANGAN untuk HRD saja; route sendiri, terpisah dari
 * simpan sementara & kirim jawaban — kiriman ini boleh hilang, jawaban tidak.
 */
export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const k = bacaKirimanCatat(await req.json().catch(() => null));
  if (!k) return NextResponse.json({ ok: true });
  const buka = await bukaTesTeknisKandidat(params.token);
  // Tautan tertutup / sudah dikirim: tidak ada yang dicatat, tanpa galat untuk kandidat.
  if (!buka.ok) return NextResponse.json({ ok: true });
  if (buka.sesi.simulasi) return NextResponse.json({ ok: true });
  await catatKejadian(`tes-teknis:${buka.tautan.id}`, k);
  return NextResponse.json({ ok: true });
}
