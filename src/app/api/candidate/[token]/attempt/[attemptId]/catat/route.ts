import { NextResponse } from 'next/server';
import { resolveSesiTiket } from '@/lib/candidate-session';
import { bacaKirimanCatat } from '@/lib/catatan-pengerjaan';
import { catatKejadian } from '@/lib/catatan-pengerjaan-db';

/**
 * Catatan pengerjaan psikotes (putaran 4): "keluar halaman / pindah tab" selama attempt
 * berjalan. KETERANGAN untuk HRD saja — skor tidak diubah, tidak ditolak otomatis.
 * Route SENDIRI, bukan menumpang simpan jawaban: kiriman ini boleh hilang, jawaban tidak.
 * Selalu menjawab 200 kecuali token/attempt tidak sah — peramban tidak pernah mengulang.
 */
export async function POST(req: Request, props: { params: Promise<{ token: string; attemptId: string }> }) {
  const params = await props.params;
  const k = bacaKirimanCatat(await req.json().catch(() => null));
  if (!k || k.jenis !== 'KELUAR') return NextResponse.json({ ok: true });
  const guard = await resolveSesiTiket(params.token);
  if (!guard.ok) return NextResponse.json({ message: 'Sesi tidak valid.' }, { status: 403 });
  const attempt = guard.session.attempts.find((a) => a.id === params.attemptId);
  if (!attempt) return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  // Simulasi HRD tidak dicatat; attempt yang sudah selesai juga tidak.
  if (guard.session.simulasi || attempt.status !== 'IN_PROGRESS') return NextResponse.json({ ok: true });
  await catatKejadian(`attempt:${attempt.id}`, k);
  return NextResponse.json({ ok: true });
}
