import Link from 'next/link';
import { AttemptStatus, ResultStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { formatDateTime, sessionStatusLabel } from '@/lib/labels';
import CreateLinkPanel from './CreateLinkPanel';

export const dynamic = 'force-dynamic';

export default async function HrdDashboardPage() {
  await requireHrd();

  const tests = await prisma.testDefinition.findMany({
    where: { isActive: true },
    orderBy: [{ code: 'asc' }, { version: 'desc' }],
    distinct: ['code'],
    select: { code: true, name: true, durationSeconds: true },
  });

  const sessions = await prisma.testSession.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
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
  });

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Kandidat</h1>
          <p className="text-sm text-slate-500">
            {sessions.length} sesi terbaru. Klik untuk melihat hasil dan jawaban mentah.
          </p>
        </div>
        <CreateLinkPanel tests={tests} />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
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
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Belum ada sesi test. Tekan “Buat link kandidat” di atas untuk memulai.
                </td>
              </tr>
            )}
            {sessions.map((s) => {
              const badge = sessionStatusLabel[s.status];
              const done = s.attempts.filter((a) => a.status !== AttemptStatus.NOT_STARTED && a.status !== AttemptStatus.IN_PROGRESS).length;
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
                <tr key={s.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium">{s.candidate?.fullName ?? '— belum isi data —'}</p>
                    <p className="text-xs text-slate-500">
                      {s.candidate?.email ?? s.invitedEmail ?? '—'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {s.candidate?.positionApplied ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge.cls}`}>
                      {badge.text}
                    </span>
                    {needsReview && (
                      <span className="ml-2 rounded bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700">
                        Perlu review
                      </span>
                    )}
                    {stuck && (
                      <span className="ml-2 rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                        Skor belum jadi
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {done}/{s.attempts.length}{' '}
                    <span className="text-xs text-slate-400">
                      ({s.attempts.map((a) => a.testDefinition.code).join(', ') || '—'})
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {s.lastAccessAt ? formatDateTime(s.lastAccessAt) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/hrd/sessions/${s.id}`} className="text-brand-600 underline">
                      Detail
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
