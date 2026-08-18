import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Daftar lowongan sebagai data.
 *
 * Masalah yang diselesaikan di sini kecil kelihatannya tapi merusak semua
 * laporan: selama posisi hanya berupa ketikan bebas, "AI Specialist",
 * "Ai specialist", dan "AI  Specialist" terhitung tiga lowongan berbeda.
 * Angka per lowongan jadi salah, dan tidak ada di layar mana pun yang
 * memberi tahu bahwa angkanya salah.
 *
 * Cara mengatasinya sengaja BUKAN dengan melarang ketikan bebas. Lowongan baru
 * memang muncul kapan saja, dan memaksa HRD membuat lowongan dulu sebelum bisa
 * menangani satu lamaran akan membuat halaman lamaran macet di saat paling
 * sibuk. Yang dipakai: ketikan tetap diterima, lalu dicocokkan ke bentuk baku
 * lewat `slugPosisi()`. Ejaan yang berbeda jatuh ke baris yang sama dengan
 * sendirinya.
 */

/**
 * Bentuk baku satu nama lowongan.
 *
 * Yang disamakan hanya hal yang jelas-jelas bukan perbedaan makna: besar-kecil
 * huruf, spasi berlebih, dan tanda baca di ujung. Yang TIDAK disamakan: salah
 * ketik, singkatan, dan sinonim — "Staff IT" dan "IT Support" tetap dua
 * lowongan, dan memang seharusnya begitu. Untuk kasus seperti itu ada
 * penggabungan manual di halaman lowongan, yang dilakukan orang karena hanya
 * orang yang tahu keduanya memang satu.
 */
export function slugPosisi(nama: string): string {
  return nama
    .trim()
    .toLowerCase()
    .replace(/[.,;:]+$/g, '')
    .replace(/\s+/g, ' ');
}

/** Rapikan tampilan nama: buang spasi ganda, biarkan huruf besar-kecilnya. */
export function rapikanNama(nama: string): string {
  return nama.trim().replace(/\s+/g, ' ');
}

/**
 * Cari lowongan yang cocok, buat kalau belum ada.
 *
 * Nama TIDAK ditimpa kalau lowongannya sudah ada. Ejaan yang tercatat pertama
 * kali dianggap ejaan resminya; kalau HRD ingin mengubahnya, tempatnya di
 * halaman lowongan — bukan sebagai efek samping menangani satu lamaran.
 *
 * `tx` diterima supaya pemanggilnya bisa memasukkan ini ke dalam transaksi yang
 * sudah berjalan.
 */
export async function pastikanPosisi(
  nama: string | null | undefined,
  tx: Prisma.TransactionClient = prisma,
): Promise<string | null> {
  const bersih = rapikanNama(nama ?? '');
  if (!bersih) return null;

  const slug = slugPosisi(bersih);
  if (!slug) return null;

  const posisi = await tx.position.upsert({
    where: { slug },
    // Sengaja kosong: baris yang sudah ada tidak disentuh sama sekali.
    update: {},
    create: { name: bersih, slug },
    select: { id: true },
  });
  return posisi.id;
}

export type PosisiRingkas = { id: string; name: string; isActive: boolean };

/** Daftar lowongan untuk kotak pilihan. Yang aktif didahulukan. */
export async function daftarPosisi(): Promise<PosisiRingkas[]> {
  return prisma.position.findMany({
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    select: { id: true, name: true, isActive: true },
  });
}

export class PosisiError extends Error {}

/**
 * Menggabungkan dua lowongan yang ternyata satu.
 *
 * Ini yang membereskan sisa-sisa masa sebelum daftar lowongan ada: "Staff IT"
 * dan "IT Support" yang sebenarnya sama, atau salah ketik yang terlanjur
 * tersimpan sebagai lowongan tersendiri.
 *
 * Lamaran dan sesi dipindahkan lebih dulu, baru barisnya dihapus — kalau
 * urutannya dibalik, `onDelete: SetNull` akan memutus keduanya dan lamaran itu
 * kehilangan lowongannya tanpa ada yang menyadari.
 */
export async function gabungPosisi(dariId: string, keId: string) {
  if (dariId === keId) throw new PosisiError('Lowongan asal dan tujuan sama.');

  const [dari, ke] = await Promise.all([
    prisma.position.findUnique({ where: { id: dariId }, select: { id: true, name: true } }),
    prisma.position.findUnique({ where: { id: keId }, select: { id: true, name: true } }),
  ]);
  if (!dari) throw new PosisiError('Lowongan yang akan digabung tidak ditemukan.');
  if (!ke) throw new PosisiError('Lowongan tujuan tidak ditemukan.');

  return prisma.$transaction(async (tx) => {
    const lamaran = await tx.application.updateMany({
      where: { positionId: dariId },
      data: { positionId: keId },
    });
    const sesi = await tx.testSession.updateMany({
      where: { positionId: dariId },
      data: { positionId: keId },
    });
    await tx.position.delete({ where: { id: dariId } });
    return { dari: dari.name, ke: ke.name, lamaran: lamaran.count, sesi: sesi.count };
  });
}
