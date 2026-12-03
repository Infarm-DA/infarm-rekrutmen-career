import { prisma } from '@/lib/prisma';
import { awalBulanDepan, bulanWib, FITUR_RINGKASAN, kalimatBiaya, statusBiaya } from '@/lib/ai/ai-aturan';

/**
 * Peringatan biaya AI untuk ADMIN di bilah atas setiap halaman HRD (putaran 5):
 * 80% batas bulan ini → peringatan; 100% → "Susun ringkasan (AI)" berhenti.
 * Hanya kalau fitur menyala. Server component, gagal membaca = diam (fitur
 * tambahan tidak boleh mematikan halaman).
 */
export async function PeringatanBiayaAi({ admin }: { admin: boolean }) {
  if (!admin) return null;
  try {
    const p = await prisma.pengaturanAi.findUnique({ where: { fitur: FITUR_RINGKASAN }, select: { nyala: true, batasBiayaSen: true } });
    if (!p?.nyala || p.batasBiayaSen === null) return null;
    const sekarang = new Date();
    const r = await prisma.pemakaianAi.aggregate({ where: { fitur: FITUR_RINGKASAN, bulan: bulanWib(sekarang) }, _sum: { biayaSen: true } });
    const kalimat = kalimatBiaya(statusBiaya(r._sum.biayaSen ?? 0, p.batasBiayaSen).tingkat, awalBulanDepan(sekarang));
    if (!kalimat) return null;
    return (
      <p role="status" className="m-0 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-isi text-amber-800">
        {kalimat}{' '}
        <a href="/hrd/pengaturan?tab=ai" className="font-semibold text-amber-900 underline">
          Pengaturan → AI
        </a>
      </p>
    );
  } catch {
    return null;
  }
}
