import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError } from '@/lib/screening-store';
import { MASA_BERLAKU_BAWAAN, terbitkanTautan } from '@/lib/screening-link';

export const dynamic = 'force-dynamic';

/**
 * Menerbitkan tautan screening untuk satu pelamar.
 *
 * Yang dikembalikan memuat tautannya, dan itu **satu-satunya kali** tautan itu
 * bisa dibaca: yang tersimpan di database hanya sidiknya. Tautan tidak bisa
 * "ditampilkan ulang", hanya diterbitkan ulang — dan menerbitkan ulang
 * mematikan yang lama.
 *
 * Aplikasi TIDAK mengirim apa pun dari sini. Tautannya diserahkan ke layar HRD,
 * dan HRD-lah yang menekan kirim dari WhatsApp-nya sendiri. Tombol "buka
 * WhatsApp" yang memakai endpoint ini menyusul sebagai pekerjaan tersendiri.
 */
const schema = z.object({
  applicationId: z.string().min(1).max(60).optional(),
  validForDays: z.number().int().min(1).max(90).default(MASA_BERLAKU_BAWAAN),
});

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  const body = parsed.data;

  try {
    // Data tujuan disalin dari lamarannya, bukan diketik ulang di layar: nomor
    // yang disalin tangan adalah cara paling mudah mengirim tautan satu orang
    // ke orang lain, dan kekeliruan itu tidak menimbulkan error di mana pun.
    let lamaran: {
      id: string;
      applicantName: string | null;
      applicantEmail: string;
      phone: string | null;
      positionId: string | null;
    } | null = null;

    if (body.applicationId) {
      lamaran = await prisma.application.findUnique({
        where: { id: body.applicationId },
        select: {
          id: true,
          applicantName: true,
          applicantEmail: true,
          phone: true,
          positionId: true,
        },
      });
      if (!lamaran) {
        return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });
      }
    }

    const hasil = await terbitkanTautan({
      applicationId: lamaran?.id ?? null,
      positionId: lamaran?.positionId ?? null,
      nama: lamaran?.applicantName ?? null,
      email: lamaran?.applicantEmail ?? null,
      telepon: lamaran?.phone ?? null,
      validForDays: body.validForDays,
      olehId: user.id,
    });

    return NextResponse.json({
      ok: true,
      id: hasil.id,
      link: hasil.link,
      expiresAt: hasil.expiresAt,
      /** Apa yang benar-benar dikirim: naskah mana, versi berapa, dan form apa
       *  saja. "Tautan terkirim" tanpa keterangan isinya tidak bisa diperiksa
       *  siapa pun — dan sejak paketnya per lowongan, isinya memang berbeda
       *  antar kandidat. */
      naskahJudul: hasil.naskahJudul,
      naskahVersi: hasil.naskahVersi,
      formJudul: hasil.formJudul,
      formDilewati: hasil.formDilewati,
      /** Nomor tujuan dikembalikan apa adanya — belum dirapikan jadi format
       *  internasional. Perapihan nomor beserta penanganan nomor yang tidak
       *  terbaca ikut pekerjaan tombol WhatsApp, karena di sanalah akibatnya
       *  terasa: nomor yang ditebak berarti sesekali mengirim data kandidat ke
       *  orang asing. */
      telepon: lamaran?.phone ?? null,
    });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
