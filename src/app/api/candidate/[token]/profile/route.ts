import { NextResponse } from 'next/server';
import { SessionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { resolveCandidateSession } from '@/lib/candidate-session';
import { sebutanLowongan } from '@/lib/lowongan';
import { bacaPendidikan, periksaPendidikan } from '@/lib/profil-kandidat';
import { candidateProfileSchema } from '@/lib/validation';

export async function POST(req: Request, { params }: { params: { token: string } }) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  }
  if (guard.session.candidateId) {
    return NextResponse.json({ message: 'Data diri sudah pernah dikirim.' }, { status: 409 });
  }

  const parsed = candidateProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? 'Data tidak valid.' },
      { status: 400 },
    );
  }
  const d = parsed.data;

  /**
   * Aturan pendidikan diperiksa dengan fungsi yang SAMA dengan yang dipakai
   * layar. Kalau server memakai aturannya sendiri, keduanya pasti menyimpang,
   * dan penyimpangannya muncul sebagai "sudah saya isi kok ditolak" dari orang
   * yang tidak bisa memperbaiki apa pun.
   */
  const masalah = periksaPendidikan(d.lastEducation ?? '', d.lastEducationLainnya ?? '');
  if (masalah) return NextResponse.json({ message: masalah }, { status: 400 });

  /**
   * POSISI DIBACA DARI PEMETAAN HRD, BUKAN DARI YANG DIKIRIM BROWSER.
   *
   * Layar memang mengunci kotaknya begitu lowongannya sudah dipetakan, tapi
   * layar bukan yang menjaga: apa pun yang dikirim browser bisa diganti sebelum
   * dikirim. Kalau ketikan yang menang, kandidat bisa mengerjakan tes satu
   * lowongan sambil tercatat melamar lowongan lain — tanpa memunculkan error,
   * dan tidak ada layar yang bisa menerangkan selisihnya.
   *
   * Ketikan kandidat baru dipakai kalau sesinya memang belum punya lowongan.
   */
  const sesi = await prisma.testSession.findUnique({
    where: { id: guard.session.id },
    select: { position: { select: { name: true, jabatan: true, posisi: true } } },
  });
  const posisi = sesi?.position
    ? sebutanLowongan(sesi.position)
    : (d.positionApplied || null);

  const candidate = await prisma.candidate.create({
    data: {
      fullName: d.fullName.trim(),
      email: d.email.toLowerCase().trim(),
      phone: d.phone.trim(),
      birthDate: new Date(`${d.birthDate}T00:00:00Z`),
      gender: d.gender,
      address: d.address || null,
      lastEducation: bacaPendidikan(d.lastEducation ?? '', d.lastEducationLainnya ?? ''),
      major: d.major || null,
      positionApplied: posisi,
    },
  });

  await prisma.testSession.update({
    where: { id: guard.session.id },
    data: { candidateId: candidate.id, status: SessionStatus.PROFILE_COMPLETED },
  });

  return NextResponse.json({ ok: true });
}
