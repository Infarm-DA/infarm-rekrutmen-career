import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { attemptStatusLabel, formatDateTime, resultStatusLabel } from '@/lib/labels';

export const dynamic = 'force-dynamic';

export default async function SessionDetailPage({ params }: { params: { sessionId: string } }) {
  await requireHrd();

  const session = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    include: {
      candidate: true,
      createdBy: { select: { name: true } },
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

  return (
    <main className="mx-auto max-w-4xl p-6">
      <Link href="/hrd" className="text-sm text-slate-500 underline">
        ← Semua kandidat
      </Link>

      <h1 className="mt-3 text-2xl font-semibold">{c?.fullName ?? 'Kandidat belum isi data'}</h1>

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
          <Row label="Posisi dilamar" value={c?.positionApplied} />
          <Row label="Alamat" value={c?.address} />
          <Row label="Link dibuat oleh" value={session.createdBy?.name} />
          <Row label="Kedaluwarsa link" value={formatDateTime(session.expiresAt)} />
          <Row label="Akses terakhir" value={session.lastAccessAt ? formatDateTime(session.lastAccessAt) : null} />
        </dl>
      </section>

      <section className="mt-6 space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Test dalam sesi ini
        </h2>
        {session.attempts.map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4"
          >
            <div>
              <p className="font-medium">
                {a.sequence}. {a.testDefinition.name}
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
            {a.result && (
              <Link
                href={`/hrd/results/${a.result.id}`}
                className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
              >
                Lihat hasil
              </Link>
            )}
          </div>
        ))}
      </section>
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
