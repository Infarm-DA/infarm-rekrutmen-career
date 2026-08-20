import { NextResponse } from 'next/server';
import { ApplicationStatus, JenisSurat, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { createTestSession, tandaiUndanganTerkirim } from '@/lib/sessions';
import { kirimPenolakan, kirimUndanganTest } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import { pastikanPosisi } from '@/lib/posisi';

export const dynamic = 'force-dynamic';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ABAIKAN'), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('BUKA_LAGI') }),
  /**
   * Ditahan dulu: CV sudah dibaca, keputusannya belum diambil.
   *
   * Tidak mengirim surat apa pun. Pelamar yang sedang dipertimbangkan belum
   * punya kabar yang layak disampaikan, dan mengirim "mohon menunggu" hanya
   * memancing pertanyaan susulan yang tidak bisa dijawab HRD.
   */
  z.object({ action: z.literal('TUNDA'), note: z.string().max(2000).optional() }),
  /**
   * Lolos screening CV — belum dikirimi apa pun.
   *
   * Sengaja BUKAN sekalian membuat link tes, yang dulu satu-satunya arti
   * "lolos". Pada alur sekarang masih ada dua langkah di antaranya: tautan
   * screening dikirim HRD lewat WhatsApp, lalu jawabannya ditinjau. Kalau
   * tombol ini langsung membuat link tes, kedua langkah itu terlewat dan
   * kandidat yang belum menyetujui apa pun sudah memegang tesnya.
   *
   * Tidak mengirim surat apa pun.
   */
  z.object({ action: z.literal('LOLOS_CV'), note: z.string().max(2000).optional() }),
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
        // Surat yang sengaja dimatikan tidak dicatat sebagai kegagalan — tidak
        // ada yang perlu dibereskan, dan mencampurnya membuat daftar "belum
        // terkirim" penuh oleh baris yang tidak menuntut tindakan apa pun.
        if (email.terkirim || email.sebab !== 'DIMATIKAN') {
          await catatKirim({
            jenis: JenisSurat.PENOLAKAN_SCREENING,
            sasaranId: lamaran.id,
            tujuan: lamaran.applicantEmail,
            hasil: email,
            applicationId: lamaran.id,
          });
        }
        return NextResponse.json({ ok: true, email });
      }

      case 'LOLOS_CV':
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.LOLOS_CV,
            note: body.note || null,
            handledById: user.id,
            handledAt: new Date(),
          },
        });
        return NextResponse.json({ ok: true });

      case 'TUNDA':
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.ON_HOLD,
            note: body.note || null,
            handledById: user.id,
            handledAt: new Date(),
          },
        });
        return NextResponse.json({ ok: true });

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

        /**
         * Ketikan posisi dicocokkan ke daftar lowongan di sini — di titik yang
         * SAMA dengan tempat orangnya menekan tombol.
         *
         * Kalau pemetaannya ditunda ke pekerjaan berkala, akan selalu ada
         * jeda ketika lamaran sudah masuk tapi belum terhitung di lowongan mana
         * pun, dan angka corong yang dibaca pada jeda itu salah tanpa tanda apa
         * pun. Lowongan yang belum ada dibuatkan sekarang juga.
         */
        const positionId = await pastikanPosisi(posisi ?? lamaran.positionApplied);

        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.LINKED,
            testSessionId: session.id,
            handledById: user.id,
            handledAt: new Date(),
            ...(posisi ? { positionApplied: posisi } : {}),
            ...(positionId ? { positionId } : {}),
          },
        });

        // Lowongan juga melekat pada SESI, bukan hanya lamaran. Sesi yang dibuat
        // manual tidak punya lamaran sama sekali; tanpa kolom ini, corong per
        // lowongan bocor persis pada kandidat yang dimasukkan HRD sendiri.
        if (positionId) {
          await prisma.testSession.update({
            where: { id: session.id },
            data: { positionId },
          });
        }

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

        /**
         * Masa berlaku baru mulai berjalan sekarang, bukan sejak sesi dibuat.
         *
         * Kalau suratnya gagal, jamnya sengaja TIDAK dijalankan: batas sementara
         * dari waktu pembuatan tetap berlaku sebagai pengaman, dan hitungannya
         * baru diperbarui ketika undangan itu benar-benar terkirim.
         */
        const berlakuSampai = email.terkirim
          ? ((await tandaiUndanganTerkirim(session.id)) ?? expiresAt)
          : expiresAt;

        await catatKirim({
          jenis: JenisSurat.UNDANGAN_TEST,
          sasaranId: session.id,
          tujuan: lamaran.applicantEmail,
          hasil: email,
          testSessionId: session.id,
          applicationId: lamaran.id,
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
          expiresAt: berlakuSampai,
          terkirim: email.terkirim,
          email,
        });
      }
    }
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
