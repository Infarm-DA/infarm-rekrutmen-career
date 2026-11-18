import { prisma } from './prisma';
import { catatPengaturan } from './catatan-pengaturan';
import { BATAS_LAPORAN_TERPUTUS, layakDicatat } from './koneksi-terputus';

/**
 * T048, sumber `BUKA_ULANG`: halaman tes Kraepelin kotak dibuka (lagi) di tengah
 * tes. Selang sejak jawaban TERAKHIR yang sampai ke server dicatat kalau
 * ≥15 detik. Tanpa jawaban sama sekali tidak dicatat — itu pembukaan pertama.
 *
 * Tidak pernah melempar: catatan ini keterangan, dan halaman tes kandidat tidak
 * boleh gagal karenanya.
 */
export async function catatBukaUlangKraepelin(attemptId: string): Promise<void> {
  try {
    const akhir = await prisma.rawResponse.findFirst({
      where: { testAttemptId: attemptId },
      orderBy: { answeredAt: 'desc' },
      select: { answeredAt: true },
    });
    if (!akhir) return;
    const detik = Math.round((Date.now() - akhir.answeredAt.getTime()) / 1000);
    if (!layakDicatat(detik)) return;
    const sasaran = `attempt:${attemptId}`;
    const sudah = await prisma.catatanPengaturan.count({ where: { jenis: 'KONEKSI_TERPUTUS', sasaran } });
    if (sudah >= BATAS_LAPORAN_TERPUTUS) return;
    await catatPengaturan(prisma, {
      jenis: 'KONEKSI_TERPUTUS',
      sasaran,
      sebelum: null,
      sesudah: { detik, sumber: 'BUKA_ULANG' },
      olehId: null,
    });
  } catch (e) {
    console.error('[T048] gagal mencatat buka ulang Kraepelin:', e);
  }
}
