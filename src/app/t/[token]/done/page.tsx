import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { parsePublicToken, verifySignature } from '@/lib/candidate-token';
import { LogoKandidat } from '@/app/_ui/LogoKandidat';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { alurGabung, keteranganTesTeknis } from '@/lib/alur-gabung';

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

  // Alur gabung (9i butir 19): psikotes terakhir selesai → kembali ke daftar tes,
  // tes teknis menunggu di sana. Dibaca langsung karena halaman ini tidak memakai
  // resolveCandidateSession().
  const tesTeknis =
    session && alurGabung(session) && pending.length === 0
      ? await prisma.screeningSubmission.findFirst({
          where: { testSessionId: session.id, jenis: 'UJIAN' },
          orderBy: { createdAt: 'desc' },
          select: { status: true },
        })
      : null;
  const tesTeknisMenunggu = tesTeknis?.status === 'MENUNGGU' && session !== null && session.expiresAt.getTime() > Date.now();
  const tenggatTeks = session
    ? `${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(session.expiresAt)} WIB`
    : '';

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
      <div className="w-full rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu text-center">
        <PemberitahuanVersi className="mb-4 text-left" />
        <LogoKandidat className="mx-auto mb-4" />
        <h1 className="text-judul-modal font-bold text-tinta">
          {timeUp ? 'Waktu habis' : 'Jawaban terkirim'}
        </h1>
        <p className="mt-2 text-zinc-600">
          {timeUp
            ? 'Batas waktu test telah tercapai dan jawaban Anda otomatis tersimpan.'
            : 'Terima kasih, jawaban Anda sudah tersimpan.'}
        </p>

        {tesTeknisMenunggu ? (
          <>
            <p className="mt-4 text-dasar text-zinc-600">{keteranganTesTeknis(tenggatTeks)}</p>
            <Link href={`/t/${params.token}`} className={kelasTombol('utama', 'sedang', 'mt-4')}>
              Kembali ke daftar tes
            </Link>
          </>
        ) : pending.length > 0 ? (
          <>
            <p className="mt-4 text-dasar text-zinc-600">
              Masih ada {pending.length} test yang harus Anda kerjakan.
            </p>
            <Link
              href={`/t/${params.token}`}
              className={kelasTombol('utama', 'sedang', 'mt-4')}
            >
              Lanjut ke test berikutnya
            </Link>
          </>
        ) : (
          <>
            <p className="mt-4 text-dasar text-tinta-redup">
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
              className={kelasTombol('sekunder', 'sedang', 'mt-4')}
            >
              Kembali ke halaman utama
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
