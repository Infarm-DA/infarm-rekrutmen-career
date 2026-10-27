import { prisma } from './prisma';
import { namaTesDb } from './kiriman';
import {
  BATAS_JUMLAH_TEMPLATE,
  periksaTemplate,
  type JenisTemplateWa,
} from './template-wa';

/**
 * Penyimpanan template WhatsApp. Aturannya di `template-wa.ts` (murni); di sini
 * cuma membaca dan menulis tabel `wa_templates`.
 */

export class TemplateWaError extends Error {}

export type TemplateWaTampil = {
  id: string;
  jenis: string;
  judul: string;
  isi: string;
  urut: number;
  updatedAt: string;
  /** Terpilih lebih dulu di panel kirim (Tahap H3). Tidak dibaca lagi sejak rotasi (27 Oktober 2026). */
  bawaan: boolean;
  /** Ikut dirotasi otomatis di panel kirim (27 Oktober 2026). */
  aktif: boolean;
  /** Nama akun yang terakhir mengubah — null untuk baris lama atau akun terhapus. */
  diubahOleh: string | null;
};

export async function daftarTemplateWa(jenis: JenisTemplateWa): Promise<TemplateWaTampil[]> {
  const baris = await prisma.templateWa.findMany({
    where: { jenis },
    orderBy: [{ urut: 'asc' }, { createdAt: 'asc' }],
  });
  // Baris dari sebelum Tahap H3 belum punya `diubahOlehId`; yang membuatnya
  // adalah pengubah terakhir yang diketahui.
  const ids = [
    ...new Set(baris.map((t) => t.diubahOlehId ?? t.createdById).filter((x): x is string => Boolean(x))),
  ];
  const pengguna = ids.length
    ? await prisma.hrdUser.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
    : [];
  const namaDari = new Map(pengguna.map((p) => [p.id, p.name]));
  return baris.map((t) => {
    const oleh = t.diubahOlehId ?? t.createdById;
    return {
      id: t.id,
      jenis: t.jenis,
      judul: t.judul,
      isi: t.isi,
      urut: t.urut,
      updatedAt: t.updatedAt.toISOString(),
      bawaan: t.bawaan,
      aktif: t.aktif,
      diubahOleh: oleh ? (namaDari.get(oleh) ?? null) : null,
    };
  });
}

/**
 * Menyalakan/mematikan satu variasi dalam ROTASI (27 Oktober 2026) —
 * menggantikan "default": panel kirim memilih acak di antara variasi aktif,
 * supaya undangan berurutan tidak berbunyi sama. Variasi tersimpan sudah lolos
 * pemeriksa saat disimpan, jadi menyalakan tidak memeriksa ulang.
 */
export async function aturAktifTemplateWa(id: string, aktif: boolean, olehId: string) {
  const lama = await prisma.templateWa.findUnique({ where: { id }, select: { id: true } });
  if (!lama) throw new TemplateWaError('Template tidak ditemukan.');
  await prisma.templateWa.update({ where: { id }, data: { aktif, diubahOlehId: olehId } });
}

/**
 * Menandai satu variasi sebagai default (Tahap H3, keputusan HRD 24 Oktober
 * 2026). SATU transaksi: semua variasi jenis itu dilepas dulu, baru yang
 * dipilih dipasang — dua default berarti panel kirim memilih salah satunya
 * menurut urutan baris, dan tidak ada yang memutuskannya begitu.
 *
 * `id` null = lepaskan default (kembali ke "pilih dulu").
 */
export async function jadikanBawaanTemplateWa(jenis: JenisTemplateWa, id: string | null, olehId: string) {
  if (id) {
    const lama = await prisma.templateWa.findUnique({ where: { id }, select: { jenis: true } });
    if (!lama || lama.jenis !== jenis) throw new TemplateWaError('Template tidak ditemukan.');
  }
  await prisma.$transaction([
    prisma.templateWa.updateMany({ where: { jenis, bawaan: true }, data: { bawaan: false } }),
    ...(id ? [prisma.templateWa.update({ where: { id }, data: { bawaan: true, diubahOlehId: olehId } })] : []),
  ]);
}

export async function buatTemplateWa(
  input: { jenis: string; judul: string; isi: string },
  olehId: string,
) {
  // Nama asli tes dari database ikut ditolak (K4, 22 Oktober 2026).
  const masalah = periksaTemplate(input, { namaTesTambahan: await namaTesDb() });
  if (masalah.length > 0) throw new TemplateWaError(masalah.join(' '));

  const jumlah = await prisma.templateWa.count({ where: { jenis: input.jenis } });
  if (jumlah >= BATAS_JUMLAH_TEMPLATE) {
    throw new TemplateWaError(
      `Paling banyak ${BATAS_JUMLAH_TEMPLATE} template per jenis pesan. Hapus atau ubah yang sudah ada.`,
    );
  }
  const terakhir = await prisma.templateWa.aggregate({
    where: { jenis: input.jenis },
    _max: { urut: true },
  });

  return prisma.templateWa.create({
    data: {
      jenis: input.jenis,
      judul: input.judul.trim(),
      isi: input.isi.trim(),
      urut: (terakhir._max.urut ?? 0) + 1,
      createdById: olehId,
      diubahOlehId: olehId,
    },
  });
}

export async function ubahTemplateWa(id: string, input: { judul: string; isi: string }, olehId: string) {
  const lama = await prisma.templateWa.findUnique({ where: { id } });
  if (!lama) throw new TemplateWaError('Template tidak ditemukan.');
  // Jenis dibaca dari BARISNYA, bukan dari pemanggil: menyunting isi tidak
  // boleh memindahkan template ke jenis pesan lain.
  const masalah = periksaTemplate(
    { jenis: lama.jenis, judul: input.judul, isi: input.isi },
    { namaTesTambahan: await namaTesDb() },
  );
  if (masalah.length > 0) throw new TemplateWaError(masalah.join(' '));
  return prisma.templateWa.update({
    where: { id },
    data: { judul: input.judul.trim(), isi: input.isi.trim(), diubahOlehId: olehId },
  });
}

/**
 * Dihapus sungguhan, bukan diarsipkan: pesan WA tidak pernah tersimpan dan tidak
 * ada baris lain yang merujuk template ini. Yang pernah memakainya tetap
 * terbaca dari `review_logs`, yang menyalin JUDULNYA, bukan id-nya.
 */
export async function hapusTemplateWa(id: string) {
  const lama = await prisma.templateWa.findUnique({ where: { id }, select: { id: true } });
  if (!lama) throw new TemplateWaError('Template tidak ditemukan.');
  await prisma.templateWa.delete({ where: { id } });
}
