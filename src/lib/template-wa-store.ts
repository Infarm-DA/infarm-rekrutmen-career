import { prisma } from './prisma';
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
};

export async function daftarTemplateWa(jenis: JenisTemplateWa): Promise<TemplateWaTampil[]> {
  const baris = await prisma.templateWa.findMany({
    where: { jenis },
    orderBy: [{ urut: 'asc' }, { createdAt: 'asc' }],
  });
  return baris.map((t) => ({
    id: t.id,
    jenis: t.jenis,
    judul: t.judul,
    isi: t.isi,
    urut: t.urut,
    updatedAt: t.updatedAt.toISOString(),
  }));
}

export async function buatTemplateWa(
  input: { jenis: string; judul: string; isi: string },
  olehId: string,
) {
  const masalah = periksaTemplate(input);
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
    },
  });
}

export async function ubahTemplateWa(id: string, input: { judul: string; isi: string }) {
  const lama = await prisma.templateWa.findUnique({ where: { id } });
  if (!lama) throw new TemplateWaError('Template tidak ditemukan.');
  // Jenis dibaca dari BARISNYA, bukan dari pemanggil: menyunting isi tidak
  // boleh memindahkan template ke jenis pesan lain.
  const masalah = periksaTemplate({ jenis: lama.jenis, judul: input.judul, isi: input.isi });
  if (masalah.length > 0) throw new TemplateWaError(masalah.join(' '));
  return prisma.templateWa.update({
    where: { id },
    data: { judul: input.judul.trim(), isi: input.isi.trim() },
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
