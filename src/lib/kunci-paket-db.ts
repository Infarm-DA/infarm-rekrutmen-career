import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Berapa kandidat yang sudah MENERIMA LINK dari sebuah lowongan — dasar kunci
 * paket psikotes & tes teknis (9i keputusan C1: "sudah menerima link" = link
 * dibuat, bukan simulasi; kunci berlaku selamanya).
 *
 * Dihitung dari sesi tes yang punya tes (sesi tanpa tes = langsung interview, tidak
 * membawa link apa pun) ditambah tautan tes teknis milik lamaran yang belum punya
 * sesi (lowongan tanpa psikotes).
 */
export async function jumlahPenerimaLink(positionId: string, db: Prisma.TransactionClient = prisma): Promise<number> {
  const [sesi, ujianTanpaSesi] = await Promise.all([
    // Sesi bertes, ATAU sesi gabung tanpa psikotes (lowongan tes teknis saja, 9i).
    db.testSession.count({
      where: { positionId, simulasi: false, OR: [{ attempts: { some: {} } }, { alur: 'GABUNG' }] },
    }),
    db.screeningSubmission.count({
      where: { positionId, jenis: 'UJIAN', application: { testSessionId: null } },
    }),
  ]);
  return sesi + ujianTanpaSesi;
}

/** Paket tersimpan sekarang: kode psikotes berurutan dan akar dokumen tes teknis berurutan. */
export async function paketTersimpan(positionId: string, db: Prisma.TransactionClient = prisma) {
  const [tes, ujian] = await Promise.all([
    db.positionTest.findMany({ where: { positionId }, orderBy: { sequence: 'asc' }, select: { testCode: true } }),
    db.positionScreeningForm.findMany({
      where: { positionId, form: { peran: 'UJIAN' } },
      orderBy: { sequence: 'asc' },
      select: { formId: true },
    }),
  ]);
  return { tes: tes.map((t) => t.testCode), ujian: ujian.map((u) => u.formId) };
}

/**
 * Nama lowongan TERKUNCI (sudah ada penerima link) yang memasang dokumen tes
 * teknis ini. Kosong = dokumen bebas diterbitkan. Hanya berarti untuk peran UJIAN.
 */
export async function lowonganTerkunciDokumen(akarId: string, db: Prisma.TransactionClient = prisma): Promise<string[]> {
  const pasang = await db.positionScreeningForm.findMany({
    where: { formId: akarId },
    select: { positionId: true, position: { select: { name: true } } },
  });
  const terkunci: string[] = [];
  for (const p of pasang) {
    if ((await jumlahPenerimaLink(p.positionId, db)) > 0) terkunci.push(p.position.name);
  }
  return terkunci;
}
