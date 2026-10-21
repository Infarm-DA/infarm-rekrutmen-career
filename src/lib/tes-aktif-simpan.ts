import { prisma } from './prisma';
import { catatPengaturan } from './catatan-pengaturan';
import { hasScoringEngine } from './scoring/registry';
import { periksaNyalakan, tolakUbahAktif } from './tes-aktif';
import { statusLowongan } from './lowongan';

/**
 * Menyalakan / mematikan satu definisi test — HANYA SERVER. Aturannya
 * `tes-aktif.ts` (murni); dipakai route `/api/hrd/psikotes/tes` (admin) dan
 * `npm run tes:aktif`, keduanya lewat fungsi ini supaya sama-sama tercatat.
 */

export class TesAktifError extends Error {}

/**
 * Lowongan yang MASIH DIBUKA (bukan `DITUTUP`) dan paketnya memuat tes ini,
 * per kode tes (H7b, 21 Oktober 2026). Sejak tes mati di paket MENOLAK link
 * (temuan P3), mematikan tes yang masih dipakai berarti seluruh kandidat baru
 * lowongan itu tidak bisa dikirimi link — jadi itu ditegaskan dulu, dengan
 * nama lowongannya. "Lewat tanggal tutup" ikut: belum ada yang memutuskannya
 * ditutup, dan kandidatnya masih bisa sedang berjalan.
 */
export async function lowonganDibukaPerTes(kode?: string): Promise<Map<string, string[]>> {
  const baris = await prisma.positionTest.findMany({
    where: { ...(kode ? { testCode: kode } : {}) },
    select: {
      testCode: true,
      position: { select: { name: true, isActive: true, openAt: true, closeAt: true } },
    },
  });
  const sekarang = new Date();
  const hasil = new Map<string, string[]>();
  for (const b of baris) {
    const p = b.position;
    if (statusLowongan({ aktif: p.isActive, openAt: p.openAt, closeAt: p.closeAt }, sekarang) === 'DITUTUP') continue;
    hasil.set(b.testCode, [...(hasil.get(b.testCode) ?? []), p.name].sort((a, c) => a.localeCompare(c, 'id')));
  }
  return hasil;
}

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
