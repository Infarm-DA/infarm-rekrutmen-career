import { Fragment } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import {
  attemptStatusLabel,
  formatDateTime,
  resultStatusLabel,
  scoreSetLabel,
  signedNumber,
} from '@/lib/labels';
import type { CalculationStep } from '@/lib/scoring/types';
import { ScoringMethod, TestType } from '@prisma/client';
import ReviewActions from './ReviewActions';
import { DiscProfileCards, type LineProfile } from './DiscProfile';
import { BelbinProfile, type BelbinRole, type BelbinTopRole } from './BelbinProfile';
import { PapiProfile, type PapiFactor, type PapiGroup } from './PapiProfile';
import { KraepelinProfile, type TitikKurva } from './KraepelinProfile';
import { KraepelinGridProfile, type TitikSegmen } from './KraepelinGridProfile';
import { CfitProfile, type BagianCfit } from './CfitProfile';

export const dynamic = 'force-dynamic';

const DIMENSIONS = ['D', 'I', 'S', 'C'];
const LINES = [
  { set: 'GRAPH_I', short: 'P', label: 'Paling' },
  { set: 'GRAPH_II', short: 'K', label: 'Kurang' },
  { set: 'GRAPH_III', short: '−', label: 'Selisih' },
];

/**
 * Halaman hasil, tiga lapis:
 *   (a) Ringkasan  — tiga self, grafik, deskripsi kepribadian
 *   (b) Rincian    — tabel skor gaya lembar kerja + kontribusi per blok + audit trail
 *   (c) Jawaban    — jawaban asli kandidat urut nomor soal
 *
 * Lapis (b) dan (c) sengaja tertutup secara default: yang paling sering dibaca
 * hanya ringkasan, sisanya dibuka saat HRD ingin menelusuri angkanya.
 */
export default async function ResultDetailPage({ params }: { params: { resultId: string } }) {
  await requireHrd();

  const result = await prisma.testResult.findUnique({
    where: { id: params.resultId },
    include: {
      normTable: true,
      scores: { orderBy: [{ scoreSet: 'asc' }, { dimension: 'asc' }] },
      reviewLogs: {
        orderBy: { createdAt: 'desc' },
        include: { reviewer: { select: { name: true } } },
      },
      testAttempt: {
        include: {
          testDefinition: true,
          testSession: { include: { candidate: true } },
          responses: {
            orderBy: { itemNumber: 'asc' },
            include: { testItem: { include: { options: { orderBy: { displayOrder: 'asc' } } } } },
          },
        },
      },
    },
  });
  if (!result) notFound();

  const attempt = result.testAttempt;
  const candidate = attempt.testSession.candidate;
  const steps = (result.calculationSteps as CalculationStep[] | null) ?? [];
  const warnings = (result.warnings as string[] | null) ?? [];
  const summary = (result.summary as Record<string, unknown> | null) ?? null;
  const status = resultStatusLabel[result.status];

  const isBelbin = attempt.testDefinition.type === TestType.BELBIN;
  const isPapi = attempt.testDefinition.type === TestType.PAPI_KOSTICK;
  // Dua bentuk Kraepelin memakai TestType yang sama. Yang membedakan tampilan
  // hasilnya adalah metode scoringnya — angkanya berbeda arti dan tidak boleh
  // saling dibandingkan, jadi kartunya pun tidak boleh tertukar.
  const isKraepelinGrid =
    attempt.testDefinition.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY;
  const isKraepelin = attempt.testDefinition.type === TestType.KRAEPELIN && !isKraepelinGrid;
  /// Hanya DISC yang punya tabel tally + skor standar per line.
  const isDisc = attempt.testDefinition.type === TestType.DISC;
  const isCfit = attempt.testDefinition.type === TestType.CFIT;

  const selves = [
    summary?.maskPublicSelf,
    summary?.corePrivateSelf,
    summary?.mirrorPerceivedSelf,
  ].filter(Boolean) as LineProfile[];

  // Skor dipetakan ke bentuk tabel: baris = dimensi, kolom = line.
  const scoreAt = (dimension: string, scoreSet: string) =>
    result.scores.find((s) => s.dimension === dimension && s.scoreSet === scoreSet) ?? null;

  const stars = (summary?.nonScoringPicks ?? null) as { paling?: number; kurang?: number } | null;

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-6">
      <Link
        href={`/hrd/sessions/${attempt.testSessionId}`}
        className="text-sm text-slate-500 underline"
      >
        ← {candidate?.fullName ?? 'Kandidat'}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            {candidate?.fullName ?? 'Kandidat'}
            <span className="ml-2 text-base font-normal text-slate-500">
              · {attempt.testDefinition.name}
            </span>
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span className={`rounded px-2 py-0.5 text-xs font-medium ${status.cls}`}>
              {status.text}
            </span>
            <span className="text-slate-500">
              {attemptStatusLabel[attempt.status]}
              {attempt.submittedAt && ` ${formatDateTime(attempt.submittedAt)}`}
            </span>
          </div>
        </div>
        <ReviewActions resultId={result.id} status={result.status} />
      </div>

      {result.errorMessage && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Perhitungan gagal: {result.errorMessage}
        </p>
      )}

      {warnings.length > 0 && (
        <div className="mt-4 rounded border border-amber-200 bg-amber-50 p-4">
          <p className="mb-1 text-sm font-medium text-amber-900">Perlu diperhatikan</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-amber-800">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ---------- A · RINGKASAN ---------- */}
      {!summary ? (
        <p className="mt-6 rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Hasil belum dihitung. Tekan tombol “Hitung skor” di atas.
        </p>
      ) : (
        <>
          {isBelbin && Array.isArray(summary.roles) && (
            <section className="mt-6">
              <BelbinProfile
                roles={summary.roles as BelbinRole[]}
                topRoles={(summary.topRoles ?? []) as BelbinTopRole[]}
                totalPoin={Number(summary.totalPoin ?? 0)}
                totalPoinSeharusnya={Number(summary.totalPoinSeharusnya ?? 0)}
              />
            </section>
          )}

          {isPapi && Array.isArray(summary.factors) && (
            <section className="mt-6">
              <PapiProfile
                factors={summary.factors as PapiFactor[]}
                groups={(summary.groups ?? []) as PapiGroup[]}
                tertinggi={(summary.tertinggi ?? []) as PapiFactor[]}
                terendah={(summary.terendah ?? []) as PapiFactor[]}
                soalDijawab={Number(summary.soalDijawab ?? 0)}
                soalTotal={Number(summary.soalTotal ?? 0)}
              />
            </section>
          )}

          {isKraepelin && Array.isArray(summary.kurva) && (
            <section className="mt-6">
              <KraepelinProfile
                kurva={summary.kurva as TitikKurva[]}
                rataRata={Number(summary.rataRataPerKolom ?? 0)}
                puncak={Number(summary.puncak ?? 0)}
                terendah={Number(summary.terendah ?? 0)}
                rentang={Number(summary.rentang ?? 0)}
                totalBenar={Number(summary.totalBenar ?? 0)}
                totalSalah={Number(summary.totalSalah ?? 0)}
                totalDikerjakan={Number(summary.totalDikerjakan ?? 0)}
                persenBenar={
                  typeof summary.persenBenar === 'number' ? summary.persenBenar : null
                }
                kolomTersedia={Number(summary.kolomTersedia ?? 0)}
                kolomDikerjakan={Number(summary.kolomDikerjakan ?? 0)}
                tempoDetik={typeof summary.tempoDetik === 'number' ? summary.tempoDetik : null}
              />
            </section>
          )}

          {isKraepelinGrid && (
            <section className="mt-6">
              <KraepelinGridProfile
                segmen={(Array.isArray(summary.segmen) ? summary.segmen : []) as TitikSegmen[]}
                jumlahSoal={Number(summary.jumlahSoal ?? 0)}
                dikerjakan={Number(summary.dikerjakan ?? 0)}
                benar={Number(summary.benar ?? 0)}
                salah={Number(summary.salah ?? 0)}
                akurasi={Number(summary.akurasi ?? 0)}
                belumDijawab={Number(summary.belumDijawab ?? 0)}
                jumlahPindah={Number(summary.jumlahPindah ?? 0)}
                soalTerakhir={Number(summary.soalTerakhir ?? 0)}
                skorKecepatan={
                  typeof summary.skorKecepatan === 'number' ? summary.skorKecepatan : null
                }
                skorKetelitian={
                  typeof summary.skorKetelitian === 'number' ? summary.skorKetelitian : null
                }
                skorNol={Number(summary.skorNol ?? 0)}
                penandaSeharusnya={
                  typeof summary.penandaSeharusnya === 'number' ? summary.penandaSeharusnya : null
                }
                selisihPindah={Number(summary.selisihPindah ?? 0)}
                totalSalah={Number(summary.totalSalah ?? 0)}
                normaNama={typeof summary.normaNama === 'string' ? summary.normaNama : null}
                normaVersi={typeof summary.normaVersi === 'number' ? summary.normaVersi : null}
              />
            </section>
          )}

          {isCfit && (
            <section className="mt-6">
              <CfitProfile
                iq={typeof summary.iq === 'number' ? summary.iq : null}
                iqTeks={typeof summary.iqTeks === 'string' ? summary.iqTeks : null}
                iqBerupaBatas={summary.iqBerupaBatas === true}
                benar={Number(summary.benar ?? 0)}
                salah={Number(summary.salah ?? 0)}
                kosong={Number(summary.kosong ?? 0)}
                jumlahSoal={Number(summary.jumlahSoal ?? 0)}
                dapatDinilai={Number(summary.dapatDinilai ?? 0)}
                bagian={(Array.isArray(summary.bagian) ? summary.bagian : []) as BagianCfit[]}
                soalTanpaKunci={Number(summary.soalTanpaKunci ?? 0)}
                soalKunciGanda={Number(summary.soalKunciGanda ?? 0)}
                normaNama={typeof summary.normaNama === 'string' ? summary.normaNama : null}
                normaVersi={typeof summary.normaVersi === 'number' ? summary.normaVersi : null}
              />
            </section>
          )}

          {isDisc && selves.length > 0 && (
            <section className="mt-6">
              <DiscProfileCards profiles={selves} />
            </section>
          )}

          {typeof summary.deskripsiKepribadian === 'string' && (
            <section className="mt-4 rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Deskripsi kepribadian
              </h2>
              <p className="text-[15px] leading-relaxed text-slate-800">
                {summary.deskripsiKepribadian}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Diambil dari profil Line − (Mirror Perceived Self), sesuai lembar kerja HRD.
              </p>
            </section>
          )}

          {/* ---------- B · RINCIAN ---------- */}
          {isDisc && (
          <Section title="Rincian skor" subtitle="Susunannya mengikuti lembar kerja: tally, lalu skor standar.">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4 text-left">Dimensi</th>
                    {LINES.map((l) => (
                      <th key={l.set} className="px-3 py-2 text-center" colSpan={2}>
                        Line {l.short} <span className="normal-case text-slate-400">({l.label})</span>
                      </th>
                    ))}
                  </tr>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                    <th />
                    {LINES.map((l) => (
                      <Fragment key={l.set}>
                        <th className="px-3 py-1 text-right font-normal">Tally</th>
                        <th className="px-3 py-1 text-right font-normal">Skor standar</th>
                      </Fragment>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DIMENSIONS.map((dim) => (
                    <tr key={dim} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-4 font-mono text-base font-semibold">{dim}</td>
                      {LINES.map((l) => {
                        const s = scoreAt(dim, l.set);
                        return (
                          <Fragment key={`${dim}-${l.set}`}>
                            <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                              {s ? s.rawScore.toLocaleString('id-ID') : '—'}
                            </td>
                            <td className="px-3 py-2 text-right font-medium tabular-nums">
                              {signedNumber(s?.normedScore)}
                            </td>
                          </Fragment>
                        );
                      })}
                    </tr>
                  ))}
                  {stars && (
                    <tr className="text-slate-500">
                      <td className="py-2 pr-4 font-mono text-base font-semibold">*</td>
                      <td className="px-3 py-2 text-right tabular-nums">{stars.paling ?? 0}</td>
                      <td className="px-3 py-2" />
                      <td className="px-3 py-2 text-right tabular-nums">{stars.kurang ?? 0}</td>
                      <td className="px-3 py-2" />
                      <td className="px-3 py-2" />
                      <td className="px-3 py-2" />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Baris <span className="font-mono">*</span> adalah pilihan yang jatuh pada pernyataan
              tanpa nilai. Tally D + I + S + C + * seharusnya sama dengan jumlah blok yang dijawab.
              {result.normTable && (
                <> Skor standar memakai norma {result.normTable.name} v{result.normTable.version}.</>
              )}
            </p>
          </Section>
          )}

          <Section
            title={
              isBelbin
                ? 'Pembagian poin tiap soal'
                : isPapi
                  ? 'Pilihan tiap soal'
                  : isCfit
                    ? 'Jawaban tiap soal beserta gambarnya'
                    : 'Kontribusi tiap blok'
            }
            subtitle={
              isBelbin
                ? 'Poin yang diberikan kandidat, dan peran mana yang bertambah.'
                : isPapi
                  ? 'Pernyataan yang dipilih kandidat, dan faktor mana yang bertambah satu poin.'
                  : isCfit
                    ? 'Soal mana yang salah, beserta kuncinya. Tekan gambarnya untuk membukanya.'
                    : 'Apa yang dipilih kandidat di tiap blok, dan menambah nilai ke dimensi mana.'
            }
            collapsed
          >
            <div className="overflow-x-auto">
              {isCfit ? (
                /**
                 * Gambarnya ikut ditampilkan, dan itu bukan hiasan: tanpa gambar,
                 * satu-satunya yang bisa dibaca HRD adalah "soal 23 dijawab c" —
                 * dan itu tidak bisa ditelusuri siapa pun. Hasil yang tidak bisa
                 * diperiksa hanya bisa dipercaya atau tidak dipercaya.
                 *
                 * Sumbernya route ber-otentikasi HRD, bukan public/ — kunci CFIT
                 * dulu tertulis pada nama berkasnya, dan berkasnya terbit ke
                 * internet.
                 */
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Soal</th>
                      <th className="py-2 pr-3">Gambar</th>
                      <th className="py-2 pr-3">Dijawab</th>
                      <th className="py-2 pr-3">Kunci</th>
                      <th className="py-2 text-right">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempt.responses.map((r) => {
                      const pilihan = (r.answer as { pilihan?: string | null })?.pilihan ?? null;
                      const kunci = r.testItem.options
                        .filter((o) => o.weight > 0)
                        .map((o) => o.optionKey);
                      const benar = pilihan !== null && kunci.includes(pilihan);
                      const bagian = (r.testItem.payload as { bagian?: number } | null)?.bagian;
                      return (
                        <tr
                          key={r.id}
                          className="border-b border-slate-100 align-middle last:border-0"
                        >
                          <td className="py-2 pr-3 tabular-nums text-slate-500">
                            {r.itemNumber}
                            {bagian && (
                              <span className="ml-1 text-[10px] text-slate-400">b{bagian}</span>
                            )}
                          </td>
                          <td className="py-2 pr-3">
                            <a
                              href={`/api/hrd/cfit/gambar/${r.itemNumber}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`/api/hrd/cfit/gambar/${r.itemNumber}`}
                                alt={`Soal ${r.itemNumber}`}
                                className="h-12 w-auto max-w-[220px] rounded border border-slate-200 object-contain"
                                loading="lazy"
                              />
                            </a>
                          </td>
                          <td className="py-2 pr-3 font-mono">
                            {pilihan ? (
                              pilihan.toLowerCase()
                            ) : (
                              <span className="text-slate-400">— kosong —</span>
                            )}
                          </td>
                          <td className="py-2 pr-3 font-mono text-slate-500">
                            {kunci.length === 0
                              ? '—'
                              : kunci.map((k) => k.toLowerCase()).join(' atau ')}
                          </td>
                          <td className="py-2 text-right">
                            {pilihan === null ? (
                              <span className="text-slate-400">—</span>
                            ) : benar ? (
                              <span className="rounded bg-brand-100 px-1.5 py-0.5 text-xs font-medium text-brand-700">
                                +1
                              </span>
                            ) : (
                              <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-700">
                                0
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : isPapi ? (
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Soal</th>
                      <th className="py-2 pr-3">Pernyataan yang dipilih</th>
                      <th className="py-2 pr-3">Faktor</th>
                      <th className="py-2 text-right">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempt.responses.map((r) => {
                      const choice = (r.answer as { choice?: string | null })?.choice ?? null;
                      const option = r.testItem.options.find((o) => o.optionKey === choice);
                      return (
                        <tr key={r.id} className="border-b border-slate-100 align-top last:border-0">
                          <td className="py-2 pr-3 tabular-nums text-slate-500">{r.itemNumber}</td>
                          <td className="py-2 pr-3">
                            {option ? (
                              <>
                                <span className="font-mono text-xs text-slate-400">
                                  {option.optionKey}
                                </span>{' '}
                                {option.statement}
                              </>
                            ) : (
                              <span className="text-slate-400">— tidak dipilih —</span>
                            )}
                          </td>
                          <td className="py-2 pr-3 font-mono text-xs text-slate-500">
                            {option?.dimension ?? '—'}
                          </td>
                          <td className="py-2 text-right font-medium tabular-nums">
                            {option ? '+1' : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : isBelbin ? (
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Soal</th>
                      <th className="py-2 pr-3">Pernyataan yang diberi poin</th>
                      <th className="py-2 pr-3">Peran</th>
                      <th className="py-2 text-right">Poin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempt.responses.map((r) => {
                      const allocations =
                        (r.answer as { allocations?: Record<string, number> })?.allocations ?? {};
                      const rows = Object.entries(allocations)
                        .filter(([, v]) => v > 0)
                        .map(([key, points]) => ({
                          points,
                          option: r.testItem.options.find((o) => o.optionKey === key),
                        }));
                      const total = rows.reduce((a, b) => a + b.points, 0);

                      if (rows.length === 0) {
                        return (
                          <tr key={r.id} className="border-b border-slate-100 last:border-0">
                            <td className="py-2 pr-3 tabular-nums text-slate-500">{r.itemNumber}</td>
                            <td colSpan={3} className="py-2 text-slate-400">
                              — tidak ada poin diberikan —
                            </td>
                          </tr>
                        );
                      }

                      return rows.map((row, i) => (
                        <tr
                          key={`${r.id}-${row.option?.optionKey ?? i}`}
                          className={`align-top ${
                            i === rows.length - 1 ? 'border-b border-slate-100' : ''
                          }`}
                        >
                          <td className="py-2 pr-3 tabular-nums text-slate-500">
                            {i === 0 && (
                              <>
                                {r.itemNumber}
                                {total !== 10 && (
                                  <span
                                    className="ml-1 rounded bg-amber-100 px-1 text-[10px] text-amber-800"
                                    title={`Total soal ini ${total} poin, seharusnya 10`}
                                  >
                                    {total}
                                  </span>
                                )}
                              </>
                            )}
                          </td>
                          <td className="py-2 pr-3">{row.option?.statement ?? '—'}</td>
                          <td className="py-2 pr-3 font-mono text-xs text-slate-500">
                            {row.option?.dimension ?? '—'}
                          </td>
                          <td className="py-2 text-right font-medium tabular-nums">{row.points}</td>
                        </tr>
                      ));
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Blok</th>
                      <th className="py-2 pr-3">Dipilih “Paling”</th>
                      <th className="py-2 pr-3 text-center">Nilai</th>
                      <th className="py-2 pr-3">Dipilih “Kurang”</th>
                      <th className="py-2 text-center">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempt.responses.map((r) => {
                      const answer = r.answer as { most?: string | null; least?: string | null };
                      const most = r.testItem.options.find((o) => o.optionKey === answer.most);
                      const least = r.testItem.options.find((o) => o.optionKey === answer.least);

                      return (
                        <tr key={r.id} className="border-b border-slate-100 align-top last:border-0">
                          <td className="py-2 pr-3 tabular-nums text-slate-500">{r.itemNumber}</td>
                          <Pick option={most} scoreSet="GRAPH_I" />
                          <Pick option={least} scoreSet="GRAPH_II" />
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </Section>

          <Section
            title="Audit trail perhitungan"
            subtitle={`${steps.length} langkah, dari jawaban mentah sampai hasil akhir.`}
            collapsed
          >
            <ol className="space-y-3">
              {steps.map((s) => (
                <li key={s.step} className="rounded border border-slate-200 p-3">
                  <p className="text-sm font-medium">
                    {s.step}. {s.label}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{s.description}</p>
                  {s.formula && (
                    <p className="mt-1 rounded bg-slate-50 px-2 py-1 font-mono text-xs text-slate-600">
                      {s.formula}
                    </p>
                  )}
                  {s.notes && s.notes.length > 0 && (
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-amber-700">
                      {s.notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  )}
                  {(s.input !== undefined || s.output !== undefined) && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs text-slate-500">
                        Angka pada langkah ini
                      </summary>
                      <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2 text-xs leading-relaxed">
{JSON.stringify(s.output ?? s.input, null, 2)}
                      </pre>
                    </details>
                  )}
                </li>
              ))}
            </ol>
          </Section>
        </>
      )}

      {/* ---------- C · JAWABAN ASLI ---------- */}
      <Section
        title="Jawaban asli kandidat"
        subtitle={`${attempt.responses.length} ${isDisc ? 'blok' : 'soal'} tersimpan, urut sesuai nomor soal.`}
        collapsed
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-3">{isDisc ? 'Blok' : 'Soal'}</th>
                {isBelbin && (
                  <th className="py-2 pr-3" colSpan={2}>
                    Poin yang tersimpan
                  </th>
                )}
                {(isPapi || isCfit) && (
                  <th className="py-2 pr-3" colSpan={2}>
                    Pilihan yang tersimpan
                  </th>
                )}
                {isDisc && (
                  <>
                    <th className="py-2 pr-3">Paling</th>
                    <th className="py-2 pr-3">Kurang</th>
                  </>
                )}
                <th className="py-2">Waktu jawab</th>
              </tr>
            </thead>
            <tbody>
              {attempt.responses.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    Tidak ada jawaban tersimpan.
                  </td>
                </tr>
              )}
              {isBelbin &&
                attempt.responses.map((r) => {
                  const allocations =
                    (r.answer as { allocations?: Record<string, number> })?.allocations ?? {};
                  const entries = Object.entries(allocations).filter(([, v]) => v > 0);
                  return (
                    <tr key={r.id} className="border-b border-slate-100 align-top last:border-0">
                      <td className="py-2 pr-3 tabular-nums text-slate-500">{r.itemNumber}</td>
                      <td className="py-2 pr-3 font-mono text-xs" colSpan={2}>
                        {entries.length === 0 ? (
                          <span className="text-slate-400">— kosong —</span>
                        ) : (
                          entries.map(([k, v]) => `${k}=${v}`).join('  ')
                        )}
                      </td>
                      <td className="py-2 text-xs text-slate-500">
                        {formatDateTime(r.answeredAt, true)}
                        {r.isLate && (
                          <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-red-700">
                            setelah waktu habis
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              {isCfit &&
                attempt.responses.map((r) => {
                  const pilihan = (r.answer as { pilihan?: string | null })?.pilihan ?? null;
                  return (
                    <tr key={r.id} className="border-b border-slate-100 align-top last:border-0">
                      <td className="py-2 pr-3 tabular-nums text-slate-500">{r.itemNumber}</td>
                      <td className="py-2 pr-3 font-mono" colSpan={2}>
                        {pilihan ? (
                          pilihan.toLowerCase()
                        ) : (
                          <span className="text-slate-400">— tidak dipilih —</span>
                        )}
                      </td>
                      <td className="py-2 text-xs text-slate-500">
                        {formatDateTime(r.answeredAt, true)}
                        {r.isLate && (
                          <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-red-700">
                            setelah waktu habis
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              {isPapi &&
                attempt.responses.map((r) => {
                  const choice = (r.answer as { choice?: string | null })?.choice ?? null;
                  const option = r.testItem.options.find((o) => o.optionKey === choice);
                  return (
                    <tr key={r.id} className="border-b border-slate-100 align-top last:border-0">
                      <td className="py-2 pr-3 tabular-nums text-slate-500">{r.itemNumber}</td>
                      <td className="py-2 pr-3" colSpan={2}>
                        {choice ? (
                          <>
                            <span className="font-mono text-xs text-slate-400">{choice}</span>{' '}
                            {option?.statement ?? '—'}
                          </>
                        ) : (
                          <span className="text-slate-400">— tidak dipilih —</span>
                        )}
                      </td>
                      <td className="py-2 text-xs text-slate-500">
                        {formatDateTime(r.answeredAt, true)}
                        {r.isLate && (
                          <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-red-700">
                            setelah waktu habis
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              {isDisc &&
                attempt.responses.map((r) => {
                const answer = r.answer as { most?: string | null; least?: string | null };
                const text = (key?: string | null) => {
                  if (!key) return <span className="text-slate-400">— tidak dipilih —</span>;
                  const opt = r.testItem.options.find((o) => o.optionKey === key);
                  return (
                    <>
                      <span className="font-mono text-xs text-slate-400">{key}</span>{' '}
                      {opt?.statement ?? '—'}
                    </>
                  );
                };
                return (
                  <tr key={r.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-3 tabular-nums text-slate-500">{r.itemNumber}</td>
                    <td className="py-2 pr-3">{text(answer.most)}</td>
                    <td className="py-2 pr-3">{text(answer.least)}</td>
                    <td className="py-2 text-xs text-slate-500">
                      {formatDateTime(r.answeredAt, true)}
                      {r.isLate && (
                        <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-red-700">
                          setelah waktu habis
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      {/* ---------- RIWAYAT REVIEW ---------- */}
      <Section
        title="Riwayat review"
        subtitle={result.reviewLogs.length === 0 ? 'Belum ada tindakan.' : undefined}
        collapsed={result.reviewLogs.length === 0}
      >
        {result.reviewLogs.length > 0 && (
          <ul className="space-y-2 text-sm">
            {result.reviewLogs.map((log) => (
              <li key={log.id} className="border-b border-slate-100 pb-2 last:border-0">
                <span className="font-medium">{log.reviewer.name}</span>{' '}
                <span className="text-slate-600">{reviewActionLabel[log.action] ?? log.action}</span>{' '}
                <span className="text-xs text-slate-400">{formatDateTime(log.createdAt)}</span>
                {log.note && <p className="text-slate-600">“{log.note}”</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <p className="mt-6 text-xs text-slate-400">
        Perhitungan ke-{result.calculationRun} · formula {result.formulaVersion} · bank soal v
        {result.itemVersion}
        {result.calculatedAt && ` · ${formatDateTime(result.calculatedAt)}`}
      </p>
    </main>
  );
}

const reviewActionLabel: Record<string, string> = {
  CONFIRMED_CORRECT: 'mengonfirmasi hasil benar',
  FLAGGED_FOR_PSYCHOLOGIST: 'menandai untuk review SPV HRD',
  UNFLAGGED: 'mencabut tanda review',
  RECALCULATED: 'menghitung ulang',
  COMMENT: 'menambahkan catatan',
};

/** Bagian halaman yang bisa dilipat, supaya yang penting tidak tenggelam. */
function Section({
  title,
  subtitle,
  collapsed = false,
  children,
}: {
  title: string;
  subtitle?: string;
  collapsed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={!collapsed} className="mt-4 rounded-lg border border-slate-200 bg-white">
      <summary className="cursor-pointer list-none px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-baseline justify-between gap-3">
          <span>
            <span className="text-sm font-semibold">{title}</span>
            {subtitle && <span className="ml-2 text-xs text-slate-500">{subtitle}</span>}
          </span>
          <span className="shrink-0 text-xs text-slate-400">buka / tutup</span>
        </span>
      </summary>
      <div className="border-t border-slate-100 px-5 py-4">{children}</div>
    </details>
  );
}

/** Dua sel: pernyataan yang dipilih + nilai kontribusinya. */
function Pick({
  option,
  scoreSet,
}: {
  option?: { statement: string; dimension: string; scoreSets: string[] } | undefined;
  scoreSet: string;
}) {
  if (!option) {
    return (
      <>
        <td className="py-2 pr-3 text-slate-400">— tidak dipilih —</td>
        <td className="py-2 pr-3 text-center text-slate-400">—</td>
      </>
    );
  }

  const scores = option.scoreSets.length === 0 || option.scoreSets.includes(scoreSet);

  return (
    <>
      <td className="py-2 pr-3">
        {option.statement}{' '}
        <span className="font-mono text-xs text-slate-400">({option.dimension})</span>
      </td>
      <td className="py-2 pr-3 text-center">
        {scores ? (
          <span className="font-medium tabular-nums">+1</span>
        ) : (
          <span
            className="text-slate-400"
            title={`Pernyataan ini bertanda * pada ${scoreSetLabel[scoreSet]} — tidak menghasilkan nilai.`}
          >
            *
          </span>
        )}
      </td>
    </>
  );
}
