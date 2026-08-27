import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiAdminUser, getApiHrdUser } from '@/lib/guards';
import {
  PosisiError,
  gabungPosisi,
  rapikanNama,
  simpanPaketLowongan,
  slugPosisi,
} from '@/lib/posisi';
import { periksaRentang, rapikanJabatan } from '@/lib/lowongan';
import { simpanPaketScreening } from '@/lib/screening-paket';
import { ScreeningError } from '@/lib/screening-store';

export const dynamic = 'force-dynamic';

/**
 * Tanggal tanpa jam, bentuk `YYYY-MM-DD`.
 *
 * Sengaja tidak menerima waktu penuh dari browser. Kolomnya DATE, dan jam yang
 * ikut terkirim akan digeser zona waktu server — lowongan yang ditutup tanggal
 * 20 bisa tersimpan sebagai tanggal 19 tanpa ada yang menyadari.
 */
const tanggal = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal harus berbentuk YYYY-MM-DD.')
  .nullable();

/** Teks kosong dari kotak isian dianggap "tidak diisi", bukan string kosong. */
function atauNull(nilai: string | null): string | null {
  const bersih = (nilai ?? '').trim().replace(/\s+/g, ' ');
  return bersih === '' ? null : bersih;
}

const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('RENAME'), nama: z.string().min(2).max(120) }),
  z.object({ action: z.literal('AKTIF'), aktif: z.boolean() }),
  /**
   * Menggabungkan lowongan yang ternyata satu. Yang di URL adalah lowongan yang
   * DIHAPUS; isinya pindah ke `keId`.
   *
   * Khusus admin. Menggabungkan tidak bisa dibatalkan — begitu dua lowongan
   * menyatu, tidak ada catatan yang bisa memisahkannya lagi. Membuat dan
   * menutup lowongan boleh siapa saja karena keduanya bisa diperbaiki.
   */
  z.object({ action: z.literal('GABUNG'), keId: z.string().min(1) }),
  /**
   * Rincian lowongan: jenjang jabatan, nama posisi, masa buka, jumlah yang
   * dicari. Semuanya boleh dikosongkan — mengosongkan adalah tindakan yang sah,
   * jadi field-nya `.nullable()` dan bukan `.optional()`. Kalau opsional,
   * "hapus tanggal tutup" tidak bisa dibedakan dari "jangan sentuh tanggalnya".
   */
  z.object({
    action: z.literal('RINCI'),
    jabatan: z.string().max(80).nullable(),
    posisi: z.string().max(120).nullable(),
    openAt: tanggal,
    closeAt: tanggal,
    kuota: z.number().int().min(1).max(999).nullable(),
  }),
  /** Paket tes. Daftar kode, URUT sesuai urutan pengerjaan. */
  z.object({
    action: z.literal('PAKET'),
    testCodes: z.array(z.string().min(1)).max(20),
  }),
  /**
   * Naskah perjanjian & paket form screening.
   *
   * Keduanya sekaligus, bukan dua tindakan terpisah: yang dikirim kandidat
   * adalah satu tautan berisi naskah beserta formnya, dan menyimpannya
   * setengah-setengah membuat keadaan yang tidak pernah dimaksudkan siapa
   * pun — naskah baru dengan paket form yang lama.
   *
   * `naskahId` nullable, bukan optional: mengosongkan naskah adalah tindakan
   * yang sah, dan kalau opsional, "lepaskan naskahnya" tidak bisa dibedakan
   * dari "jangan sentuh naskahnya".
   */
  z.object({
    action: z.literal('SCREENING'),
    naskahId: z.string().min(1).max(60).nullable(),
    formIds: z.array(z.string().min(1).max(60)).max(10),
    // Ujian tulis disimpan lewat tindakan yang SAMA, bukan tindakan keempat:
    // ketiganya bagian dari satu tautan yang sama, dan menyimpannya
    // setengah-setengah membuat keadaan yang tidak pernah dimaksudkan siapa pun.
    //
    // Optional, bukan wajib: pemanggil lama yang belum menyebutkannya tidak
    // boleh diam-diam MENGOSONGKAN ujian lowongan itu. Yang mengosongkan
    // adalah daftar kosong yang dikirim dengan sengaja.
    ujianIds: z.array(z.string().min(1).max(60)).max(10).optional(),
  }),
]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  const body = parsed.data;

  const user =
    body.action === 'GABUNG' ? await getApiAdminUser() : await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const posisi = await prisma.position.findUnique({ where: { id: params.id } });
  if (!posisi) return NextResponse.json({ message: 'Lowongan tidak ditemukan.' }, { status: 404 });

  try {
    switch (body.action) {
      case 'RENAME': {
        const nama = rapikanNama(body.nama);
        const slug = slugPosisi(nama);

        // Mengganti nama sampai bentuk bakunya bertabrakan dengan lowongan lain
        // BUKAN penggantian nama — itu penggabungan, dan penggabungan menghapus
        // satu baris. Bedanya terlalu besar untuk terjadi diam-diam.
        const bentrok = await prisma.position.findUnique({
          where: { slug },
          select: { id: true, name: true },
        });
        if (bentrok && bentrok.id !== posisi.id) {
          return NextResponse.json(
            {
              message:
                `Nama itu bentrok dengan lowongan “${bentrok.name}”. Kalau keduanya memang ` +
                'lowongan yang sama, pakai "Gabungkan" — bukan ganti nama.',
            },
            { status: 409 },
          );
        }

        const out = await prisma.position.update({
          where: { id: posisi.id },
          data: { name: nama, slug },
        });
        return NextResponse.json({ ok: true, posisi: out });
      }

      case 'AKTIF': {
        const out = await prisma.position.update({
          where: { id: posisi.id },
          data: { isActive: body.aktif },
        });
        return NextResponse.json({ ok: true, posisi: out });
      }

      case 'GABUNG': {
        const hasil = await gabungPosisi(posisi.id, body.keId);
        return NextResponse.json({ ok: true, ...hasil });
      }

      case 'RINCI': {
        // Tanggal disusun pada tengah malam UTC — bentuk yang sama dengan yang
        // dikembalikan kolom DATE, jadi apa yang diketik HRD hari ini akan
        // terbaca sebagai tanggal yang sama saat dibaca lagi besok.
        const openAt = body.openAt ? new Date(`${body.openAt}T00:00:00.000Z`) : null;
        const closeAt = body.closeAt ? new Date(`${body.closeAt}T00:00:00.000Z`) : null;

        const keliru = periksaRentang(openAt, closeAt);
        if (keliru) {
          return NextResponse.json(
            {
              message:
                `${keliru} Lowongan seperti itu tidak akan pernah menerima satu lamaran pun, ` +
                'dan tidak ada layar yang memberitahukannya.',
            },
            { status: 400 },
          );
        }

        const out = await prisma.position.update({
          where: { id: posisi.id },
          data: {
            jabatan: rapikanJabatan(body.jabatan),
            posisi: atauNull(body.posisi),
            openAt,
            closeAt,
            kuota: body.kuota,
          },
        });
        return NextResponse.json({ ok: true, posisi: out });
      }

      case 'PAKET': {
        const paket = await simpanPaketLowongan(posisi.id, body.testCodes);
        return NextResponse.json({ ok: true, jumlah: paket.length });
      }

      case 'SCREENING': {
        const hasil = await simpanPaketScreening(posisi.id, {
          naskahAkarId: body.naskahId,
          formAkarIds: body.formIds,
          ujianAkarIds: body.ujianIds,
        });
        return NextResponse.json({
          ok: true,
          jumlahForm: hasil.formAkarIds.length,
          jumlahUjian: hasil.ujianAkarIds.length,
        });
      }
    }
  } catch (error) {
    if (error instanceof PosisiError || error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}

/**
 * Menghapus lowongan yang belum pernah dipakai.
 *
 * Yang sudah pernah dipakai tidak dihapus — `onDelete: SetNull` akan memutus
 * lamaran dan sesi lama dari lowongannya tanpa peringatan apa pun, dan laporan
 * periode itu langsung berubah. Untuk yang sudah terpakai, yang benar adalah
 * menutupnya (nonaktif) atau menggabungkannya.
 */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const user = await getApiAdminUser();
  if (!user) return NextResponse.json({ message: 'Khusus administrator.' }, { status: 401 });

  const posisi = await prisma.position.findUnique({
    where: { id: params.id },
    select: { id: true, _count: { select: { applications: true, sessions: true } } },
  });
  if (!posisi) return NextResponse.json({ message: 'Lowongan tidak ditemukan.' }, { status: 404 });

  const dipakai = posisi._count.applications + posisi._count.sessions;
  if (dipakai > 0) {
    return NextResponse.json(
      {
        message:
          `Lowongan ini sudah dipakai ${dipakai} lamaran/sesi. Menghapusnya akan memutus ` +
          'hubungan itu dan mengubah laporan yang sudah ada. Tutup saja lowongannya, atau ' +
          'gabungkan ke lowongan lain.',
      },
      { status: 409 },
    );
  }

  await prisma.position.delete({ where: { id: posisi.id } });
  return NextResponse.json({ ok: true });
}
