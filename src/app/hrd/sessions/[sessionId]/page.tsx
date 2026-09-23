import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SessionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import {
  attemptStatusLabel,
  formatDateTime,
  resultStatusLabel,
  sessionStatusLabel,
  tahapLabel,
} from '@/lib/labels';
import { tulisTanggal } from '@/lib/pipeline';
import { tahapRekrutmen } from '@/lib/tahap';
import { tulisWaktuWib, untukKotakIsian } from '@/lib/kalender';
import { statusPengiriman } from '@/lib/mailer';
import { emailKandidat } from '@/lib/profil-kandidat';
import { ExtraTimeButton, SessionActions } from './SessionActions';
import { DecisionPanel } from './DecisionPanel';
import { InterviewPanel } from './InterviewPanel';
import { TahapanPanel } from './TahapanPanel';
import { sebutanTesHrd } from '@/lib/nama-tes';

export const dynamic = 'force-dynamic';

export default async function SessionDetailPage({ params }: { params: { sessionId: string } }) {
  await requireHrd();

  const session = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    include: {
      candidate: true,
      position: { select: { name: true } },
      applications: { select: { applicantName: true }, take: 1 },
      progress: { include: { updatedBy: { select: { name: true } } } },
      createdBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
      reviewLogs: {
        orderBy: { createdAt: 'desc' },
        include: { reviewer: { select: { name: true } } },
      },
      attempts: {
        orderBy: { sequence: 'asc' },
        include: {
          testDefinition: true,
          result: { select: { id: true, status: true, summary: true, calculatedAt: true } },
          _count: { select: { responses: true } },
        },
      },
    },
  });
  if (!session) notFound();

  const c = session.candidate;
  // Kandidat yang dipindah langsung dari Lolos CV ke interview (22 September
  // 2026) tidak pernah mengisi formulir data diri — namanya dibaca dari
  // lamarannya, bukan ditulis "belum isi data".
  const namaTampil =
    c?.fullName ?? session.applications[0]?.applicantName ?? 'Kandidat belum isi data';

  /**
   * KE MANA surat berikutnya benar-benar dikirim.
   *
   * Lewat `emailKandidat()`, fungsi yang sama dengan yang dipakai server saat
   * mengirim — bukan `invitedEmail ?? candidate.email` seperti sebelumnya.
   * Urutan itu TERBALIK sejak 4 September 2026: yang dikatakan kandidat menang
   * atas yang diketik HRD. Akibatnya panel di halaman ini bisa menampilkan satu
   * alamat sementara suratnya berangkat ke alamat lain — persis kekeliruan yang
   * hendak dicegah penegasan sebelum kirim.
   */
  const tujuanSurat = emailKandidat({
    candidate: c ? { email: c.email } : null,
    invitedEmail: session.invitedEmail,
  });
  const badge = sessionStatusLabel[session.status];
  const tahap = tahapLabel[tahapRekrutmen(session)];

  /**
   * Menambah waktu tidak ada gunanya kalau kandidat memang tidak bisa masuk —
   * alasannya ditulis di tempat tombolnya, bukan baru muncul setelah diklik.
   */
  const extraTimeBlocked =
    session.status === SessionStatus.CANCELLED
      ? 'Sesi dibatalkan'
      : session.expiresAt.getTime() <= Date.now()
        ? 'Link kedaluwarsa'
        : null;

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-6">
      <Link href="/hrd" className="text-sm text-slate-500 underline">
        ← Semua kandidat
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{namaTampil}</h1>
        <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge.cls}`}>{badge.text}</span>
        {/* Tahap corong berdiri sendiri di sebelah status sesi: yang satu soal
            linknya, yang satu soal orangnya. Sesi bisa "selesai" sementara
            orangnya sudah bergabung — dua kabar yang berbeda. */}
        <span className={`rounded px-2 py-0.5 text-xs font-medium ${tahap.cls}`}>{tahap.text}</span>
      </div>

      <SessionActions
        sessionId={session.id}
        status={session.status}
        expiresAt={session.expiresAt.toISOString()}
      />

      <div className="mt-4">
        <DecisionPanel
          sessionId={session.id}
          decision={session.hiringDecision}
          note={session.decisionNote}
          decidedBy={session.decidedBy?.name ?? null}
          decidedAt={session.decidedAt?.toISOString() ?? null}
          adaHasil={session.attempts.some((a) => a.result)}
          nama={namaTampil}
          tujuan={tujuanSurat}
          penolakanMenyala={statusPengiriman().penolakanMenyala}
        />
      </div>

      {/* Hanya untuk yang diputuskan lanjut. Kandidat cadangan memang tidak
          dijadwalkan dan tidak menerima surat apa pun — panelnya tidak muncul,
          jadi tidak ada tombol yang bisa tertekan tanpa sengaja. */}
      {session.hiringDecision === 'INTERVIEW' && (
        <div className="mt-4">
          <InterviewPanel
            sessionId={session.id}
            tujuan={tujuanSurat}
            smtpSiap={statusPengiriman().smtpSiap}
            nama={namaTampil}
            jadwal={
              session.interviewAt
                ? {
                    mulai: untukKotakIsian(session.interviewAt),
                    mulaiTeks: tulisWaktuWib(session.interviewAt),
                    menit: session.interviewMinutes,
                    lokasi: session.interviewLocation,
                    pewawancara: session.interviewHost,
                    catatan: session.interviewNote,
                    tamu: session.interviewGuests,
                    terkirimPada: session.interviewSentAt
                      ? formatDateTime(session.interviewSentAt)
                      : null,
                  }
                : null
            }
          />
        </div>
      )}

      {/* Sama seperti panel jadwal: hanya untuk yang diputuskan lanjut. Corong
          rekrutmen memang tidak berlanjut untuk kandidat cadangan. */}
      {session.hiringDecision === 'INTERVIEW' && (
        <div className="mt-4">
          <TahapanPanel
            sessionId={session.id}
            hasil={session.progress?.interviewOutcome ?? null}
            hasilCatatan={session.progress?.interviewOutcomeNote ?? null}
            hasilPada={
              session.progress?.interviewOutcomeAt
                ? formatDateTime(session.progress.interviewOutcomeAt)
                : null
            }
            offerStatus={session.progress?.offerStatus ?? null}
            offerPosition={session.progress?.offerPosition ?? null}
            offerSalary={session.progress?.offerSalary ?? null}
            offerSentAt={
              session.progress?.offerSentAt ? formatDateTime(session.progress.offerSentAt) : null
            }
            offerRespondedAt={
              session.progress?.offerRespondedAt
                ? formatDateTime(session.progress.offerRespondedAt)
                : null
            }
            offerDeclineReason={session.progress?.offerDeclineReason ?? null}
            offerNote={session.progress?.offerNote ?? null}
            onboardingStatus={session.progress?.onboardingStatus ?? null}
            onboardingPlannedOn={tulisTanggal(session.progress?.onboardingPlannedOn)}
            onboardingJoinedOn={tulisTanggal(session.progress?.onboardingJoinedOn)}
            onboardingNote={session.progress?.onboardingNote ?? null}
            diperbaruiOleh={session.progress?.updatedBy?.name ?? null}
          />
        </div>
      )}

      <section className="mt-4 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Data diri
        </h2>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Row label="Email" value={c?.email ?? session.invitedEmail} />
          <Row label="No. HP" value={c?.phone} />
          <Row label="Tanggal lahir" value={c?.birthDate ? formatDate(c.birthDate) : null} />
          <Row label="Jenis kelamin" value={c?.gender === 'MALE' ? 'Laki-laki' : c?.gender === 'FEMALE' ? 'Perempuan' : null} />
          <Row label="Pendidikan" value={[c?.lastEducation, c?.major].filter(Boolean).join(' — ') || null} />
          {/* Dua baris, bukan satu. Yang atas dipakai menghitung laporan per
              lowongan; yang bawah adalah apa yang kandidat ketik sendiri di
              formulir. Kalau keduanya berbeda, perbedaannya justru yang perlu
              terlihat — bisa jadi pemetaannya keliru. */}
          <Row label="Lowongan" value={session.position?.name} />
          <Row label="Ditulis kandidat" value={c?.positionApplied} />
          <Row label="Alamat" value={c?.address} />
          <Row label="Link dibuat oleh" value={session.createdBy?.name} />
          <Row label="Kedaluwarsa link" value={formatDateTime(session.expiresAt)} />
          <Row label="Akses terakhir" value={session.lastAccessAt ? formatDateTime(session.lastAccessAt) : null} />
        </dl>
      </section>

      <section className="mt-6 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Test dalam sesi ini
          </h2>
          {session.attempts.some((a) => a.result) && (
            <Link
              href={`/hrd/sessions/${session.id}/hasil`}
              className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
            >
              Lihat hasil gabungan
            </Link>
          )}
        </div>
        {session.attempts.map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4"
          >
            <div>
              <p className="font-medium">
                {a.sequence}. {sebutanTesHrd(a.testDefinition.name, a.testDefinition.code)}
              </p>
              <p className="text-xs text-slate-500">
                {attemptStatusLabel[a.status]} · {a._count.responses} jawaban tersimpan
                {a.submittedAt && ` · ${formatDateTime(a.submittedAt)}`}
              </p>
              <p className="text-xs text-slate-500">
                Hasil:{' '}
                {a.result ? (
                  <>
                    <span
                      className={`rounded px-1.5 py-0.5 ${resultStatusLabel[a.result.status].cls}`}
                    >
                      {resultStatusLabel[a.result.status].text}
                    </span>
                    {a.result.calculatedAt && ` · ${formatDateTime(a.result.calculatedAt)}`}
                  </>
                ) : (
                  'belum ada'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ExtraTimeButton
                sessionId={session.id}
                attemptId={a.id}
                disabled={Boolean(extraTimeBlocked)}
                disabledReason={extraTimeBlocked ?? undefined}
              />
              {a.result && (
                <Link
                  href={`/hrd/results/${a.result.id}`}
                  className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
                >
                  Lihat hasil
                </Link>
              )}
            </div>
          </div>
        ))}
      </section>

      {session.reviewLogs.length > 0 && (
        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Riwayat tindakan pada sesi ini
          </h2>
          <ul className="space-y-2 text-sm">
            {session.reviewLogs.map((log) => (
              <li key={log.id} className="border-b border-slate-100 pb-2 last:border-0">
                <span className="font-medium">{log.reviewer.name}</span>{' '}
                <span className="text-slate-600">{log.note}</span>{' '}
                <span className="text-xs text-slate-400">{formatDateTime(log.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-800">{value || '—'}</dd>
    </div>
  );
}

function formatDate(d: Date) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(d);
}
