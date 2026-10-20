import { prisma } from './prisma';
import { catatPengaturan } from './catatan-pengaturan';
import { hasScoringEngine } from './scoring/registry';
import { periksaNyalakan, tolakUbahAktif } from './tes-aktif';

/**
 * Menyalakan / mematikan satu definisi test — HANYA SERVER. Aturannya
 * `tes-aktif.ts` (murni); dipakai route `/api/hrd/psikotes/tes` (admin) dan
 * `npm run tes:aktif`, keduanya lewat fungsi ini supaya sama-sama tercatat.
 */

export class TesAktifError extends Error {}

export async function ubahAktifTes(
  kode: string,
  aktif: boolean,
  /** `null` = lewat terminal. */
  olehId: string | null,
): Promise<{ kode: string; versi: number; berubah: boolean }> {
  const tolak = tolakUbahAktif(kode);
  if (tolak) throw new TesAktifError(tolak);

  const def = await prisma.testDefinition.findFirst({
    where: { code: kode },
    orderBy: { version: 'desc' },
    include: { _count: { select: { items: true } } },
  });
  if (!def) throw new TesAktifError(`Test dengan kode ${kode} tidak ditemukan.`);
  if (def.isActive === aktif) return { kode: def.code, versi: def.version, berubah: false };

  if (aktif) {
    const kembar = await prisma.testDefinition.findMany({
      where: { name: def.name, isActive: true, id: { not: def.id } },
      select: { code: true },
    });
    const masalah = periksaNyalakan({
      nama: def.name,
      jumlahSoal: def._count.items,
      adaEngine: hasScoringEngine(def.scoringMethod, def.formulaVersion),
      namaKembarAktif: kembar.map((k) => k.code),
      scoringMethod: def.scoringMethod,
      formulaVersion: def.formulaVersion,
    });
    if (masalah.length > 0) {
      throw new TesAktifError(
        `${def.name} belum bisa dinyalakan: ${masalah.join('; ')}. Kandidat yang terlanjur dikirimi ` +
          'test ini akan tersangkut di sesi yang tidak bisa diselesaikan.',
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.testDefinition.update({ where: { id: def.id }, data: { isActive: aktif } });
    await catatPengaturan(tx, {
      jenis: 'TES_AKTIF',
      sasaran: def.code,
      sebelum: { aktif: def.isActive, versi: def.version },
      sesudah: { aktif, versi: def.version },
      olehId,
    });
  });
  return { kode: def.code, versi: def.version, berubah: true };
}
