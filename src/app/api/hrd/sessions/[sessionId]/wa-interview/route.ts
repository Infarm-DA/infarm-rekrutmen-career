import { NextResponse } from 'next/server';
import { JenisTautan, ReviewAction } from '@prisma/client';
import { rebuildScreeningLink } from '@/lib/screening-token';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { sebutanPosisi } from '@/lib/lowongan';
import { nomorKandidat } from '@/lib/profil-kandidat';
import { namaTesDb } from '@/lib/kiriman';
import { catatSaluranUndangan } from '@/lib/undangan-interview';

export const dynamic = 'force-dynamic';

/**
 * Bahan pesan WhatsApp undangan interview untuk satu sesi (22 September 2026).
 *
 * Jadwalnya dibaca dari BARIS SESI, bukan diterima dari layar — pesan yang
 * menyebut jam berbeda dari yang tersimpan membuat kandidat datang di jam yang
 * salah, dan email ke user menyebut jam yang benar.
 */
export async function GET(_req: Request, { params }: { params: { sessionId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const sesi = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: {
      interviewAt: true,
      interviewMinutes: true,
      interviewLocation: true,
      interviewHost: true,
      candidate: { select: { fullName: true, phone: true } },
      position: { select: { name: true, jabatan: true, posisi: true } },
      applications: {
        select: { id: true, applicantName: true, phone: true, positionApplied: true },
        take: 1,
      },
    },
  });
  if (!sesi) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });
  if (!sesi.interviewAt) {
    return NextResponse.json({ message: 'Jadwal interviewnya belum diatur.' }, { status: 409 });
  }
  const lamaran = sesi.applications[0] ?? null;

  // Lembar Kandidat: tautan formulir data diri untuk {{link_formulir}} —
  // disusun ulang dari token yang tersimpan, hanya saat panel ini dibuka
  // (pola "Lihat link tes"), tidak pernah dimuat bersama daftar.
  const form = lamaran
    ? await prisma.screeningSubmission.findFirst({
        where: { applicationId: lamaran.id, jenis: JenisTautan.FORM, tokenId: { not: null } },
        orderBy: { createdAt: 'desc' },
        select: { tokenId: true, status: true, expiresAt: true },
      })
    : null;
  const formulir =
    form?.tokenId && form.status === 'MENUNGGU'
      ? { link: rebuildScreeningLink(form.tokenId), sampai: form.expiresAt.toISOString() }
      : null;

  return NextResponse.json({
    lamaranId: lamaran?.id ?? null,
    nama: sesi.candidate?.fullName ?? lamaran?.applicantName ?? null,
    telepon: nomorKandidat(sesi),
    posisi: sebutanPosisi(sesi.position, lamaran?.positionApplied).teks,
    mulai: sesi.interviewAt.toISOString(),
    menit: sesi.interviewMinutes,
    lokasi: sesi.interviewLocation,
    pewawancara: sesi.interviewHost,
    formulir,
    /** Formulir sudah diisi kandidat — {{link_formulir}} sengaja kosong. */
    formulirDiisi: Boolean(form && form.status !== 'MENUNGGU'),
    // Template tersimpan yang memuat nama asli tes tidak dibukakan WhatsApp-nya
    // (K4, 22 Oktober 2026) — pemeriksa yang sama dengan saat menyimpan.
    namaTes: await namaTesDb(),
  });
}

/**
 * Mencatat bahwa HRD MEMBUKA WhatsApp untuk undangan ini, beserta template
 * yang dipakai.
 *
 * "Dibuka", bukan "terkirim": aplikasi tidak pernah tahu apakah tombol kirim di
 * WhatsApp benar-benar ditekan, dan catatan yang berbunyi "terkirim" akan
 * dipercaya lebih dari yang bisa ditanggungnya. Judul template DISALIN, bukan
 * id-nya — templatenya boleh dihapus kemudian, jejaknya tidak.
 */
const catatSchema = z.object({
  templateJudul: z.string().max(200),
  nomor: z.string().max(40),
});

export async function POST(req: Request, { params }: { params: { sessionId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });
  const parsed = catatSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });

  const ada = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: { id: true },
  });
  if (!ada) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });

  await prisma.reviewLog.create({
    data: {
      testSessionId: ada.id,
      reviewerId: user.id,
      action: ReviewAction.COMMENT,
      note: `WhatsApp undangan interview DIBUKA ke ${parsed.data.nomor} memakai template "${parsed.data.templateJudul}" — apakah pesannya benar-benar dikirim tidak tercatat.`,
    },
  });
  // Saluran undangan (B4, 9j): "Undangan dibuka · WhatsApp" di baris tab Interview.
  await catatSaluranUndangan(ada.id, 'WHATSAPP');
  return NextResponse.json({ ok: true });
}
