import { hasilAttempt } from '@/lib/hasil-rujukan-baca';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ResultStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { formatDateTime, resultStatusLabel } from '@/lib/labels';
import { sebutanPosisi } from '@/lib/lowongan';
import PrintButton from './PrintButton';
import BukaSemuaLipatan from './BukaSemuaLipatan';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { kunciTafsir, tafsirUntukHasil } from '@/lib/tafsir-simpan';
import { Lencana } from '../../../_ui/Lencana';
import { KELAS_TAUTAN } from '../../../_ui/Isian';
import { ProfilHasil, bacaDeskripsiKepribadian } from '../../../_ui/ProfilHasil';

export const dynamic = 'force-dynamic';

/**
 * Hasil gabungan seluruh test satu kandidat — halaman CETAK.
 *
 * **Sejak M3b (24 Oktober 2026) memakai `ProfilHasil`**, komponen yang SAMA
 * dengan jendela Tinjau hasil dan halaman hasil per test, dengan versi tafsir
 * milik tiap hasil. Ringkasan buatan sendiri yang dulu ada di sini — termasuk
 * "lima faktor tertinggi/terendah" PAPI — dibuang: dua penampil untuk satu
 * hasil pasti berselisih, dan Kraepelin dulu tidak tampil sama sekali.
 *
 * Cetaknya: nama kandidat + lowongan + "Rahasia" di SETIAP halaman (kepala
 * tabel yang diulang peramban), tiap tes mulai di halaman baru, semua lipatan
 * terbuka, tombol tidak tercetak, dan tampilan Jawaban TIDAK ikut (ProfilHasil
 * memang tidak memuatnya).
 *
 * Tidak ada perhitungan apa pun di halaman ini. Semua angka dibaca apa adanya
 * dari `test_results.summary` yang sudah dihasilkan engine scoring.
 */
export default async function HasilGabunganPage(props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  await requireHrd();

  const sesiMentah = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    include: {
      candidate: true,
      position: { select: { name: true, jabatan: true, posisi: true } },
      applications: { select: { positionApplied: true }, take: 1 },
      attempts: {
        orderBy: { sequence: 'asc' },
        include: {
          testDefinition: { select: { name: true, code: true, type: true, scoringMethod: true } },
          result: {
            select: {
              id: true,
              status: true,
              summary: true,
              tafsirVersiId: true,
              warnings: true,
              calculatedAt: true,
            },
          },
          hasilDari: {
            select: {
              result: { select: { id: true, status: true, summary: true, tafsirVersiId: true, warnings: true, calculatedAt: true } },
            },
          },
        },
      },
    },
  });
  if (!sesiMentah) notFound();
  // Hasil psikotes lama dipakai (27 Nov 2026): hasilnya milik attempt yang dirujuk.
  const session = { ...sesiMentah, attempts: sesiMentah.attempts.map((a) => ({ ...a, result: hasilAttempt(a) })) };

  const c = session.candidate;
  const lowongan =
    sebutanPosisi(session.position, session.applications[0]?.positionApplied ?? c?.positionApplied ?? null).teks ??
    '—';
  // Versi tafsir milik tiap hasil (Kraepelin kotak & CFIT dibaca saat tampil).
  const isiTafsir = await tafsirUntukHasil(
    session.attempts.map((a) => ({
      tafsirVersiId: a.result?.tafsirVersiId ?? null,
      testDefinitionId: a.testDefinitionId,
      scoringMethod: a.testDefinition.scoringMethod,
    })),
  );

  // Peringatan dari seluruh test dikumpulkan di satu tempat supaya tidak ada
  // yang terlewat hanya karena tersembunyi di bagian bawah.
  const semuaPeringatan = session.attempts.flatMap((a) => {
    const w = (a.result?.warnings as string[] | null) ?? [];
    return w.map((teks) => ({ test: a.testDefinition.name, teks }));
  });

  const belumSiap = session.attempts.filter(
    (a) =>
      !a.result ||
      a.result.status === ResultStatus.PENDING_CALCULATION ||
      a.result.status === ResultStatus.CALCULATION_FAILED,
  );
  const nama = c?.fullName ?? 'Kandidat belum isi data';

  return (
    <div>
      <BukaSemuaLipatan />
      <Link href={`/hrd/sessions/${session.id}`} className="text-meta text-tinta-redup hover:text-tinta print:hidden">
        ← Rincian sesi
      </Link>

      {/* Kepala tabel diulang peramban di SETIAP halaman cetak — nama,
          lowongan, dan "Rahasia" tidak hilang di halaman kedua dst. */}
      <table className="w-full border-collapse">
        <thead className="hidden print:table-header-group">
          <tr>
            <td className="pb-3">
              <div className="flex items-baseline justify-between border-b border-zinc-300 pb-1 text-meta text-tinta">
                <span>
                  <strong>{nama}</strong> · {lowongan}
                </span>
                <span className="font-semibold uppercase tracking-label text-rose-700">Rahasia</span>
              </div>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <header className="mt-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="m-0 font-judul text-judul font-bold text-tinta">{nama}</h1>
                  <p className="mt-1 text-isi text-tinta-redup">
                    {[lowongan, c?.email ?? session.invitedEmail].filter(Boolean).join(' · ') || '—'}
                  </p>
                  <p className="mt-1 text-isi text-tinta-redup">
                    {session.attempts.length} tes ·{' '}
                    {session.completedAt ? `selesai ${formatDateTime(session.completedAt)}` : 'belum seluruhnya selesai'}
                  </p>
                </div>
                <PrintButton />
              </header>

              {belumSiap.length > 0 && (
                <p className="mt-4 text-meta text-tinta-redup">
                  {belumSiap.length} tes belum punya hasil:{' '}
                  {belumSiap.map((a) => a.testDefinition.name).join(', ')}. Yang tampil di bawah hanya
                  hasil yang sudah ada.
                </p>
              )}

              {semuaPeringatan.length > 0 && (
                <section className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <h2 className="mb-1 text-isi font-medium text-amber-900">Perlu diperhatikan</h2>
                  <ul className="list-disc space-y-1 pl-5 text-isi text-amber-800">
                    {semuaPeringatan.map((w, i) => (
                      <li key={i}>
                        <span className="font-medium">{w.test}:</span> {w.teks}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="mt-6 space-y-6">
                {session.attempts.map((a, i) => {
                  const result = a.result;
                  const status = result ? resultStatusLabel[result.status] : null;
                  const tafsir =
                    isiTafsir.get(
                      kunciTafsir({ tafsirVersiId: result?.tafsirVersiId ?? null, testDefinitionId: a.testDefinitionId }),
                    ) ?? null;
                  const deskripsi = bacaDeskripsiKepribadian(result?.summary);
                  return (
                    // Tiap tes mulai di halaman baru saat dicetak.
                    <section key={a.id} className={i > 0 ? 'print:break-before-page' : undefined}>
                      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h2 className="m-0 text-label font-semibold uppercase tracking-label text-soil">
                            {sebutanTesHrd(a.testDefinition.name, a.testDefinition.code)}
                          </h2>
                          {status && <Lencana kelas={status.cls}>{status.text}</Lencana>}
                        </div>
                        {result && (
                          <Link href={`/hrd/results/${result.id}`} className={`text-isi ${KELAS_TAUTAN} print:hidden`}>
                            Lihat rincian
                          </Link>
                        )}
                      </div>
                      {result?.summary ? (
                        <div className="space-y-3">
                          <ProfilHasil
                            tes={{
                              jenis: a.testDefinition.type,
                              metodeScoring: a.testDefinition.scoringMethod,
                              summary: result.summary,
                              tafsir,
                            }}
                            peringatanTampil={((result.warnings as string[] | null) ?? []).some((w) => w.includes('PINDAH'))}
                          />
                          {deskripsi && (
                            <section className="rounded-xl border border-zinc-200 bg-white p-4">
                              <h3 className="text-label font-semibold uppercase tracking-label text-soil">
                                Deskripsi kepribadian
                              </h3>
                              <p className="mt-1.5 text-isi leading-relaxed text-tinta">{deskripsi}</p>
                            </section>
                          )}
                        </div>
                      ) : (
                        <p className="text-isi text-tinta-redup">Belum ada hasil untuk tes ini.</p>
                      )}
                    </section>
                  );
                })}
              </div>

              {/*
                Kalimat ipsatif WAJIB menyebut pengecualian CFIT: IQ CFIT memang
                dibuat untuk dibandingkan antar orang, skor DISC, Belbin, dan PAPI
                tidak. Menyamakan keduanya membuat yang satu berhenti dipakai
                semestinya dan yang lain dipakai untuk hal yang tidak bisa
                ditanggungnya.
              */}
              <p className="mt-6 max-w-baca text-meta text-tinta-redup">
                Skor DISC, Belbin, dan PAPI bersifat <strong>ipsatif</strong> — bermakna sebagai perbandingan antar
                dimensi pada diri kandidat ini, bukan perbandingan dengan kandidat lain. IQ CFIT berbeda: ia berasal
                dari tabel konversi, jadi boleh dibandingkan antar kandidat.
              </p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
