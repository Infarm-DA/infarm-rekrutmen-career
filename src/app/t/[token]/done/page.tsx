import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { parsePublicToken, verifySignature } from '@/lib/candidate-token';
import { LogoKandidat } from '@/app/_ui/LogoKandidat';

export const dynamic = 'force-dynamic';

export default async function DonePage({
  params,
  searchParams,
}: {
  params: { token: string };
  searchParams: { reason?: string };
}) {
  const timeUp = searchParams.reason === 'timeup';

  // Halaman ini tetap harus bisa dibuka walau sesi sudah COMPLETED, jadi
  // tidak memakai resolveCandidateSession (yang menolak sesi selesai).
  const parsed = parsePublicToken(params.token);
  const session =
    parsed && verifySignature(parsed.tokenId, parsed.signature)
      ? await prisma.testSession.findUnique({
          where: { tokenId: parsed.tokenId },
          include: { attempts: { orderBy: { sequence: 'asc' }, include: { testDefinition: true } } },
        })
      : null;

  const pending = session?.attempts.filter(
    (a) => a.status === 'NOT_STARTED' || a.status === 'IN_PROGRESS',
  ) ?? [];

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
      <div className="w-full rounded-lg border border-slate-200 bg-white p-6 text-center">
        <LogoKandidat className="mx-auto mb-4" />
        <h1 className="text-xl font-semibold">
          {timeUp ? 'Waktu habis' : 'Jawaban terkirim'}
        </h1>
        <p className="mt-2 text-slate-600">
          {timeUp
            ? 'Batas waktu test telah tercapai dan jawaban Anda otomatis tersimpan.'
            : 'Terima kasih, jawaban Anda sudah tersimpan.'}
        </p>

        {pending.length > 0 ? (
          <>
            <p className="mt-4 text-sm text-slate-600">
              Masih ada {pending.length} test yang harus Anda kerjakan.
            </p>
            <Link
              href={`/t/${params.token}`}
              className="mt-4 inline-block rounded bg-brand-600 px-5 py-2 text-sm font-medium text-white"
            >
              Lanjut ke test berikutnya
            </Link>
          </>
        ) : (
          <>
            <p className="mt-4 text-sm text-slate-500">
              Seluruh rangkaian test sudah selesai dan semua jawaban Anda sudah tersimpan. Tim
              rekrutmen Infarm akan menghubungi Anda untuk tahap selanjutnya. Halaman ini boleh
              ditutup.
            </p>
            {/* Tombol ke halaman utama (21 September 2026, masukan uji coba): halaman
                yang cuma berisi "terima kasih" tanpa jalan ke mana pun membuat
                peserta ragu jawabannya benar-benar terkirim. Halaman utama sesi yang
                sudah selesai menyebut hal yang sama, bukan pesan gagal. */}
            <Link
              href={`/t/${params.token}`}
              className="mt-4 inline-block rounded border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700"
            >
              Kembali ke halaman utama
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
