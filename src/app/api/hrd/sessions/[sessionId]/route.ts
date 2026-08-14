import { NextResponse } from 'next/server';
import { HiringDecision, JenisSurat, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import {
  SessionActionError,
  cancelSession,
  extendSession,
  grantExtraTime,
  reactivateSession,
  reissueSessionLink,
  setHiringDecision,
  setJadwalInterview,
} from '@/lib/sessions';
import { kirimJadwalInterview, kirimPenolakan } from '@/lib/mailer';
import { bacaWaktuWib } from '@/lib/kalender';
import { env, readSmtpEnv } from '@/lib/env';
import { catatKirim } from '@/lib/pengiriman';

/**
 * Kendali HRD atas sesi yang sudah terlanjur dibuat: batalkan, aktifkan lagi,
 * perpanjang, terbitkan link baru, dan tambah waktu satu test.
 *
 * Semuanya tercatat di review_logs lewat testSessionId — kolom itu memang
 * disediakan schema untuk aksi tingkat sesi. Enum ReviewAction tidak ditambah
 * supaya tidak perlu migrasi; jenis aksinya dibedakan lewat teks `note`, yang
 * juga jadi kalimat yang dibaca HRD di riwayat.
 */
const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('CANCEL'), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('REACTIVATE'), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('EXTEND'), days: z.number().int().min(1).max(90) }),
  z.object({ action: z.literal('RELINK') }),
  z.object({
    action: z.literal('EXTRA_TIME'),
    attemptId: z.string().min(1),
    minutes: z.number().int().min(1).max(180),
  }),
  z.object({
    action: z.literal('DECIDE'),
    // null = mencabut keputusan yang sudah tercatat.
    decision: z.enum(['INTERVIEW', 'REJECTED', 'RESERVE']).nullable(),
    note: z.string().max(2000).optional(),
  }),
  z.object({
    action: z.literal('SCHEDULE_INTERVIEW'),
    /** "2026-08-20T14:00" — dibaca sebagai waktu WIB, lihat bacaWaktuWib(). */
    mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Format waktu tidak dikenali.'),
    menit: z.number().int().min(15).max(480).default(60),
    lokasi: z.string().max(500).optional(),
    pewawancara: z.string().max(200).optional(),
    catatan: z.string().max(2000).optional(),
    tamu: z.array(z.string().email('Alamat pewawancara tidak sah.')).max(10).default([]),
    /**
     * Kirim undangannya sekarang. Dimatikan berarti jadwalnya hanya disimpan —
     * berguna saat waktunya masih mungkin bergeser dan HRD belum mau kandidat
     * menerima undangan yang sebentar lagi ditarik lagi.
     */
    kirim: z.boolean().default(true),
  }),
]);

const decisionLabel: Record<HiringDecision, string> = {
  INTERVIEW: 'lanjut ke interview',
  REJECTED: 'tidak lolos test',
  RESERVE: 'disimpan sebagai cadangan',
};

export async function POST(req: Request, { params }: { params: { sessionId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Payload tidak valid.' }, { status: 400 });
  }
  const body = parsed.data;

  const exists = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: { id: true },
  });
  if (!exists) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });

  try {
    let note: string;
    let payload: Record<string, unknown> = {};

    switch (body.action) {
      case 'CANCEL': {
        await cancelSession(params.sessionId);
        note = 'Membatalkan sesi.' + (body.note ? ` ${body.note}` : '');
        break;
      }
      case 'REACTIVATE': {
        const session = await reactivateSession(params.sessionId);
        note = 'Mengaktifkan kembali sesi yang dibatalkan.' + (body.note ? ` ${body.note}` : '');
        payload = { status: session.status };
        break;
      }
      case 'EXTEND': {
        const session = await extendSession(params.sessionId, body.days);
        note = `Memperpanjang masa berlaku link ${body.days} hari, sampai ${fmt(session.expiresAt)}.`;
        payload = { expiresAt: session.expiresAt, status: session.status };
        break;
      }
      case 'RELINK': {
        const out = await reissueSessionLink(params.sessionId);
        note = 'Menerbitkan link baru. Link lama tidak berlaku lagi.';
        // `link` hanya muncul di response ini — sama seperti saat sesi dibuat.
        payload = { link: out.link, expiresAt: out.expiresAt, expired: out.expired };
        break;
      }
      case 'EXTRA_TIME': {
        // Attempt harus benar-benar milik sesi ini — id di URL yang menentukan
        // hak akses, bukan id di body.
        const attempt = await prisma.testAttempt.findFirst({
          where: { id: body.attemptId, testSessionId: params.sessionId },
          include: { testDefinition: { select: { name: true } } },
        });
        if (!attempt) {
          return NextResponse.json(
            { message: 'Test tidak ditemukan pada sesi ini.' },
            { status: 404 },
          );
        }

        const out = await grantExtraTime(body.attemptId, body.minutes);
        const how =
          out.mode === 'DURATION'
            ? 'ditambahkan ke durasi (test belum dimulai)'
            : out.mode === 'REOPENED'
              ? 'test dibuka kembali dan dihitung dari sekarang'
              : 'ditambahkan ke sisa waktu yang sedang berjalan';
        note = `Menambah waktu ${body.minutes} menit untuk ${attempt.testDefinition.name} — ${how}.`;
        payload = { mode: out.mode, deadlineAt: out.attempt.deadlineAt };
        break;
      }
      case 'DECIDE': {
        const session = await setHiringDecision({
          sessionId: params.sessionId,
          decision: body.decision as HiringDecision | null,
          note: body.note,
          olehId: user.id,
        });
        note = body.decision
          ? `Memutuskan: ${decisionLabel[body.decision]}.` + (body.note ? ` Alasan: ${body.note}` : '')
          : 'Mencabut keputusan hasil test.';
        payload = { hiringDecision: session.hiringDecision };

        /**
         * Kabar untuk pelamar yang tidak dilanjutkan setelah tes.
         *
         * Dikirim SETELAH keputusan tersimpan, dan kegagalannya tidak
         * membatalkan apa pun — pola yang sama dengan undangan tes. Keputusan
         * HRD adalah catatan resmi; surat hanyalah pemberitahuannya. Kalau
         * urutannya dibalik, gangguan pada server email bisa menggagalkan
         * pencatatan keputusan yang sudah diambil manusia.
         *
         * Hanya REJECTED. Kandidat yang lolos ke interview dihubungi HRD
         * sendiri — jadwal dan tempatnya tidak diketahui aplikasi, dan surat
         * otomatis yang berkata "kami akan menghubungi" tanpa kepastian justru
         * lebih buruk daripada tidak berkirim sama sekali.
         *
         * Alasan internal TIDAK ikut dikirim; lihat catatan di kirimPenolakan().
         */
        if (body.decision === 'REJECTED') {
          const tujuan = await prisma.testSession.findUnique({
            where: { id: params.sessionId },
            select: {
              invitedEmail: true,
              candidate: { select: { fullName: true, email: true } },
            },
          });

          // Alamat lamaran didahulukan atas alamat ketikan kandidat: ke sanalah
          // undangan dulu dikirim, jadi alamat itu sudah terbukti dipakai.
          const ke = tujuan?.invitedEmail ?? tujuan?.candidate?.email ?? null;

          if (ke) {
            const email = await kirimPenolakan({
              ke,
              nama: tujuan?.candidate?.fullName ?? null,
              tahap: 'TEST',
            });
            // Surat yang sengaja dimatikan bukan kegagalan yang perlu dibereskan.
            if (email.terkirim || email.sebab !== 'DIMATIKAN') {
              await catatKirim({
                jenis: JenisSurat.PENOLAKAN_TEST,
                sasaranId: params.sessionId,
                tujuan: ke,
                hasil: email,
                testSessionId: params.sessionId,
              });
            }

            payload = { ...payload, email };
            note +=
              ' ' +
              (email.terkirim
                ? `Pemberitahuan dikirim ke ${ke}.`
                : `Pemberitahuan TIDAK dikirim ke ${ke} — ${email.alasan}`);
          } else {
            note += ' Pemberitahuan tidak dikirim: kandidat tidak punya alamat email.';
          }
        }
        break;
      }
      case 'SCHEDULE_INTERVIEW': {
        const mulai = bacaWaktuWib(body.mulai);
        if (!mulai) {
          return NextResponse.json({ message: 'Waktu interview tidak sah.' }, { status: 400 });
        }

        const sebelum = await prisma.testSession.findUnique({
          where: { id: params.sessionId },
          select: { interviewSentAt: true },
        });
        const perubahan = sebelum?.interviewSentAt !== null;

        const session = await setJadwalInterview({
          sessionId: params.sessionId,
          jadwal: {
            mulai,
            menit: body.menit,
            lokasi: body.lokasi?.trim() || null,
            pewawancara: body.pewawancara?.trim() || null,
            catatan: body.catatan?.trim() || null,
            tamu: body.tamu.map((t) => t.toLowerCase().trim()),
          },
          olehId: user.id,
        });

        note = `${perubahan ? 'Mengubah' : 'Mengatur'} jadwal interview: ${fmt(mulai)}, ${body.menit} menit` +
          (body.lokasi ? ` di ${body.lokasi.trim()}` : '') + '.';
        payload = {
          interviewAt: session.interviewAt,
          interviewMinutes: session.interviewMinutes,
        };

        if (!body.kirim) {
          note += ' Undangan belum dikirim — jadwal baru disimpan.';
          break;
        }

        const tujuan = await prisma.testSession.findUniqueOrThrow({
          where: { id: params.sessionId },
          select: {
            invitedEmail: true,
            candidate: {
              select: { fullName: true, email: true, phone: true, positionApplied: true },
            },
            applications: { select: { positionApplied: true }, take: 1 },
          },
        });
        const ke = tujuan.invitedEmail ?? tujuan.candidate?.email ?? null;

        if (!ke) {
          note += ' Undangan tidak dikirim: kandidat tidak punya alamat email.';
          break;
        }

        /**
         * Penerima surat internal: pewawancara yang diketik HRD, ditambah alamat
         * pengirim aplikasi sendiri.
         *
         * Alamat sendiri disertakan bukan sekadar sebagai arsip — ia ikut
         * tercatat sebagai peserta pada undangan kalendernya, sehingga jadwal
         * yang sama muncul di kalender kotak surat HRD. Tanpa itu, satu-satunya
         * yang memegang jadwalnya di kalender adalah kandidat.
         */
        const smtp = readSmtpEnv();
        const tembusan = Array.from(
          new Set(
            [...body.tamu.map((t) => t.toLowerCase().trim()), smtp?.SMTP_FROM_EMAIL ?? null]
              .filter((v): v is string => Boolean(v))
              // Kandidat sudah menerima suratnya sendiri; jangan sampai dobel.
              .filter((v) => v !== ke.toLowerCase()),
          ),
        );

        const hasil = await kirimJadwalInterview({
          ke,
          nama: tujuan.candidate?.fullName ?? null,
          telepon: tujuan.candidate?.phone ?? null,
          tembusan,
          mulai,
          menit: body.menit,
          lokasi: body.lokasi?.trim() || null,
          pewawancara: body.pewawancara?.trim() || null,
          catatan: body.catatan?.trim() || null,
          posisi:
            tujuan.candidate?.positionApplied ?? tujuan.applications[0]?.positionApplied ?? null,
          tautanSesi: `${env.APP_BASE_URL}/hrd/sessions/${params.sessionId}`,
          uid: session.interviewUid!,
          revisi: session.interviewRevision,
          perubahan,
        });

        // Ditandai terkirim kalau KANDIDAT menerimanya. Surat internal yang gagal
        // merepotkan, tapi tidak membuat kandidat kehilangan jadwalnya.
        if (hasil.kandidat.terkirim) {
          await prisma.testSession.update({
            where: { id: params.sessionId },
            data: { interviewSentAt: new Date() },
          });
        }

        await catatKirim({
          jenis: JenisSurat.JADWAL_INTERVIEW,
          sasaranId: params.sessionId,
          tujuan: ke,
          hasil: hasil.kandidat,
          testSessionId: params.sessionId,
        });
        if (hasil.internal) {
          await catatKirim({
            jenis: JenisSurat.JADWAL_INTERVIEW_INTERNAL,
            sasaranId: params.sessionId,
            tujuan: tembusan.join(', '),
            hasil: hasil.internal,
            testSessionId: params.sessionId,
          });
        }

        payload = { ...payload, email: hasil.kandidat, emailInternal: hasil.internal };
        note +=
          ' ' +
          (hasil.kandidat.terkirim
            ? `Undangan dikirim ke ${ke}.`
            : `Undangan TIDAK terkirim ke ${ke} — ${hasil.kandidat.alasan}`);
        if (hasil.internal) {
          note +=
            ' ' +
            (hasil.internal.terkirim
              ? `Pemberitahuan internal dikirim ke ${tembusan.join(', ')}.`
              : `Pemberitahuan internal TIDAK terkirim ke ${tembusan.join(', ')} — ${hasil.internal.alasan}`);
        }
        break;
      }
    }

    await prisma.reviewLog.create({
      data: {
        testSessionId: params.sessionId,
        testResultId: null,
        reviewerId: user.id,
        action: ReviewAction.COMMENT,
        note,
      },
    });

    return NextResponse.json({ ok: true, ...payload });
  } catch (error) {
    if (error instanceof SessionActionError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const message = error instanceof Error ? error.message : 'Aksi gagal.';
    return NextResponse.json({ message }, { status: 400 });
  }
}

/** Server Vercel berjalan di UTC — zona waktunya wajib disebut, sama seperti formatDateTime(). */
function fmt(d: Date) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}
