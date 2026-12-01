import { prisma } from '@/lib/prisma';
import { parsePublicToken, verifySignature } from '@/lib/candidate-token';
import { LogoKandidat } from '@/app/_ui/LogoKandidat';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { alurGabung, keteranganTesTeknis } from '@/lib/alur-gabung';
import { LaporTidakTerkirim } from './LaporTidakTerkirim';

export const dynamic = 'force-dynamic';

export default async function DonePage(
  props: {
    params: Promise<{ token: string }>;
    searchParams: Promise<{ reason?: string; a?: string; tt?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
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

  /**
   * T037 (17 November 2026): "Waktu habis" atau "Jawaban terkirim" dibaca dari
   * STATUS attempt di server (`a`), bukan dari `?reason` peramban. Dulu setiap
   * runner menulis `reason=timeup` begitu server menyebut attempt tertutup — juga
   * kalau tesnya sudah dikirim normal (atau dari perangkat lain). Tanpa `a`, atau
   * attempt yang masih berjalan: `?reason` seperti dulu.
   */
  const attemptIni = searchParams.a ? session?.attempts.find((x) => x.id === searchParams.a) : undefined;
  const timeUp =
    attemptIni?.status === 'SUBMITTED'
      ? false
      : attemptIni?.status === 'AUTO_SUBMITTED' || attemptIni?.status === 'EXPIRED'
        ? true
        : searchParams.reason === 'timeup';
  /** K05: jumlah jawaban yang tidak sampai ke server, dari peramban yang sama (keterangan saja). */
  const tidakTerkirim = Math.max(0, Math.min(500, Number.parseInt(searchParams.tt ?? '0', 10) || 0));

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
            ? 'Waktu tes sudah habis. Jawaban Anda tersimpan otomatis.'
            : 'Terima kasih, jawaban Anda sudah tersimpan.'}
        </p>
        {tidakTerkirim > 0 && (
          // K05 (17 November 2026): jawaban yang hilang tidak boleh hilang tanpa tanda.
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            <p className="m-0">{tidakTerkirim} jawaban tidak terkirim karena koneksi terputus.</p>
            <p className="m-0 mt-1">Kalau ada pertanyaan, hubungi tim rekrutmen Infarm.</p>
            {attemptIni && <LaporTidakTerkirim token={params.token} attemptId={attemptIni.id} jumlah={tidakTerkirim} />}
          </div>
        )}

        {tesTeknisMenunggu ? (
          <>
            <p className="mt-4 text-dasar text-zinc-600">{keteranganTesTeknis()}</p>
            <a href={`/t/${params.token}`} className={kelasTombol('utama', 'sedang', 'mt-4')}>
              Kembali ke daftar tes
            </a>
          </>
        ) : pending.length > 0 ? (
          <>
            <p className="mt-4 text-dasar text-zinc-600">
              Masih ada {pending.length} tes yang perlu Anda kerjakan.
            </p>
            <a
              href={`/t/${params.token}`}
              className={kelasTombol('utama', 'sedang', 'mt-4')}
            >
              Kembali ke daftar tes
            </a>
          </>
        ) : (
          <>
            <p className="mt-4 text-dasar text-tinta-redup">
              Semua tes sudah selesai. Tim rekrutmen Infarm akan menghubungi Anda untuk tahap
              berikutnya. Halaman ini boleh ditutup.
            </p>
            {/* Tombol ke halaman utama (21 September 2026, masukan uji coba): halaman
                yang cuma berisi "terima kasih" tanpa jalan ke mana pun membuat
                peserta ragu jawabannya benar-benar terkirim. Halaman utama sesi yang
                sudah selesai menyebut hal yang sama, bukan pesan gagal. */}
            <a
              href={`/t/${params.token}`}
              className={kelasTombol('sekunder', 'sedang', 'mt-4')}
            >
              Kembali ke halaman utama
            </a>
          </>
        )}
      </div>
    </main>
  );
}
