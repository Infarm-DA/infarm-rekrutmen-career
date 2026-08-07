import { NextResponse } from 'next/server';
import { SessionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { resolveCandidateSession } from '@/lib/candidate-session';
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

  const candidate = await prisma.candidate.create({
    data: {
      fullName: d.fullName.trim(),
      email: d.email.toLowerCase().trim(),
      phone: d.phone.trim(),
      birthDate: new Date(`${d.birthDate}T00:00:00Z`),
      gender: d.gender,
      address: d.address || null,
      lastEducation: d.lastEducation || null,
      major: d.major || null,
      positionApplied: d.positionApplied || null,
    },
  });

  await prisma.testSession.update({
    where: { id: guard.session.id },
    data: { candidateId: candidate.id, status: SessionStatus.PROFILE_COMPLETED },
  });

  return NextResponse.json({ ok: true });
}
