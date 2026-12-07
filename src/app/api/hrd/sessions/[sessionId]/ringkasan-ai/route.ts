import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { KALIMAT_AI_OFF, periksaRingkasan } from '@/lib/ai/ai-aturan';
import { AiError, aiNyala, keadaanAi, ringkasanSesi, susunRingkasan, ubahRingkasan } from '@/lib/ai/ai-db';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Tab "Ringkasan untuk user" di Tinjau hasil (putaran 5, mockup AiTinjauRingkasan).
 * Semua HRD boleh menyusun, menyunting, dan menyetujui (mockup: "oleh [nama HRD]").
 *
 * GET  — ringkasan terbaru sesi + apakah Susun bisa ditekan (fitur nyala, penyedia
 *        sah, batas biaya belum habis).
 * POST — SUSUN · SIMPAN · SETUJUI. `idDilihat` = ringkasan yang sedang dilihat
 *        layar; berbeda dari yang terbaru → 409 (dua HRD).
 *
 * Yang dikirim ke penyedia dirakit SERVER dari skor & tafsir saja
 * (`masukanSesi()`); layar tidak pernah mengirim isi masukan.
 */
export async function GET(_req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  try {
    const [k, r] = await Promise.all([keadaanAi(), ringkasanSesi(sessionId)]);
    return NextResponse.json({ ok: true, nyala: k.nyala, bolehSusun: k.bolehSusun, sebabTidakSusun: k.sebabTidakSusun, ringkasan: r.terbaru, disetujuiId: r.disetujuiId });
  } catch (e) {
    console.error('[ringkasan-ai] gagal membaca:', e);
    return NextResponse.json({ message: 'Ringkasan belum bisa dibaca. Tutup jendelanya lalu buka lagi.' }, { status: 500 });
  }
}

const bodySchema = z.discriminatedUnion('aksi', [
  z.object({ aksi: z.literal('SUSUN') }),
  z.object({ aksi: z.literal('SIMPAN'), isi: z.string().max(10_000), idDilihat: z.string().max(60).nullish() }),
  z.object({ aksi: z.literal('SETUJUI'), isi: z.string().max(10_000), idDilihat: z.string().max(60).nullish() }),
]);

export async function POST(req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const b = parsed.data;
  try {
    // AI OFF = baca saja: susun, simpan, dan setujui ditolak (7 Desember 2026).
    if (!(await aiNyala())) return NextResponse.json({ message: KALIMAT_AI_OFF }, { status: 409 });
    if (b.aksi === 'SUSUN') {
      const r = await susunRingkasan(sessionId, user.id);
      return NextResponse.json({ ok: true, id: r.id });
    }
    const salah = periksaRingkasan(b.isi);
    if (salah) return NextResponse.json({ message: salah }, { status: 400 });
    const r = await ubahRingkasan(sessionId, b.aksi, b.isi, b.idDilihat ?? null, user.id);
    return NextResponse.json({ ok: true, id: r.id });
  } catch (e) {
    if (e instanceof AiError) return NextResponse.json({ message: e.message }, { status: e.status });
    console.error('[ringkasan-ai] gagal:', e);
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 500 });
  }
}
