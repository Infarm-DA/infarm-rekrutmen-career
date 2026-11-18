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
import { pesanKeputusanTerkunci, TAB_BOLEH_PUTUSKAN, tahapRekrutmen } from '@/lib/tahap';
import { bacaTabSatuLamaran } from '@/lib/hitung-tab';
import { tabLamaranLabel } from '@/lib/labels';
import { tulisWaktuWib } from '@/lib/kalender';
import { statusPengiriman } from '@/lib/mailer';
import { emailKandidat } from '@/lib/profil-kandidat';
import { ExtraTimeButton, SessionActions } from './SessionActions';
import { DecisionPanel } from './DecisionPanel';
import PanelPenilaian from '@/app/hrd/_ui/PanelPenilaian';
import { TahapanPanel } from './TahapanPanel';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { isAttemptFinished, tambahWaktuDitolak } from '@/lib/attempt-status';
import { kelasTombol } from '../../_ui/Tombol';
import { Lencana } from '../../_ui/Lencana';

export const dynamic = 'force-dynamic';

export default async function SessionDetailPage({ params }: { params: { sessionId: string } }) {
  const user = await requireHrd();

  const session = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    include: {
      candidate: true,
      position: { select: { name: true } },
      applications: { select: { id: true, applicantName: true }, take: 1 },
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

  // BUG-006: tombol keputusan hanya di tab Psikotes / Tes teknis — aturan yang
  // sama dengan route DECIDE, supaya layar tidak menawarkan yang pasti ditolak.
  const lamaranSesi = session.applications[0];
  const posisiTab = lamaranSesi ? await bacaTabSatuLamaran(lamaranSesi.id) : null;
  const keputusanTerkunci =
    posisiTab && !TAB_BOLEH_PUTUSKAN.includes(posisiTab.tab)
      ? pesanKeputusanTerkunci(tabLamaranLabel[posisiTab.tab].text)
      : null;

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
    <div>
      <Link href="/hrd" className="text-meta text-tinta-redup hover:text-tinta">
        ← Semua kandidat
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="m-0 font-judul text-judul font-bold text-tinta">{namaTampil}</h1>
        <Lencana kelas={badge.cls}>{badge.text}</Lencana>
        {/* Tahap corong berdiri sendiri di sebelah status sesi: yang satu soal
            linknya, yang satu soal orangnya. Sesi bisa "selesai" sementara
            orangnya sudah bergabung — dua kabar yang berbeda. */}
        <Lencana kelas={tahap.cls}>{tahap.text}</Lencana>
      </div>

      {/* Dua kolom di layar lebar (20 Oktober 2026, area kerja 1600px): kiri
          tindakan atas orangnya, kanan bahan bacaannya. Di layar sempit
          urutannya tetap seperti dulu — tindakan dulu, baru data. */}
      <div className="mt-5 grid gap-5 xl:grid-cols-2 xl:items-start">
        <div className="min-w-0 space-y-4">
          <SessionActions
            sessionId={session.id}
            status={session.status}
            kedaluwarsa={session.expiresAt.getTime() <= Date.now()}
            nama={namaTampil}
            tanpaBatal={posisiTab?.tab === 'INTERVIEW'}
            admin={user.role === 'ADMIN'}
          />

          <div>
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
              terkunci={keputusanTerkunci}
              tahap={posisiTab?.tab ?? null}
            />
          </div>

          {/* 9j Tahap 9: halaman sesi hanya untuk OFFERING & BERGABUNG. Jadwal,
              tanda tidak hadir, dan keputusan interview diambil di Progress
              rekrutmen → tab Interview (jendela jadwal & Tinjau hasil). Panel
              jadwal halaman ini dibuang; ringkasan penilaian tetap terbaca. */}
          {session.hiringDecision === 'INTERVIEW' && posisiTab?.tab === 'INTERVIEW' && (
            <div className="space-y-3">
              <PanelPenilaian sesiId={session.id} ringkas />
              <p className="rounded-xl border border-zinc-200 bg-white p-4 text-isi text-zinc-700">
                Kandidat ini di tahap <strong>Interview</strong>. Jadwal, tanda tidak hadir, dan keputusannya
                (Pindahkan ke Offering · Cadangkan · Tidak lolos) diatur di{' '}
                <Link href="/hrd/lamaran?tab=INTERVIEW" className="font-semibold text-brand-700 hover:text-brand-750">
                  Progress rekrutmen → Interview
                </Link>
                .
              </p>
            </div>
          )}

          {/* Penawaran & masuk kerja — tab Offering / Bergabung. Data lama yang
              sudah punya hasil wawancara/penawaran tetap terbaca di mana pun. */}
          {session.hiringDecision === 'INTERVIEW' &&
            (posisiTab?.tab === 'OFFERING' ||
              posisiTab?.tab === 'BERGABUNG' ||
              (posisiTab?.tab !== 'INTERVIEW' &&
                Boolean(session.progress?.interviewOutcome || session.progress?.offerStatus || session.progress?.onboardingStatus))) && (
            <div className="space-y-3">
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
        </div>

        <div className="min-w-0 space-y-5">
          <section className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
            <h2 className="mb-3 text-dasar font-bold text-tinta">
              Data diri
            </h2>
            <dl className="grid gap-x-6 gap-y-3 text-isi sm:grid-cols-2">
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
              <Row label="Link berlaku sampai"value={formatDateTime(session.expiresAt)} />
              <Row label="Akses terakhir" value={session.lastAccessAt ? formatDateTime(session.lastAccessAt) : null} />
            </dl>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-dasar font-bold text-tinta">
                Tes dalam sesi ini
              </h2>
              {session.attempts.some((a) => a.result) && (
                <Link
                  href={`/hrd/sessions/${session.id}/hasil`}
                  className={kelasTombol('utama', 'sedang')}
                >
                  Lihat hasil gabungan
                </Link>
              )}
            </div>
            {session.attempts.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-100 bg-white shadow-kartu p-4"
              >
                <div>
                  <p className="font-medium">
                    {a.sequence}. {sebutanTesHrd(a.testDefinition.name, a.testDefinition.code)}
                  </p>
                  <p className="text-meta text-tinta-redup">
                    {attemptStatusLabel[a.status]} · {a._count.responses} jawaban tersimpan
                    {a.submittedAt && ` · ${formatDateTime(a.submittedAt)}`}
                  </p>
                  <p className="text-meta text-tinta-redup">
                    Hasil:{' '}
                    {a.result ? (
                      <>
                        <span
                          className={`rounded-full px-2 py-0.5 text-label font-semibold ${resultStatusLabel[a.result.status].cls}`}
                        >
                          {/* T085: sesudah keputusan HRD, "menunggu review" tidak benar lagi. */}
                          {a.result.status === 'CALCULATED' && session.hiringDecision
                            ? 'Sudah dihitung'
                            : resultStatusLabel[a.result.status].text}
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
                    // BUG-010: CFIT & Kraepelin berwaktu baku per bagian — aturan
                    // yang sama dengan grantExtraTime() di server.
                    disabled={Boolean(extraTimeBlocked ?? tambahWaktuDitolak(a.testDefinition.scoringMethod))}
                    disabledReason={(extraTimeBlocked ?? tambahWaktuDitolak(a.testDefinition.scoringMethod)) ?? undefined}
                    nama={namaTampil}
                    namaTes={sebutanTesHrd(a.testDefinition.name, a.testDefinition.code)}
                    tertutup={isAttemptFinished(a.status)}
                  />
                  {a.result && (
                    <Link
                      href={`/hrd/results/${a.result.id}`}
                      className={kelasTombol('utama', 'sedang')}
                    >
                      Lihat hasil
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </section>

          {session.reviewLogs.length > 0 && (
            <section className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
              <h2 className="mb-3 text-dasar font-bold text-tinta">
                Riwayat tindakan pada sesi ini
              </h2>
              <ul className="space-y-2 text-isi">
                {session.reviewLogs.map((log) => (
                  <li key={log.id} className="border-b border-zinc-100 pb-2 last:border-0">
                    <span className="font-medium">{log.reviewer.name}</span>{' '}
                    <span className="text-zinc-600">{log.note}</span>{' '}
                    <span className="text-meta text-tinta-redup">{formatDateTime(log.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt className="text-meta text-tinta-redup">{label}</dt>
      <dd className="font-medium text-tinta">{value || '—'}</dd>
    </div>
  );
}

function formatDate(d: Date) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(d);
}
