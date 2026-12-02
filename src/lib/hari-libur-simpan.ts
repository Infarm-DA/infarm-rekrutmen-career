import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { catatPengaturan, namaPengguna } from './catatan-pengaturan';
import { tanggalTeks } from './kalender-db';
import { kalimatTanggalKembar, periksaIsianLibur, type IsianLibur } from './hari-libur';

/**
 * Tulis Pengaturan → Hari libur (fitur #8, 3 Desember 2026) — HANYA SERVER,
 * dipanggil route admin. Setiap perubahan + catatannya (`catatan_pengaturan`
 * jenis HARI_LIBUR: siapa, kapan, sebelum → sesudah) satu transaksi.
 * Tanggal kembar ditolak (indeks unik), bukan ditimpa.
 */

export class HariLiburError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const PILIH = { id: true, tanggal: true, jenis: true, nama: true, kantorMasuk: true, sumber: true, asal: true } satisfies Prisma.HariLiburSelect;
type Baris = Prisma.HariLiburGetPayload<{ select: typeof PILIH }>;

function isiCatatan(b: Baris) {
  return { tanggal: tanggalTeks(b.tanggal), jenis: b.jenis, nama: b.nama, kantorMasuk: b.kantorMasuk, sumber: b.sumber };
}

function periksa(x: IsianLibur) {
  const p = periksaIsianLibur(x);
  if (!p.ok) throw new HariLiburError(p.masalah.join(' '), 400);
  return p.nilai;
}

function kembar(e: unknown, tanggal: string): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new HariLiburError(kalimatTanggalKembar(tanggal), 409);
  throw e;
}

export async function tambahHariLibur(x: IsianLibur, olehId: string) {
  const v = periksa(x);
  try {
    return await prisma.$transaction(async (tx) => {
      const ada = await tx.hariLibur.findUnique({ where: { tanggal: new Date(`${v.tanggal}T00:00:00.000Z`) }, select: { id: true } });
      if (ada) throw new HariLiburError(kalimatTanggalKembar(v.tanggal), 409);
      const b = await tx.hariLibur.create({
        data: { tanggal: new Date(`${v.tanggal}T00:00:00.000Z`), jenis: v.jenis, nama: v.nama, sumber: v.sumber, kantorMasuk: v.kantorMasuk, asal: 'ADMIN', dibuatOlehId: olehId, diubahOlehId: olehId },
        select: PILIH,
      });
      await catatPengaturan(tx, { jenis: 'HARI_LIBUR', sasaran: `libur:${v.tanggal}`, sebelum: null, sesudah: isiCatatan(b), olehId });
      return b;
    });
  } catch (e) {
    return kembar(e, v.tanggal);
  }
}

export async function ubahHariLibur(id: string, x: IsianLibur, olehId: string) {
  const v = periksa(x);
  try {
    return await prisma.$transaction(async (tx) => {
      const lama = await tx.hariLibur.findUnique({ where: { id }, select: PILIH });
      if (!lama) throw new HariLiburError('Hari libur ini sudah tidak ada. Muat ulang halaman.', 404);
      if (tanggalTeks(lama.tanggal) !== v.tanggal) {
        const ada = await tx.hariLibur.findUnique({ where: { tanggal: new Date(`${v.tanggal}T00:00:00.000Z`) }, select: { id: true } });
        if (ada) throw new HariLiburError(kalimatTanggalKembar(v.tanggal), 409);
      }
      const b = await tx.hariLibur.update({
        where: { id },
        data: { tanggal: new Date(`${v.tanggal}T00:00:00.000Z`), jenis: v.jenis, nama: v.nama, sumber: v.sumber, kantorMasuk: v.kantorMasuk, diubahOlehId: olehId },
        select: PILIH,
      });
      await catatPengaturan(tx, { jenis: 'HARI_LIBUR', sasaran: `libur:${v.tanggal}`, sebelum: isiCatatan(lama), sesudah: isiCatatan(b), olehId });
      return b;
    });
  } catch (e) {
    return kembar(e, v.tanggal);
  }
}

export async function hapusHariLibur(id: string, olehId: string) {
  return prisma.$transaction(async (tx) => {
    const lama = await tx.hariLibur.findUnique({ where: { id }, select: PILIH });
    if (!lama) throw new HariLiburError('Hari libur ini sudah tidak ada. Muat ulang halaman.', 404);
    await tx.hariLibur.delete({ where: { id } });
    await catatPengaturan(tx, { jenis: 'HARI_LIBUR', sasaran: `libur:${tanggalTeks(lama.tanggal)}`, sebelum: isiCatatan(lama), sesudah: null, olehId });
    return lama;
  });
}

/** Daftar lengkap untuk halaman Pengaturan (semua tahun), urut tanggal. */
export async function daftarHariLibur() {
  const baris = await prisma.hariLibur.findMany({ select: PILIH, orderBy: { tanggal: 'asc' } });
  return baris.map((b) => ({ ...b, tanggal: tanggalTeks(b.tanggal) }));
}

/** "Terakhir diubah {nama} · {tanggal, jam} WIB" — catatan HARI_LIBUR terbaru. */
export async function perubahanTerakhirHariLibur(): Promise<{ nama: string | null; pada: Date } | null> {
  const c = await prisma.catatanPengaturan.findFirst({ where: { jenis: 'HARI_LIBUR' }, orderBy: { createdAt: 'desc' }, select: { olehId: true, createdAt: true } });
  if (!c) return null;
  const nama = c.olehId ? ((await namaPengguna([c.olehId])).get(c.olehId) ?? null) : null;
  return { nama, pada: c.createdAt };
}
