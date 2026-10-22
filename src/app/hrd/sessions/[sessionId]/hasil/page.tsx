import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ResultStatus, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { formatDateTime, resultStatusLabel, signedNumber } from '@/lib/labels';
import type { LineProfile } from '../../../results/[resultId]/DiscProfile';
import type { BelbinRole, BelbinTopRole } from '../../../results/[resultId]/BelbinProfile';
import PrintButton from './PrintButton';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { bacaKategoriCfit } from '@/lib/cfit-kategori';
import { kunciTafsir, tafsirUntukHasil } from '@/lib/tafsir-simpan';
import type { IsiTafsir, IsiTafsirCfit } from '@/lib/tafsir';
import { Lencana } from '../../../_ui/Lencana';
import { KELAS_TAUTAN } from '../../../_ui/Isian';

export const dynamic = 'force-dynamic';

/**
 * Hasil gabungan seluruh test satu kandidat dalam satu layar.
 *
 * Halaman hasil per test (/hrd/results/[id]) tetap ada dan tetap jadi rujukan
 * lengkap — di sini sengaja hanya intisarinya, karena keputusan rekrutmen
 * diambil atas satu orang secara utuh, bukan per test. Setiap bagian punya
 * tautan "Lihat rincian" ke halaman aslinya.
 *
 * Tidak ada perhitungan apa pun di halaman ini. Semua angka dibaca apa adanya
 * dari `test_results.summary` yang sudah dihasilkan engine scoring.
 */

const DIMENSI_DISC = ['D', 'I', 'S', 'C'];

/** Bentuk yang benar-benar dikembalikan `ringkas()` di engine PAPI. */
type PapiRingkas = {
  dimension: string;
  name: string;
  score: number;
  categoryLabel: string | null;
};

export default async function HasilGabunganPage({ params }: { params: { sessionId: string } }) {
  await requireHrd();

  const session = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    include: {
      candidate: true,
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
        },
      },
    },
  });
  if (!session) notFound();

  const c = session.candidate;
  // Kategori IQ dari versi tafsir yang dipakai hasilnya (1 November 2026).
  const isiTafsir = await tafsirUntukHasil(
    session.attempts.map((a) => ({
      tafsirVersiId: a.result?.tafsirVersiId ?? null,
      testDefinitionId: a.testDefinitionId,
      scoringMethod: a.testDefinition.scoringMethod,
    })),
  );
  const tafsirCfit = (a: (typeof session.attempts)[number]): IsiTafsirCfit | undefined => {
    const t: IsiTafsir | undefined = isiTafsir.get(
      kunciTafsir({ tafsirVersiId: a.result?.tafsirVersiId ?? null, testDefinitionId: a.testDefinitionId }),
    );
    return t?.kode === 'CFIT' ? t : undefined;
  };

  // Peringatan dari seluruh test dikumpulkan di satu tempat supaya tidak ada
  // yang terlewat hanya karena tersembunyi di bagian bawah.
  const semuaPeringatan = session.attempts.flatMap((a) => {
    const w = (a.result?.warnings as string[] | null) ?? [];
    return w.map((teks) => ({ test: a.testDefinition.name, teks }));
  });

  const belumSiap = session.attempts.filter(
    (a) => !a.result || a.result.status === ResultStatus.PENDING_CALCULATION ||
      a.result.status === ResultStatus.CALCULATION_FAILED,
  );

  return (
    <div>
      <Link
        href={`/hrd/sessions/${session.id}`}
        className="text-meta text-tinta-redup hover:text-tinta print:hidden"
      >
        ← Rincian sesi
      </Link>

      {/* Kop hanya untuk hasil cetak — di layar, identitas aplikasi sudah ada di header. */}
      <p className="hidden text-label font-semibold uppercase tracking-kolom text-tinta-redup print:block">
        Test Rekrutmen Infarm · Hasil Test Psikometri
      </p>

      <header className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="m-0 font-judul text-judul font-bold text-tinta">{c?.fullName ?? 'Kandidat belum isi data'}</h1>
          <p className="mt-1 text-isi text-tinta-redup">
            {[c?.positionApplied, c?.email ?? session.invitedEmail].filter(Boolean).join(' · ') ||
              '—'}
          </p>
          <p className="mt-1 text-isi text-tinta-redup">
            {session.attempts.length} test ·{' '}
            {session.completedAt
              ? `selesai ${formatDateTime(session.completedAt)}`
              : 'belum seluruhnya selesai'}
          </p>
        </div>
        <PrintButton />
      </header>

      {belumSiap.length > 0 && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">
          {belumSiap.length} test belum punya hasil yang bisa dibaca:{' '}
          {belumSiap.map((a) => a.testDefinition.name).join(', ')}. Bagian di bawah menampilkan
          apa yang sudah ada saja — tidak ada angka yang dikira-kira.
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

      {/* Dua kolom di layar lebar; cetakannya tetap satu kolom karena lebar
          halaman A4 tidak pernah mencapai titik pecah `xl`. */}
      <div className="mt-6 grid gap-4 xl:grid-cols-2 xl:items-start">
        {session.attempts.map((a) => {
          const result = a.result;
          const summary = (result?.summary as Record<string, unknown> | null) ?? null;
          const status = result ? resultStatusLabel[result.status] : null;

          return (
            <section
              key={a.id}
              className="cetak-utuh rounded-xl border border-zinc-100 bg-white shadow-kartu p-5"
            >
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="m-0 text-label font-semibold uppercase tracking-label text-soil">
                    {sebutanTesHrd(a.testDefinition.name, a.testDefinition.code)}
                  </h2>
                  {status && (
                    <Lencana kelas={status.cls}>
                      {status.text}
                    </Lencana>
                  )}
                </div>
                {result && (
                  <Link
                    href={`/hrd/results/${result.id}`}
                    className={`text-isi ${KELAS_TAUTAN} print:hidden`}
                  >
                    Lihat rincian
                  </Link>
                )}
              </div>

              {!summary ? (
                <p className="text-isi text-tinta-redup">
                  Belum ada hasil yang bisa ditampilkan untuk test ini.
                </p>
              ) : a.testDefinition.type === TestType.DISC ? (
                <RingkasanDisc summary={summary} />
              ) : a.testDefinition.type === TestType.BELBIN ? (
                <RingkasanBelbin summary={summary} />
              ) : a.testDefinition.type === TestType.PAPI_KOSTICK ? (
                <RingkasanPapi summary={summary} />
              ) : a.testDefinition.type === TestType.CFIT ? (
                <RingkasanCfit summary={summary} tafsir={tafsirCfit(a)} />
              ) : (
                <p className="text-isi text-tinta-redup">
                  Ringkasan untuk jenis test ini belum dibuat. Buka “Lihat rincian”.
                </p>
              )}
            </section>
          );
        })}
      </div>

      {/*
        Dulu berbunyi "skor ketiga test bersifat ipsatif". Setelah CFIT masuk,
        kalimat itu jadi keliru dan kekeliruannya berbahaya ke dua arah: IQ CFIT
        justru MEMANG dibuat untuk dibandingkan antar orang, sedangkan skor DISC,
        Belbin, dan PAPI memang tidak. Menyamakan keduanya membuat yang satu
        berhenti dipakai semestinya dan yang lain dipakai untuk hal yang tidak
        bisa ditanggungnya.
      */}
      <p className="mt-6 max-w-baca text-meta text-tinta-redup">
        Skor DISC, Belbin, dan PAPI bersifat <strong>ipsatif</strong> — bermakna sebagai
        perbandingan antar dimensi pada diri kandidat ini, bukan perbandingan dengan kandidat lain.
        IQ CFIT berbeda: ia berasal dari tabel konversi, jadi boleh dibandingkan antar kandidat.
      </p>
    </div>
  );
}

/**
 * CFIT: satu angka IQ, jumlah benar/salah, lalu sebaran per bagian.
 *
 * Ringkas dengan sengaja — ini lembar yang dicetak, dan yang dibaca orang di
 * lembar cetakan cuma IQ-nya. Rincian per soal beserta gambarnya ada di halaman
 * "Lihat rincian".
 */
function RingkasanCfit({ summary, tafsir }: { summary: Record<string, unknown>; tafsir?: IsiTafsirCfit }) {
  const iq = typeof summary.iq === 'number' ? summary.iq : null;
  const iqTeks = typeof summary.iqTeks === 'string' ? summary.iqTeks : null;
  const benar = Number(summary.benar ?? 0);
  // Skor "80/90" + kategori HRD — fungsi yang sama dengan kartu hasil.
  const bacaan = bacaKategoriCfit({ iq, iqTeks }, tafsir);
  const bagian = (Array.isArray(summary.bagian) ? summary.bagian : []) as Array<{
    nomor: number;
    label: string;
    jumlahSoal: number;
    benar: number;
  }>;

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-6">
        <p>
          <span className="text-label font-semibold uppercase tracking-label text-soil">IQ</span>{' '}
          {/* Batas ditulis apa adanya ("di atas IQ 183"), bukan sebagai angka —
              lihat catatan panjangnya di CfitProfile.tsx. */}
          <span
            className={
              iq !== null
                ? 'font-mono text-3xl font-semibold tabular-nums'
                : iqTeks
                  ? 'font-mono text-judul-modal font-semibold'
                  : 'font-mono text-3xl font-semibold text-zinc-300'
            }
          >
            {bacaan?.skor ?? '—'}
          </span>
        </p>
        <p className="text-isi text-zinc-600">
          {benar} benar · {Number(summary.salah ?? 0)} salah ·{' '}
          {Number(summary.kosong ?? 0)} tidak dijawab dari {Number(summary.jumlahSoal ?? 0)} soal
        </p>
      </div>

      {bacaan?.kategori ? (
        <div className="mt-2">
          <p className="text-isi font-semibold text-tinta">
            {bacaan.kategori.label}{' '}
            <span className="font-normal text-tinta-redup">· IQ {bacaan.kategori.rentang}</span>
          </p>
          <p className="mt-1 text-meta leading-relaxed text-zinc-600">
            {bacaan.kategori.interpretasi}
          </p>
        </div>
      ) : null}

      {iq === null && (
        <p className="mt-1 text-meta text-amber-700">
          {iqTeks
            ? `Untuk ${benar} jawaban benar, tabel HRD memberi batas — bukan angka. Hasil ini tidak bisa disandingkan sebagai angka dengan kandidat lain.`
            : `Tabel konversi tidak punya baris untuk ${benar} jawaban benar. Angkanya tidak ditebak.`}
        </p>
      )}

      {bagian.length > 0 && (
        <p className="mt-3 text-meta text-tinta-redup">
          Per bagian:{' '}
          {bagian
            .map((b) => `${b.label} ${b.benar}/${b.jumlahSoal}`)
            .join(' · ')}
          . Angka per bagian tidak ikut menentukan IQ.
        </p>
      )}
    </div>
  );
}

/** DISC: tabel skor standar tiga line + nomor profil, lalu deskripsi kepribadian. */
function RingkasanDisc({ summary }: { summary: Record<string, unknown> }) {
  const profiles = [
    summary.maskPublicSelf,
    summary.corePrivateSelf,
    summary.mirrorPerceivedSelf,
  ].filter(Boolean) as LineProfile[];

  const deskripsi = typeof summary.deskripsiKepribadian === 'string'
    ? summary.deskripsiKepribadian
    : null;

  if (profiles.length === 0) {
    return <p className="text-isi text-tinta-redup">Profil DISC belum terbentuk.</p>;
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-isi">
          <thead className="text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
            <tr>
              <th className="py-2 pr-3" rowSpan={2}>
                Line
              </th>
              {/* Kolom D/I/S/C di sini berisi SKOR STANDAR, bukan tally mentah —
                  keduanya mirip bentuknya dan mudah tertukar kalau tidak ditulis. */}
              <th className="px-2 py-1 text-center" colSpan={DIMENSI_DISC.length}>
                Skor standar
              </th>
              <th className="px-3 py-2" rowSpan={2}>
                No Profil
              </th>
              <th className="py-2" rowSpan={2}>
                Kepribadian
              </th>
            </tr>
            <tr className="border-b border-zinc-200">
              {DIMENSI_DISC.map((d) => (
                <th key={d} className="px-2 py-1 text-right font-mono">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.line} className="border-b border-zinc-100 last:border-0">
                <td className="py-2 pr-3">
                  <span className="font-medium">Line {p.line}</span>
                  <span className="ml-2 text-meta text-tinta-redup">{p.self}</span>
                </td>
                {DIMENSI_DISC.map((d) => (
                  <td key={d} className="px-2 py-2 text-right tabular-nums">
                    {signedNumber(p.scores?.[d])}
                  </td>
                ))}
                <td className="px-3 py-2 tabular-nums">{p.profileNumber ?? '—'}</td>
                <td className="py-2">{p.personality ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {deskripsi && (
        <div className="mt-3 rounded-lg bg-zinc-50 p-3">
          <p className="text-dasar leading-relaxed text-tinta">{deskripsi}</p>
          <p className="mt-1 text-meta text-tinta-redup">
            Deskripsi kepribadian diambil dari profil Line −, sesuai lembar kerja HRD.
          </p>
        </div>
      )}
    </>
  );
}

/** Belbin: tiga peran teratas beserta kelebihannya, lalu seluruh sembilan peran. */
function RingkasanBelbin({ summary }: { summary: Record<string, unknown> }) {
  const roles = (summary.roles ?? []) as BelbinRole[];
  const topRoles = (summary.topRoles ?? []) as BelbinTopRole[];

  if (roles.length === 0) {
    return <p className="text-isi text-tinta-redup">Skor peran belum terbentuk.</p>;
  }

  const tertinggi = Math.max(1, ...roles.map((r) => r.total));

  return (
    <>
      {topRoles.length > 0 && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          {topRoles.map((r) => (
            <div key={r.dimension} className="rounded-lg border border-brand-200 bg-brand-50 p-3">
              <p className="text-meta text-brand-800">Peringkat {r.rank ?? '—'}</p>
              <p className="font-medium">{r.name}</p>
              <p className="text-isi text-zinc-600">{r.total} poin</p>
              {r.strengths.length > 0 && (
                <p className="mt-1 text-meta leading-relaxed text-zinc-600">{r.strengths[0]}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <ul className="space-y-1">
        {roles.map((r) => (
          <li key={r.dimension} className="flex items-center gap-3 text-isi">
            <span className="w-8 shrink-0 font-mono text-meta text-tinta-redup">{r.dimension}</span>
            <span className="w-48 shrink-0 truncate">{r.name}</span>
            <span className="cetak-warna h-2 flex-1 overflow-hidden rounded-full bg-zinc-100">
              <span
                className="cetak-warna block h-full bg-brand-600"
                style={{ width: `${(r.total / tertinggi) * 100}%` }}
              />
            </span>
            <span className="w-8 shrink-0 text-right tabular-nums">{r.total}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** PAPI: lima faktor tertinggi dan lima terendah — pintu masuk membaca hasilnya. */
function RingkasanPapi({ summary }: { summary: Record<string, unknown> }) {
  const tertinggi = (summary.tertinggi ?? []) as PapiRingkas[];
  const terendah = (summary.terendah ?? []) as PapiRingkas[];
  const maksimal = Number(summary.skorMaksimalPerFaktor ?? 9);

  if (tertinggi.length === 0 && terendah.length === 0) {
    return <p className="text-isi text-tinta-redup">Skor faktor belum terbentuk.</p>;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <DaftarFaktor judul="Lima faktor tertinggi" items={tertinggi} maksimal={maksimal} />
      <DaftarFaktor judul="Lima faktor terendah" items={terendah} maksimal={maksimal} />
    </div>
  );
}

function DaftarFaktor({
  judul,
  items,
  maksimal,
}: {
  judul: string;
  items: PapiRingkas[];
  maksimal: number;
}) {
  return (
    <div>
      <h3 className="mb-2 text-label font-semibold uppercase tracking-label text-soil">{judul}</h3>
      <ul className="space-y-1">
        {items.map((f) => (
          <li key={f.dimension} className="flex items-center gap-2 text-isi">
            <span className="w-5 shrink-0 font-mono text-meta text-tinta-redup">{f.dimension}</span>
            <span className="flex-1 truncate">{f.name}</span>
            <span className="tabular-nums text-zinc-600">
              {f.score}/{maksimal}
            </span>
            <span className="w-16 shrink-0 text-right text-meta text-tinta-redup">
              {f.categoryLabel ?? '—'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
