import { NextResponse } from 'next/server';
import { ApplicationStatus, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { createTestSession } from '@/lib/sessions';
import { kirimPenolakan, kirimUndanganTest } from '@/lib/mailer';

export const dynamic = 'force-dynamic';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ABAIKAN'), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('BUKA_LAGI') }),
  z.object({
    action: z.literal('BUAT_LINK'),
    testCodes: z.array(z.string().min(1)).min(1),
    validForDays: z.number().int().min(1).max(90).default(7),
    /**
     * Posisi yang dilamar, diketik/disetujui HRD saat membuat link.
     *
     * Lamaran dari email tidak membawa posisi — subjek email formatnya bebas dan
     * menebaknya berisiko mengotori riwayat, padahal riwayat itulah yang nanti
     * menentukan test apa yang diberikan ke pelamar berikutnya. Jadi nilainya
     * berasal dari orang, bukan dari tebakan mesin.
     */
    positionApplied: z.string().max(120).optional(),
  }),
]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  }
  const body = parsed.data;

  const lamaran = await prisma.application.findUnique({ where: { id: params.id } });
  if (!lamaran) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });

  try {
    switch (body.action) {
      case 'ABAIKAN': {
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.IGNORED,
            note: body.note || null,
            handledById: user.id,
            handledAt: new Date(),
          },
        });

        // Surat pemberitahuan masih DORMAN — selama saklarnya mati, fungsi ini
        // tidak mengirim apa pun dan hanya mengembalikan sebabnya. Alasan
        // internal tidak ikut dikirim ke pelamar.
        const email = await kirimPenolakan({
          ke: lamaran.applicantEmail,
          nama: lamaran.applicantName,
          tahap: 'SCREENING',
        });
        return NextResponse.json({ ok: true, email });
      }

      case 'BUKA_LAGI':
        await prisma.application.update({
          where: { id: lamaran.id },
          data: { status: ApplicationStatus.NEW, handledById: user.id, handledAt: new Date() },
        });
        return NextResponse.json({ ok: true });

      case 'BUAT_LINK': {
        if (lamaran.testSessionId) {
          return NextResponse.json(
            {
              message:
                'Lamaran ini sudah pernah dibuatkan link. Kalau linknya hilang, terbitkan link ' +
                'baru dari halaman sesinya — jangan membuat sesi kedua untuk orang yang sama.',
            },
            { status: 409 },
          );
        }

        const { session, link, expiresAt } = await createTestSession({
          testCodes: body.testCodes,
          invitedEmail: lamaran.applicantEmail,
          validForDays: body.validForDays,
          createdById: user.id,
        });

        // Posisi yang kosong tidak menimpa yang sudah ada — lamaran dari CSV
        // sudah membawa posisinya sendiri, dan kotak yang tidak sengaja
        // dikosongkan tidak boleh menghapusnya.
        const posisi = body.positionApplied?.trim();

        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.LINKED,
            testSessionId: session.id,
            handledById: user.id,
            handledAt: new Date(),
            ...(posisi ? { positionApplied: posisi } : {}),
          },
        });

        // Undangan dikirim SETELAH sesi tersimpan, dan kegagalannya tidak
        // membatalkan apa pun — linknya tetap dikembalikan ke layar supaya HRD
        // bisa menyalin dan mengirimnya sendiri. Kalau urutannya dibalik atau
        // errornya diteruskan, link yang sudah dibuat akan hilang selamanya:
        // signature-nya tidak pernah disimpan.
        const namaTest = await prisma.testDefinition.findMany({
          where: { code: { in: body.testCodes }, isActive: true },
          orderBy: [{ code: 'asc' }, { version: 'desc' }],
          distinct: ['code'],
          select: { name: true },
        });
        const email = await kirimUndanganTest({
          ke: lamaran.applicantEmail,
          nama: lamaran.applicantName,
          link,
          berlakuSampai: expiresAt,
          namaTest: namaTest.map((t) => t.name),
        });

        await prisma.reviewLog.create({
          data: {
            testSessionId: session.id,
            reviewerId: user.id,
            action: ReviewAction.COMMENT,
            note: email.terkirim
              ? `Undangan test dikirim ke ${lamaran.applicantEmail}.`
              : `Undangan test TIDAK terkirim ke ${lamaran.applicantEmail} — ${email.alasan}`,
          },
        });

        // `link` hanya muncul di response ini — sama seperti pembuatan sesi biasa.
        return NextResponse.json({
          ok: true,
          sessionId: session.id,
          link,
          expiresAt,
          email,
        });
      }
    }
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
