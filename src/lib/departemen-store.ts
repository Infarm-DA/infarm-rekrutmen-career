import { prisma } from './prisma';
import { periksaNamaDepartemen, slugDepartemen, type DepartemenPilihan } from './departemen';

export class DepartemenError extends Error {}

/** Seluruh departemen, urut tambah lalu abjad, beserta berapa lowongan memakainya. */
export async function daftarDepartemen(): Promise<DepartemenPilihan[]> {
  const baris = await prisma.departemen.findMany({
    orderBy: [{ urut: 'asc' }, { nama: 'asc' }],
    select: { id: true, nama: true, _count: { select: { lowongan: true } } },
  });
  return baris.map((d) => ({ id: d.id, nama: d.nama, dipakai: d._count.lowongan }));
}

export async function buatDepartemen(nama: string) {
  const ada = await prisma.departemen.findMany({ select: { nama: true } });
  const masalah = periksaNamaDepartemen(nama, ada.map((x) => x.nama));
  if (masalah.length > 0) throw new DepartemenError(masalah.join(' • '));

  const terakhir = await prisma.departemen.aggregate({ _max: { urut: true } });
  return prisma.departemen.create({
    data: {
      nama: nama.trim().replace(/\s+/g, ' '),
      slug: slugDepartemen(nama),
      urut: (terakhir._max.urut ?? 0) + 1,
    },
    select: { id: true, nama: true },
  });
}

/**
 * Departemen yang masih dipakai lowongan TIDAK bisa dihapus. Relasinya
 * `RESTRICT`, jadi database ikut menolak — tapi pesannya tidak bisa dibaca
 * HRD, dan yang perlu dibaca justru berapa lowongan yang memakainya.
 */
export async function hapusDepartemen(id: string) {
  const baris = await prisma.departemen.findUnique({
    where: { id },
    select: { nama: true, _count: { select: { lowongan: true } } },
  });
  if (!baris) throw new DepartemenError('Departemen tidak ditemukan.');
  if (baris._count.lowongan > 0) {
    throw new DepartemenError(
      `"${baris.nama}" masih dipakai ${baris._count.lowongan} lowongan. Ganti departemen lowongan itu dulu lewat Rincian.`,
    );
  }
  await prisma.departemen.delete({ where: { id } });
  return { nama: baris.nama };
}
