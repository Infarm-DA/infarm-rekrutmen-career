import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AttemptStatus, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { isAttemptFinished, resolveCandidateSession, timeState } from '@/lib/candidate-session';
import BelbinRunner from './BelbinRunner';
import DiscRunner from './DiscRunner';
import PapiRunner from './PapiRunner';
import StartPanel from './StartPanel';

export const dynamic = 'force-dynamic';

export default async function TestPage({
  params,
}: {
  params: { token: string; attemptId: string };
}) {
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) redirect(`/t/${params.token}`);
  if (!guard.session.candidateId) redirect(`/t/${params.token}/profile`);

  const inSession = guard.session.attempts.find((a) => a.id === params.attemptId);
  if (!inSession) notFound();

  // Test hanya boleh dibuka sesuai urutan.
  const expected = guard.session.attempts.find(
    (a) => a.status === AttemptStatus.NOT_STARTED || a.status === AttemptStatus.IN_PROGRESS,
  );
  if (isAttemptFinished(inSession.status) || expected?.id !== inSession.id) {
    redirect(`/t/${params.token}`);
  }

  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: params.attemptId },
    include: {
      testDefinition: {
        include: {
          items: {
            where: { isActive: true },
            orderBy: { itemNumber: 'asc' },
            include: { options: { orderBy: { displayOrder: 'asc' } } },
          },
        },
      },
      responses: true,
    },
  });

  const def = attempt.testDefinition;

  if (attempt.status === AttemptStatus.NOT_STARTED) {
    return (
      <StartPanel
        token={params.token}
        attemptId={attempt.id}
        name={def.name}
        durationSeconds={attempt.durationSeconds}
        itemCount={def.items.length}
        itemLabel={def.type === TestType.DISC ? 'blok' : 'soal'}
        instructions={def.instructions}
      />
    );
  }

  const SUPPORTED: TestType[] = [TestType.DISC, TestType.BELBIN, TestType.PAPI_KOSTICK];
  if (!SUPPORTED.includes(def.type)) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p className="rounded bg-amber-50 p-4 text-sm text-amber-800">
          Modul test <strong>{def.name}</strong> belum tersedia.{' '}
          <Link href={`/t/${params.token}`} className="underline">
            Kembali
          </Link>
        </p>
      </main>
    );
  }

  if (def.items.length === 0) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p className="rounded bg-amber-50 p-4 text-sm text-amber-800">
          Bank soal untuk test ini belum diisi. Hubungi tim rekrutmen.
        </p>
      </main>
    );
  }

  // Sisa waktu awal diambil dari SERVER, bukan dihitung di browser.
  const time = timeState(attempt);

  if (def.type === TestType.PAPI_KOSTICK) {
    const savedChoices = Object.fromEntries(
      attempt.responses.map((r) => [
        r.testItemId,
        (r.answer as { choice?: string | null })?.choice ?? null,
      ]),
    );

    return (
      <PapiRunner
        token={params.token}
        attemptId={attempt.id}
        testName={def.name}
        instructions={def.instructions}
        initialRemainingSeconds={time.remainingSeconds}
        items={def.items.map((item) => ({
          id: item.id,
          itemNumber: item.itemNumber,
          options: item.options.map((o) => ({
            optionKey: o.optionKey,
            statement: o.statement,
          })),
        }))}
        savedAnswers={savedChoices}
      />
    );
  }

  if (def.type === TestType.BELBIN) {
    const savedAllocations = Object.fromEntries(
      attempt.responses.map((r) => [
        r.testItemId,
        ((r.answer as { allocations?: Record<string, number> })?.allocations ?? {}),
      ]),
    );

    return (
      <BelbinRunner
        token={params.token}
        attemptId={attempt.id}
        testName={def.name}
        instructions={def.instructions}
        initialRemainingSeconds={time.remainingSeconds}
        items={def.items.map((item) => ({
          id: item.id,
          itemNumber: item.itemNumber,
          prompt: item.prompt,
          options: item.options.map((o) => ({
            optionKey: o.optionKey,
            statement: o.statement,
          })),
        }))}
        savedAnswers={savedAllocations}
      />
    );
  }

  const saved = Object.fromEntries(
    attempt.responses.map((r) => [
      r.testItemId,
      r.answer as { most: string | null; least: string | null },
    ]),
  );

  return (
    <DiscRunner
      token={params.token}
      attemptId={attempt.id}
      testName={def.name}
      instructions={def.instructions}
      initialRemainingSeconds={time.remainingSeconds}
      items={def.items.map((item) => ({
        id: item.id,
        itemNumber: item.itemNumber,
        options: item.options.map((o) => ({
          optionKey: o.optionKey,
          statement: o.statement,
        })),
      }))}
      savedAnswers={saved}
    />
  );
}
