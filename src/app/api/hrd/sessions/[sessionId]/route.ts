import { NextResponse } from 'next/server';
import { HiringDecision, JenisSurat, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import {
  SessionActionError,
  bukaKembaliSesi,
  cancelSession,
  extendSession,
  grantExtraTime,
  reactivateSession,
  reissueSessionLink,
  ringkasBukaKembali,
  setHiringDecision,
  setJadwalInterview,
} from '@/lib/sessions';
import { setHasilInterview, setOnboarding, setPenawaran } from '@/lib/pipeline';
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
  /**
   * Membuka kembali sesi kedaluwarsa TANPA link baru.
   *
   * Tanggalnya mutlak, bukan "+N hari" seperti EXTEND: HRD menjanjikan tanggal
   * kepada orangnya, dan menuntutnya menghitung sendiri dari batas lama yang
   * tidak sedang dilihatnya hanya mengundang salah hitung.
   *
   * `alasan` tidak `.optional()`, dan panjangnya diperiksa lagi di
   * `periksaAlasanBuka()` — yang di sini menjaga bentuk, yang di sana menjaga
   * isinya.
   */
  z.object({
    action: z.literal('REOPEN'),
    tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    alasan: z.string().min(1).max(2000),
  }),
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

  /**
   * Tiga tahap setelah wawancara. Semuanya MENCATAT saja — tidak satu pun
   * mengirim surat ke kandidat. Penawaran kerja disusun dan dirundingkan di
   * luar aplikasi ini.
   */
  z.object({
    action: z.literal('INTERVIEW_OUTCOME'),
    // null = mencabut catatan hasil wawancara.
    hasil: z.enum(['PASSED', 'FAILED', 'NEXT_ROUND', 'NO_SHOW']).nullable(),
    catatan: z.string().max(4000).optional(),
  }),
  z.object({
    action: z.literal('OFFER'),
    status: z.enum(['PREPARED', 'SENT', 'ACCEPTED', 'DECLINED', 'WITHDRAWN']).nullable(),
    posisi: z.string().max(200).optional(),
    /** Rupiah per bulan. Batas atas hanya penjaga salah ketik nol. */
    gaji: z.number().int().min(0).max(2_000_000_000).nullable().optional(),
    alasanTolak: z
      .enum(['SALARY', 'LOCATION', 'OTHER_OFFER', 'FAMILY', 'ROLE_MISMATCH', 'OTHER'])
      .nullable()
      .optional(),
    catatan: z.string().max(4000).optional(),
  }),
  z.object({
    action: z.literal('ONBOARDING'),
    status: z.enum(['SCHEDULED', 'JOINED', 'NO_SHOW', 'CANCELLED']).nullable(),
    rencanaMasuk: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    tanggalMasuk: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    catatan: z.string().max(4000).optional(),
  }),
]);

const decisionLabel: Record<HiringDecision, string> = {
  INTERVIEW: 'lanjut ke interview',
  REJECTED: 'tidak lolos test',
  RESERVE: 'disimpan sebagai cadangan',
};

/**
 * Kalimat untuk riwayat tindakan. Sengaja ditulis di sini, bukan diambil dari
 * `src/lib/labels.ts`: yang di sana adalah teks lencana di layar dan boleh
 * berubah kapan saja mengikuti tampilan. Yang di sini ikut tersimpan permanen
 * di review_logs, jadi harus berupa kalimat yang tetap terbaca bertahun-tahun
 * kemudian tanpa bergantung pada tampilan versi mana pun.
 */
const hasilInterviewLabel: Record<'PASSED' | 'FAILED' | 'NEXT_ROUND' | 'NO_SHOW', string> = {
  PASSED: 'lolos',
  FAILED: 'tidak lolos',
  NEXT_ROUND: 'perlu interview lanjutan',
  NO_SHOW: 'kandidat tidak hadir',
};

const penawaranLabel: Record<
  'PREPARED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN',
  string
> = {
  PREPARED: 'sedang disiapkan',
  SENT: 'sudah dikirim ke kandidat',
  ACCEPTED: 'diterima kandidat',
  DECLINED: 'ditolak kandidat',
  WITHDRAWN: 'ditarik perusahaan',
};

const alasanTolakLabel: Record<
  'SALARY' | 'LOCATION' | 'OTHER_OFFER' | 'FAMILY' | 'ROLE_MISMATCH' | 'OTHER',
  string
> = {
  SALARY: 'gaji tidak sesuai',
  LOCATION: 'lokasi kerja',
  OTHER_OFFER: 'menerima tawaran lain',
  FAMILY: 'alasan keluarga',
  ROLE_MISMATCH: 'lingkup pekerjaan tidak sesuai',
  OTHER: 'lainnya',
};

const onboardingLabel: Record<'SCHEDULED' | 'JOINED' | 'NO_SHOW' | 'CANCELLED', string> = {
  SCHEDULED: 'tanggal masuk disepakati',
  JOINED: 'sudah bergabung',
  NO_SHOW: 'tidak masuk di hari pertama',
  CANCELLED: 'batal sebelum masuk',
};

function rupiah(n: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);
}

/**
 * Keadaan sesi untuk jendela "Buka kembali".
 *
 * Dibaca saat jendelanya dibuka, bukan ikut dimuat bersama daftar lamaran —
 * alasannya di `ringkasBukaKembali()`, dan yang kedua di sana yang penting:
 * isinya bergantung pada jam, jadi angka yang dimuat di awal halaman bisa sudah
 * tidak berlaku saat tombolnya ditekan.
 */
export async function GET(_req: Request, { params }: { params: { sessionId: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  try {
    const ringkas = await ringkasBukaKembali(params.sessionId);
    return NextResponse.json({
      nama: ringkas.nama,
      expiresAt: ringkas.expiresAt,
      kedaluwarsa: ringkas.kedaluwarsa,
      ...ringkas.periksa,
    });
  } catch (error) {
    if (error instanceof SessionActionError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    return NextResponse.json({ message: 'Gagal membaca sesi.' }, { status: 400 });
  }
}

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
      case 'REOPEN': {
        const out = await bukaKembaliSesi({
          sessionId: params.sessionId,
          tanggal: body.tanggal,
          alasan: body.alasan,
        });

        // Alasannya masuk ke catatan APA ADANYA, bukan diringkas. Yang membaca
        // riwayat ini beberapa bulan lagi menanyakan "kenapa dia boleh", dan
        // ringkasan buatan program tidak menjawab itu.
        const apa = out.tadinyaMati ? 'Membuka kembali sesi yang kedaluwarsa' : 'Memajukan masa berlaku sesi';
        note =
          `${apa} sampai ${fmt(out.session.expiresAt)}. ` +
          `Yang bisa dikerjakan lagi: ${out.akanTerbuka.join(', ')}.` +
          (out.tetapTertutup.length > 0
            ? ` Tetap tertutup: ${out.tetapTertutup.join(', ')}.`
            : '') +
          ` Alasan: ${body.alasan.trim()}`;

        payload = {
          expiresAt: out.session.expiresAt,
          status: out.session.status,
          akanTerbuka: out.akanTerbuka,
          tetapTertutup: out.tetapTertutup,
        };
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

      case 'INTERVIEW_OUTCOME': {
        await setHasilInterview({
          sessionId: params.sessionId,
          hasil: body.hasil,
          catatan: body.catatan,
          olehId: user.id,
        });
        note = body.hasil
          ? `Hasil wawancara: ${hasilInterviewLabel[body.hasil]}.` +
            (body.catatan?.trim() ? ` Catatan: ${body.catatan.trim()}` : '')
          : 'Mencabut catatan hasil wawancara.';
        payload = { interviewOutcome: body.hasil };
        break;
      }

      case 'OFFER': {
        await setPenawaran({
          sessionId: params.sessionId,
          status: body.status,
          posisi: body.posisi,
          gaji: body.gaji ?? null,
          alasanTolak: body.alasanTolak ?? null,
          catatan: body.catatan,
          olehId: user.id,
        });
        note = body.status
          ? `Penawaran kerja: ${penawaranLabel[body.status]}.` +
            (body.posisi?.trim() ? ` Posisi: ${body.posisi.trim()}.` : '') +
            (body.gaji ? ` Gaji: ${rupiah(body.gaji)}.` : '') +
            (body.alasanTolak ? ` Alasan menolak: ${alasanTolakLabel[body.alasanTolak]}.` : '')
          : 'Menghapus catatan penawaran kerja.';
        payload = { offerStatus: body.status };
        break;
      }

      case 'ONBOARDING': {
        await setOnboarding({
          sessionId: params.sessionId,
          status: body.status,
          rencanaMasuk: body.rencanaMasuk ?? null,
          tanggalMasuk: body.tanggalMasuk ?? null,
          catatan: body.catatan,
          olehId: user.id,
        });
        note = body.status
          ? `Masuk kerja: ${onboardingLabel[body.status]}.` +
            (body.tanggalMasuk ? ` Tanggal masuk ${body.tanggalMasuk}.` : '') +
            (body.rencanaMasuk && !body.tanggalMasuk
              ? ` Rencana masuk ${body.rencanaMasuk}.`
              : '')
          : 'Menghapus catatan masuk kerja.';
        payload = { onboardingStatus: body.status };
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
