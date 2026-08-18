import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AttemptStatus, ScoringMethod, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { bolehBukaAttempt, resolveCandidateSession, timeState } from '@/lib/candidate-session';
import BelbinRunner from './BelbinRunner';
import DiscRunner from './DiscRunner';
import KraepelinGridRunner from './KraepelinGridRunner';
import KraepelinRunner from './KraepelinRunner';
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

  // Urutan bebas; yang ditolak hanya test yang sudah selesai, dan berpindah
  // meninggalkan test yang timernya sedang berjalan. Lihat bolehBukaAttempt().
  if (!bolehBukaAttempt(guard.session, params.attemptId).boleh) {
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
        itemLabel={
          def.type === TestType.DISC
            ? 'blok'
            : def.scoringMethod === ScoringMethod.KRAEPELIN_SPEED_ACCURACY
              ? 'kolom'
              : 'soal'
        }
        instructions={def.instructions}
      />
    );
  }

  const SUPPORTED: TestType[] = [
    TestType.DISC,
    TestType.BELBIN,
    TestType.PAPI_KOSTICK,
    TestType.KRAEPELIN,
  ];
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

  // Dua bentuk Kraepelin memakai TestType yang sama; yang membedakan runner-nya
  // adalah metode scoringnya.
  if (def.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY) {
    const config = (def.config as Record<string, unknown> | null) ?? {};
    const tempoDetik = typeof config.tempoDetik === 'number' ? config.tempoDetik : 15;
    const durasiTesDetik =
      typeof config.durasiTesDetik === 'number' ? config.durasiTesDetik : 8 * 60;

    return (
      <KraepelinGridRunner
        token={params.token}
        attemptId={attempt.id}
        testName={def.name}
        instructions={def.instructions}
        tempoDetik={tempoDetik}
        durasiTesDetik={durasiTesDetik}
        /**
         * Waktu yang sudah berjalan menurut SERVER, bukan menurut browser.
         *
         * Kandidat yang menutup browsernya di tengah jalan melanjutkan dari
         * detik yang sama, bukan dari nol. Kalau dari nol, menutup browser jadi
         * cara mendapat waktu tambahan.
         */
        terpakaiDetik={Math.max(0, attempt.durationSeconds - time.remainingSeconds)}
        soal={def.items.map((item) => {
          const p = item.payload as { kotak?: number[][]; tanda?: string[][] } | null;
          return {
            id: item.id,
            itemNumber: item.itemNumber,
            kotak: p?.kotak ?? [],
            tanda: p?.tanda ?? [],
          };
        })}
        // Soal yang jawabannya sudah tersimpan dilewati. Kandidat yang
        // browsernya mati di tengah jalan melanjutkan, bukan mengulang.
        sudahDijawab={attempt.responses.map((r) => r.itemNumber)}
      />
    );
  }

  if (def.type === TestType.KRAEPELIN) {
    const config = (def.config as Record<string, unknown> | null) ?? {};
    const tempoDetik = typeof config.tempoDetik === 'number' ? config.tempoDetik : 15;

    return (
      <KraepelinRunner
        token={params.token}
        attemptId={attempt.id}
        testName={def.name}
        instructions={def.instructions}
        tempoDetik={tempoDetik}
        kolom={def.items.map((item) => ({
          id: item.id,
          itemNumber: item.itemNumber,
          angka: ((item.payload as { angka?: number[] } | null)?.angka ?? []),
        }))}
        // Kolom yang jawabannya sudah tersimpan dilewati. Kandidat yang
        // browsernya mati di tengah jalan melanjutkan, bukan mengulang.
        sudahDikerjakan={attempt.responses.map((r) => r.itemNumber)}
      />
    );
  }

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
