import Link from 'next/link';
import { AttemptStatus, ResultStatus, SessionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { formatDateTime, hiringDecisionLabel, sessionStatusLabel } from '@/lib/labels';
import CreateLinkPanel from './CreateLinkPanel';
import { PageHeader, StatTile } from './_ui/StatTile';
import { IconJam, IconKandidat, IconPeringatan, IconPeriksa } from './_ui/Icons';

export const dynamic = 'force-dynamic';

const BATAS_DAFTAR = 100;

export default async function HrdDashboardPage() {
  await requireHrd();

  const tests = await prisma.testDefinition.findMany({
    where: { isActive: true },
    orderBy: [{ code: 'asc' }, { version: 'desc' }],
    distinct: ['code'],
    select: { code: true, name: true, durationSeconds: true },
  });

  /**
   * Angka ringkasan dihitung dari SELURUH data, bukan dari 100 sesi yang
   * ditampilkan di bawah — kalau tidak, angkanya akan berhenti tumbuh diam-diam
   * begitu sesi melewati seratus.
   */
  const [totalSesi, sedangDikerjakan, perluReview, skorBermasalah, sessions] = await Promise.all([
    prisma.testSession.count(),
    prisma.testSession.count({ where: { status: SessionStatus.IN_PROGRESS } }),
    prisma.testResult.count({ where: { status: ResultStatus.CALCULATED } }),
    prisma.testResult.count({
      where: {
        status: { in: [ResultStatus.PENDING_CALCULATION, ResultStatus.CALCULATION_FAILED] },
      },
    }),
    prisma.testSession.findMany({
      orderBy: { createdAt: 'desc' },
      take: BATAS_DAFTAR,
      include: {
        candidate: true,
        attempts: {
          orderBy: { sequence: 'asc' },
          include: {
            testDefinition: { select: { code: true, name: true } },
            result: { select: { status: true } },
          },
        },
      },
    }),
  ]);

  return (
    <main className="mx-auto max-w-6xl p-6 lg:p-8">
      <PageHeader
        judul="Kandidat"
        keterangan="Sesi test yang sudah dibuat, beserta progres dan hasilnya."
        aksi={<CreateLinkPanel tests={tests} />}
      />

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total kandidat"
          nilai={totalSesi}
          keterangan="sejak awal"
          icon={<IconKandidat />}
        />
        <StatTile
          label="Sedang mengerjakan"
          nilai={sedangDikerjakan}
          keterangan="test sedang berjalan"
          icon={<IconJam />}
        />
        <StatTile
          label="Perlu review"
          nilai={perluReview}
          keterangan="hasil menunggu dibaca HRD"
          icon={<IconPeriksa />}
          nada={perluReview > 0 ? 'baik' : 'netral'}
        />
        <StatTile
          label="Skor belum jadi"
          nilai={skorBermasalah}
          keterangan={
            skorBermasalah > 0 ? 'perhitungan gagal — perlu diperiksa' : 'semua sudah terhitung'
          }
          icon={<IconPeringatan />}
          nada={skorBermasalah > 0 ? 'genting' : 'netral'}
        />
      </section>

      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Daftar kandidat
          </h2>
          <p className="text-xs text-slate-400">
            {totalSesi > BATAS_DAFTAR
              ? `Menampilkan ${BATAS_DAFTAR} terbaru dari ${totalSesi}. Pencarian belum tersedia.`
              : `${sessions.length} sesi`}
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Kandidat</th>
                <th className="px-4 py-3">Posisi</th>
                <th className="px-4 py-3">Status sesi</th>
                <th className="px-4 py-3">Progres test</th>
                <th className="px-4 py-3">Terakhir aktif</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Belum ada sesi test. Tekan “Buat link kandidat” di atas untuk memulai.
                  </td>
                </tr>
              )}
              {sessions.map((s) => {
                const badge = sessionStatusLabel[s.status];
                const done = s.attempts.filter(
                  (a) =>
                    a.status !== AttemptStatus.NOT_STARTED &&
                    a.status !== AttemptStatus.IN_PROGRESS,
                ).length;
                const needsReview = s.attempts.some(
                  (a) => a.result?.status === ResultStatus.CALCULATED,
                );
                // Skor dihitung otomatis saat submit, jadi dua status ini berarti
                // ada yang tidak beres — bukan sekadar antrean yang belum digarap.
                const stuck = s.attempts.some(
                  (a) =>
                    a.result?.status === ResultStatus.PENDING_CALCULATION ||
                    a.result?.status === ResultStatus.CALCULATION_FAILED,
                );
                return (
                  <tr key={s.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {s.candidate?.fullName ?? '— belum isi data —'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {s.candidate?.email ?? s.invitedEmail ?? '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.candidate?.positionApplied ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge.cls}`}>
                          {badge.text}
                        </span>
                        {/* Butuh perhatian, jadi memakai warna status — bukan hijau
                            perusahaan, yang akan terbaca sebagai "sudah beres". */}
                        {needsReview && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                            Perlu review
                          </span>
                        )}
                        {/* Keputusan rekrutmen, bukan status perhitungan — dibedakan
                            supaya HRD tidak perlu membuka rinciannya satu per satu
                            hanya untuk tahu siapa yang sudah diputuskan. */}
                        {s.hiringDecision && (
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              hiringDecisionLabel[s.hiringDecision].cls
                            }`}
                          >
                            {hiringDecisionLabel[s.hiringDecision].text}
                          </span>
                        )}
                        {stuck && (
                          <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-status-critical">
                            Skor belum jadi
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <span className="tabular-nums">
                        {done}/{s.attempts.length}
                      </span>{' '}
                      <span className="text-xs text-slate-400">
                        ({s.attempts.map((a) => a.testDefinition.code).join(', ') || '—'})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {s.lastAccessAt ? formatDateTime(s.lastAccessAt) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/hrd/sessions/${s.id}`}
                        className="font-medium text-brand-600 hover:underline"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
