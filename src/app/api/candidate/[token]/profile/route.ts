import { z } from 'zod';
import { pesanIsian } from '@/lib/galat-klien';
import { NextResponse } from 'next/server';
import { SessionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { resolveCandidateSession } from '@/lib/candidate-session';
import { sebutanLowongan } from '@/lib/lowongan';
import { bacaPendidikan, periksaPendidikan } from '@/lib/profil-kandidat';
import { candidateProfileSchema } from '@/lib/validation';

/** Penanda pembatal transaksi: sesi ini sudah punya data diri dari kiriman lain. */
class SudahDikirim extends Error {}

export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) {
    return NextResponse.json({ message: 'Link ini sudah tidak berlaku. Muat ulang halaman untuk melihat keterangannya.', code: guard.error }, { status: 403 });
  }
  if (guard.session.candidateId) {
    return NextResponse.json({ message: 'Data diri Anda sudah tersimpan. Muat ulang halaman untuk lanjut.' }, { status: 409 });
  }

  const parsed = candidateProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: pesanIsian(parsed.error, 'Periksa lagi isian Anda.', z.defaultErrorMap) },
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

  /**
   * Dalam SATU transaksi, dan pemasangannya bersyarat `candidateId: null`
   * (21 Oktober 2026). Pemeriksaan "sudah pernah dikirim" di atas tidak cukup:
   * dua kiriman hampir bersamaan (tombol ditekan dua kali, dua tab) sama-sama
   * lolos, dan yang kedua membuat baris kandidat kedua lalu menimpa yang
   * pertama. Yang kalah dibatalkan seluruhnya, termasuk baris kandidatnya.
   */
  const terpasang = await prisma.$transaction(async (tx) => {
    const candidate = await tx.candidate.create({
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
    const tulis = await tx.testSession.updateMany({
      where: { id: guard.session.id, candidateId: null },
      data: { candidateId: candidate.id, status: SessionStatus.PROFILE_COMPLETED },
    });
    if (tulis.count === 0) throw new SudahDikirim();
    return true;
  }).catch((e: unknown) => {
    if (e instanceof SudahDikirim) return false;
    throw e;
  });

  if (!terpasang) {
    return NextResponse.json({ message: 'Data diri Anda sudah tersimpan. Muat ulang halaman untuk lanjut.' }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
