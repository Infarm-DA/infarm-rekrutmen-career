import { Fragment } from 'react';
import { detikDariCatatan, kalimatTerputus, ringkasTerputus } from '@/lib/koneksi-terputus';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import {
  attemptStatusLabel,
  formatDateTime,
  resultStatusLabel,
  signedNumber,
  formatTanggalAngka,
} from '@/lib/labels';
import type { CalculationStep } from '@/lib/scoring/types';
import { TestType, UserRole } from '@prisma/client';
import ReviewActions from './ReviewActions';
import { ProfilHasil } from '../../_ui/ProfilHasil';
import { BagianJawabanHasil } from '../../_ui/jawaban/BagianJawabanHasil';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { Lencana } from '../../_ui/Lencana';
import { sebutanVersi } from '@/lib/norma';
import { daftarTafsir } from '@/lib/tafsir-simpan';
import { pilihTafsirHasil, type IsiTafsir } from '@/lib/tafsir';
import { hitungKering } from '@/lib/scoring/run';
import { bacaDeskripsiKepribadian } from '../../_ui/ProfilHasil';
import { salinanUntukHasil } from '@/lib/hasil-beku';
import { bacaCatatanPerangkat } from '@/lib/perangkat-ganda-simpan';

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
export default async function ResultDetailPage(
  props: {
    params: Promise<{ resultId: string }>;
    searchParams?: Promise<{ banding?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  // Peran dari HASIL GUARD (database), bukan dari JWT — "Hitung ulang" hanya
  // untuk admin sejak H7b (temuan I1); route-nya yang benar-benar menjaga.
  const pengguna = await requireHrd();
  const bolehHitungUlang = pengguna.role === UserRole.ADMIN;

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
  // K05 (17 November 2026): laporan peramban kandidat — jawaban yang tidak sampai
  // ke server. Keterangan untuk HRD; skornya tidak berubah. Tidak pernah ke /u.
  const tidakTerkirim = Math.max(
    0,
    ...(
      await prisma.catatanPengaturan
        .findMany({
          where: { jenis: 'JAWABAN_TIDAK_TERKIRIM', sasaran: `attempt:${result.testAttemptId}` },
          select: { sesudah: true },
        })
        .catch(() => [])
    ).map((c) => Number((c.sesudah as { jumlah?: unknown } | null)?.jumlah) || 0),
  );
  // J1 (audit 18 November 2026): perangkat kandidat menolak salinan jawaban.
  const tanpaCadangan =
    (await prisma.catatanPengaturan
      .count({ where: { jenis: 'CADANGAN_PERANGKAT_DITOLAK', sasaran: `attempt:${result.testAttemptId}` } })
      .catch(() => 0)) > 0;
  // T048: koneksi terputus ≥15 dtk (Kraepelin kotak). Keterangan HRD, skor tetap.
  const terputus = ringkasTerputus(
    (
      await prisma.catatanPengaturan
        .findMany({ where: { jenis: 'KONEKSI_TERPUTUS', sasaran: `attempt:${result.testAttemptId}` }, select: { sesudah: true } })
        .catch(() => [])
    ).map((c) => detikDariCatatan(c.sesudah)),
  );
  // A1 & A7 (uji manual 20 November 2026): gambar CFIT tidak termuat / dikerjakan
  // dari lebih dari satu perangkat. Keterangan HRD, skor tetap.
  const catatanPerangkat = (await bacaCatatanPerangkat([result.testAttemptId])).get(result.testAttemptId);
  // Peringatan engine soal PINDAH Kraepelin sudah tampil di "Perlu
  // diperhatikan" di atas — kotak amber yang mengulangnya di kartu tidak
  // digambar lagi (M3c 6b).
  const adaPeringatanPindah = warnings.some((w) => w.includes('PINDAH'));
  const summary = (result.summary as Record<string, unknown> | null) ?? null;
  const status = resultStatusLabel[result.status];

  /// Hanya DISC yang punya tabel tally + skor standar per line.
  const isDisc = attempt.testDefinition.type === TestType.DISC;

  // Skor dipetakan ke bentuk tabel: baris = dimensi, kolom = line.
  const scoreAt = (dimension: string, scoreSet: string) =>
    result.scores.find((s) => s.dimension === dimension && s.scoreSet === scoreSet) ?? null;

  const stars = (summary?.nonScoringPicks ?? null) as { paling?: number; kurang?: number } | null;

  // Seluruh versi norma test ini — "Hitung ulang" (admin) meminta versinya
  // DIPILIH tegas sejak H7b, tidak lagi selalu memakai yang berlaku. Yang
  // berlaku tetap perlu dikatakan kalau hasil ini memakai versi lain.
  const semuaNorma = await prisma.normTable.findMany({
    where: { testDefinitionId: attempt.testDefinitionId },
    orderBy: [{ version: 'desc' }],
    select: { id: true, name: true, version: true, isActive: true, effectiveFrom: true, createdAt: true },
  });
  const normaBerlaku = semuaNorma.find((n) => n.isActive) ?? null;
  const normaBeda = result.normTable && normaBerlaku && normaBerlaku.id !== result.normTable.id;

  /**
   * Versi TAFSIR (1 November 2026): yang dipakai hasil ini (kosong = versi 1),
   * dan yang berlaku. Kalimat Kraepelin & CFIT dibaca dari versi hasilnya,
   * bukan versi terbaru — pilihan "hanya hasil baru" saat menyimpan tafsir.
   */
  const semuaTafsir = await daftarTafsir(attempt.testDefinitionId);
  const tafsirOf = (id: string | null) => pilihTafsirHasil(semuaTafsir, id);
  const isiTafsir = (id: string | null) => (tafsirOf(id)?.isi ?? null) as IsiTafsir | null;
  const versiTafsir = (id: string | null) => tafsirOf(id)?.versi ?? null;
  /**
   * Untuk KALIMAT VERSI: hasil yang kolom versinya KOSONG (dihitung sebelum
   * tafsir berversi) tidak menyebut versi tafsir sama sekali — barisnya tetap
   * persis seperti sebelum 1 November 2026. Isinya tetap dibaca dari versi 1.
   */
  const sebutTafsir = (id: string | null) => (id ? versiTafsir(id) : null);
  const tafsirBerlaku = semuaTafsir.find((v) => v.aktif) ?? null;
  const tafsirBeda = !!tafsirBerlaku && tafsirOf(result.tafsirVersiId)?.id !== tafsirBerlaku.id;

  /**
   * "Versi saat dihitung" vs "versi terbaru" (pilihan penerapan c): dihitung
   * ulang DI LAYAR dengan norma & tafsir yang berlaku dan rumus hasil ini
   * sendiri — tidak disimpan. Hanya kalau diminta (`?banding=1`): perhitungan
   * itu tidak perlu dijalankan setiap kali halaman dibuka.
   */
  const usang = !!summary && !attempt.testSession.simulasi && (!!normaBeda || tafsirBeda);
  const banding =
    usang && searchParams?.banding === '1'
      ? await hitungKering(attempt.id, {
          formulaVersion: result.formulaVersion || attempt.testDefinition.formulaVersion,
        }).catch((e: unknown) => ({ galat: e instanceof Error ? e.message : 'Perhitungan gagal.' }))
      : null;

  /**
   * Salinan yang DILIHAT USER (21 Oktober 2026). Hasil ke user dibekukan saat
   * dikirim; kalau sesudahnya hasil ini dihitung ulang tanpa "perbarui juga yang
   * sudah dikirim", HRD dan user membaca angka yang berbeda. Keduanya
   * ditampilkan berdampingan — keputusan HRD: user tetap, HRD melihat keduanya.
   * Salinan yang sama (versi norma + putaran hitung) disatukan, nama user-nya
   * disebut semua.
   */
  const salinan = await salinanUntukHasil(result.id);
  const salinanBeda = [
    ...salinan
      .filter((x) => x.bedaDariSekarang)
      .reduce((peta, x) => {
        const kunci = `${x.normTableId ?? '-'}:${x.tafsirVersiId ?? '-'}:${x.calculationRun}`;
        const ada = peta.get(kunci);
        if (ada) ada.user.push(x.resultLink.nama);
        else peta.set(kunci, { ...x, user: [x.resultLink.nama] });
        return peta;
      }, new Map<string, (typeof salinan)[number] & { user: string[] }>())
      .values(),
  ];
  const fmtTgl = (d: Date | null) =>
    d ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(d) : '—';
  /**
   * A1 (audit 18 November 2026): salinan user yang diganti hitung ulang norma
   * ("perbarui juga yang terkirim") — sesudahnya angkanya sama dengan hasil
   * terkini, jadi tanpa baris ini tidak ada jejak bahwa yang dibaca user pernah
   * berubah. Yang terakhir saja yang disebut.
   */
  const diperbarui = salinan
    .filter((s) => s.sumber === 'HITUNG_ULANG' && s.diperbaruiPada)
    .sort((a, b) => b.diperbaruiPada!.getTime() - a.diperbaruiPada!.getTime())[0];
  const pembaruSalinan = diperbarui?.diperbaruiOlehId
    ? await prisma.hrdUser.findUnique({ where: { id: diperbarui.diperbaruiOlehId }, select: { name: true } })
    : null;

  return (
    <div>
      <Link
        href={`/hrd/sessions/${attempt.testSessionId}`}
        className="text-meta text-tinta-redup hover:text-tinta"
      >
        ← {candidate?.fullName ?? 'Kandidat'}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="m-0 font-judul text-judul font-bold text-tinta">
            {candidate?.fullName ?? 'Kandidat'}
            <span className="ml-2 font-sans text-dasar font-normal text-tinta-redup">
              · {sebutanTesHrd(attempt.testDefinition.name, attempt.testDefinition.code)}
            </span>
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-isi">
            <Lencana kelas={status.cls}>
              {status.text}
            </Lencana>
            <span className="text-tinta-redup">
              {attemptStatusLabel[attempt.status]}
              {attempt.submittedAt && ` ${formatDateTime(attempt.submittedAt)}`}
            </span>
          </div>
        </div>
        <ReviewActions
          resultId={result.id}
          status={result.status}
          bolehHitungUlang={bolehHitungUlang}
          simulasi={attempt.testSession.simulasi}
          rumus={result.formulaVersion || attempt.testDefinition.formulaVersion}
          pilihanNorma={semuaNorma.map((n) => ({
            id: n.id,
            sebutan: `${n.name} v${n.version}${n.isActive ? ' · berlaku' : ''}${n.id === result.normTableId ? ' · dipakai hasil ini' : ''}`,
          }))}
        />
      </div>

      <p className="mt-3 text-meta text-tinta-redup">
        {sebutanVersi(result.normTable, sebutTafsir(result.tafsirVersiId))}
        {salinan.length > 0 &&
          ` · dikirim ke ${salinan.length} user${salinanBeda.length > 0 ? ', sebagian melihat versi lain (lihat di bawah)' : ', sama dengan yang dilihat user'}`}
      </p>
      {diperbarui && (
        <p className="mt-1 text-meta text-amber-800">
          Salinan untuk user diperbarui {formatTanggalAngka(diperbarui.diperbaruiPada!)} oleh {pembaruSalinan?.name ?? 'HRD'}.
        </p>
      )}

      {result.errorMessage && (
        <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-isi text-rose-800">
          Perhitungan gagal: {result.errorMessage}
        </p>
      )}

      {terputus && (
        <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-isi text-zinc-700">{kalimatTerputus(terputus)}</p>
      )}
      {catatanPerangkat?.gambarGagal && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">{catatanPerangkat.gambarGagal}</p>
      )}
      {catatanPerangkat?.perangkatGanda && (
        <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-isi text-zinc-700">{catatanPerangkat.perangkatGanda}</p>
      )}

      {tidakTerkirim > 0 && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">
          {tidakTerkirim} jawaban tidak terkirim karena koneksi.
        </p>
      )}
      {tanpaCadangan && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">
          Perangkat kandidat tidak bisa menyimpan cadangan jawaban.
        </p>
      )}

      {warnings.length > 0 && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="mb-1 text-isi font-medium text-amber-900">Perlu diperhatikan</p>
          <ul className="list-disc space-y-1 pl-5 text-isi text-amber-800">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ---------- A · RINGKASAN ---------- */}
      {!summary ? (
        <p className="mt-6 rounded-xl border border-zinc-100 bg-white shadow-kartu p-6 text-center text-isi text-tinta-redup">
          Hasil belum dihitung. Tekan tombol “Hitung skor” di atas.
        </p>
      ) : (
        <>
          {/* Kartu profil beserta grafiknya. Pemetaan summary -> props ada di
              `ProfilHasil`, SATU tempat — jendela tinjauan di Progress
              rekrutmen menggambar yang sama persis dari sana. Kalau pemetaannya
              disalin, dua layar itu pasti menyimpang suatu hari, dan HRD
              melihat angka berbeda untuk kandidat yang sama tanpa cara
              mengetahui mana yang benar. */}
          {salinanBeda.length === 0 ? (
            <section className="mt-6">
              <ProfilHasil
                tes={{
                  jenis: attempt.testDefinition.type,
                  metodeScoring: attempt.testDefinition.scoringMethod,
                  summary,
                  tafsir: isiTafsir(result.tafsirVersiId),
                }}
                peringatanTampil={adaPeringatanPindah}
              />
            </section>
          ) : (
            <section className="mt-6 grid gap-4 xl:grid-cols-2">
              {salinanBeda.map((x) => (
                <div key={x.id} className="min-w-0">
                  <p className="mb-2 text-label font-semibold uppercase tracking-label text-soil">
                    Dilihat user — {x.user.join(', ')}
                  </p>
                  <p className="mb-2 text-meta text-tinta-redup">
                    {sebutanVersi(x.normTable, sebutTafsir(x.tafsirVersiId))} · dikirim {fmtTgl(x.resultLink.lastSentAt ?? x.dibekukanPada)}
                  </p>
                  <ProfilHasil
                    tes={{
                      jenis: attempt.testDefinition.type,
                      metodeScoring: attempt.testDefinition.scoringMethod,
                      summary: x.summary ?? {},
                      tafsir: isiTafsir(x.tafsirVersiId),
                    }}
                  />
                </div>
              ))}
              <div className="min-w-0">
                <p className="mb-2 text-label font-semibold uppercase tracking-label text-soil">Sekarang</p>
                <p className="mb-2 text-meta text-tinta-redup">
                  {sebutanVersi(result.normTable, sebutTafsir(result.tafsirVersiId))} · dihitung {fmtTgl(result.calculatedAt)}
                </p>
                <ProfilHasil
                  tes={{
                    jenis: attempt.testDefinition.type,
                    metodeScoring: attempt.testDefinition.scoringMethod,
                    summary,
                    tafsir: isiTafsir(result.tafsirVersiId),
                  }}
                  peringatanTampil={adaPeringatanPindah}
                />
              </div>
            </section>
          )}

          {usang && (
            <section className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-baca text-isi text-tinta">
                  Hasil ini dihitung dengan {normaBeda ? `norma versi ${result.normTable!.version}` : 'norma yang berlaku'}
                  {tafsirBeda ? ` dan tafsir versi ${versiTafsir(result.tafsirVersiId) ?? '—'}` : ''}. Yang berlaku sekarang{' '}
                  {normaBeda ? `norma versi ${normaBerlaku!.version}` : ''}
                  {normaBeda && tafsirBeda ? ' dan ' : ''}
                  {tafsirBeda ? `tafsir versi ${tafsirBerlaku!.versi}` : ''}. Yang tampil di atas tetap versi saat dihitung.
                </p>
                <Link
                  href={banding ? `/hrd/results/${result.id}` : `/hrd/results/${result.id}?banding=1`}
                  scroll={false}
                  className="shrink-0 rounded-[10px] border border-zinc-300 bg-white px-3 py-1.5 text-isi font-semibold text-tinta hover:bg-zinc-100"
                >
                  {banding ? 'Tutup perbandingan' : 'Bandingkan dengan versi terbaru'}
                </Link>
              </div>
              {banding && 'galat' in banding && (
                <p className="mt-3 text-isi text-rose-700">Versi terbaru gagal dihitung: {banding.galat}</p>
              )}
              {banding && !('galat' in banding) && (
                <div className="mt-4 grid gap-4 xl:grid-cols-2">
                  {[
                    {
                      judul: 'Versi saat dihitung',
                      ket: `${sebutanVersi(result.normTable, sebutTafsir(result.tafsirVersiId))} · tersimpan`,
                      summary: summary as unknown,
                      tafsir: isiTafsir(result.tafsirVersiId),
                    },
                    {
                      judul: 'Versi terbaru',
                      ket: `${sebutanVersi(normaBerlaku ? { ...normaBerlaku } : null, tafsirBerlaku?.versi ?? null)} · dihitung di layar ini, TIDAK disimpan`,
                      summary: banding.summary as unknown,
                      tafsir: (banding.tafsir ?? isiTafsir(tafsirBerlaku?.id ?? null)) as IsiTafsir | null,
                    },
                  ].map((k) => (
                    <div key={k.judul} className="min-w-0">
                      <p className="mb-1 text-label font-semibold uppercase tracking-label text-soil">{k.judul}</p>
                      <p className="mb-2 text-meta text-tinta-redup">{k.ket}</p>
                      <ProfilHasil
                        tes={{
                          jenis: attempt.testDefinition.type,
                          metodeScoring: attempt.testDefinition.scoringMethod,
                          summary: k.summary,
                          tafsir: k.tafsir,
                        }}
                      />
                      {bacaDeskripsiKepribadian(k.summary) && (
                        <p className="mt-3 rounded-xl border border-zinc-100 bg-white p-4 text-isi leading-relaxed text-tinta shadow-kartu">
                          {bacaDeskripsiKepribadian(k.summary)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {banding && !('galat' in banding) && (
                <p className="mt-3 text-meta text-tinta-redup">
                  Admin bisa menyimpan angka terbaru lewat &quot;Hitung ulang&quot; di atas atau di halaman Norma
                  &amp; tafsir. Yang sudah dikirim ke user tidak berubah.
                </p>
              )}
            </section>
          )}

          {typeof summary.deskripsiKepribadian === 'string' && (
            <section className="mt-4 rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
              <h2 className="mb-2 text-label font-semibold uppercase tracking-label text-soil">
                Deskripsi kepribadian
              </h2>
              <p className="text-[15px] leading-relaxed text-tinta">
                {summary.deskripsiKepribadian}
              </p>
              <p className="mt-2 text-meta text-tinta-redup">
                Diambil dari profil Line − (Mirror Perceived Self), sesuai lembar kerja HRD.
              </p>
            </section>
          )}

          {/* ---------- B · RINCIAN ---------- */}
          {isDisc && (
          <Section title="Rincian skor" subtitle="Susunannya mengikuti lembar kerja: tally, lalu skor standar.">
            <div className="overflow-x-auto">
              <table className="w-full text-isi">
                <thead>
                  <tr className="border-b border-zinc-200 text-label font-semibold uppercase tracking-kolom text-tinta-redup">
                    <th className="py-2 pr-4 text-left">Dimensi</th>
                    {LINES.map((l) => (
                      <th key={l.set} className="px-3 py-2 text-center" colSpan={2}>
                        Line {l.short} <span className="normal-case text-zinc-400">({l.label})</span>
                      </th>
                    ))}
                  </tr>
                  <tr className="border-b border-zinc-200 text-label font-semibold uppercase tracking-kolom text-tinta-redup">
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
                    <tr key={dim} className="border-b border-zinc-100 last:border-0">
                      <td className="py-2 pr-4 font-mono text-dasar font-semibold">{dim}</td>
                      {LINES.map((l) => {
                        const s = scoreAt(dim, l.set);
                        return (
                          <Fragment key={`${dim}-${l.set}`}>
                            <td className="px-3 py-2 text-right tabular-nums text-zinc-600">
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
                    <tr className="text-tinta-redup">
                      <td className="py-2 pr-4 font-mono text-dasar font-semibold">*</td>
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

            <p className="mt-3 text-meta text-tinta-redup">
              Baris <span className="font-mono">*</span> adalah pilihan yang jatuh pada pernyataan
              tanpa nilai. Tally D + I + S + C + * seharusnya sama dengan jumlah blok yang dijawab.
              {result.normTable && (
                <> Skor standar memakai norma {result.normTable.name} v{result.normTable.version}.</>
              )}
            </p>
          </Section>
          )}

          {/* Jawaban per soal (M4): SATU komponen dengan jendela Tinjau hasil. Menggantikan
              tabel kontribusi per soal dan salinan aturan benar/salah CFIT yang dulu di sini. */}
          <Section title="Jawaban kandidat" subtitle="Soal dan jawaban mentah, dengan status tiap soal dari fungsi skor aplikasi.">
            <BagianJawabanHasil
              resultId={result.id}
              summary={summary}
              versiNorma={sebutanVersi(result.normTable, sebutTafsir(result.tafsirVersiId))}
              kraepelinKotak={attempt.testDefinition.scoringMethod === "KRAEPELIN_GRID_ACCURACY"}
            />
          </Section>

          <Section
            title="Audit trail perhitungan"
            subtitle={`${steps.length} langkah, dari jawaban mentah sampai hasil akhir.`}
            collapsed
          >
            <ol className="space-y-3">
              {steps.map((s) => (
                <li key={s.step} className="rounded-lg border border-zinc-200 p-3">
                  <p className="text-isi font-medium">
                    {s.step}. {s.label}
                  </p>
                  <p className="mt-0.5 text-isi leading-relaxed text-zinc-600">{s.description}</p>
                  {s.formula && (
                    <p className="mt-1 rounded-lg bg-zinc-50 px-2 py-1 font-mono text-meta text-zinc-600">
                      {s.formula}
                    </p>
                  )}
                  {s.notes && s.notes.length > 0 && (
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-meta text-amber-700">
                      {s.notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  )}
                  {(s.input !== undefined || s.output !== undefined) && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-meta text-tinta-redup">
                        Angka pada langkah ini
                      </summary>
                      <pre className="mt-1 overflow-x-auto rounded-lg bg-zinc-50 p-2 text-meta leading-relaxed">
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

      {/* ---------- C · JAWABAN ASLI: pindah ke "Jawaban kandidat" di atas (M4) ---------- */}

      {/* ---------- RIWAYAT REVIEW ---------- */}
      <Section
        title="Riwayat tindakan"
        subtitle={result.reviewLogs.length === 0 ? 'Belum ada tindakan.' : undefined}
        collapsed={result.reviewLogs.length === 0}
      >
        {result.reviewLogs.length > 0 && (
          <ul className="space-y-2 text-isi">
            {result.reviewLogs.map((log) => (
              <li key={log.id} className="border-b border-zinc-100 pb-2 last:border-0">
                <span className="font-medium">{log.reviewer.name}</span>{' '}
                <span className="text-zinc-600">{reviewActionLabel[log.action] ?? log.action}</span>{' '}
                <span className="text-meta text-tinta-redup">{formatDateTime(log.createdAt)}</span>
                {log.note && <p className="text-zinc-600">“{log.note}”</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <p className="mt-6 max-w-baca text-meta text-tinta-redup">
        Perhitungan ke-{result.calculationRun} · formula {result.formulaVersion} · bank soal v
        {result.itemVersion}
        {result.calculatedAt && ` · ${formatDateTime(result.calculatedAt)}`}
      </p>
    </div>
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
    <details open={!collapsed} className="mt-4 rounded-xl border border-zinc-100 bg-white shadow-kartu">
      <summary className="cursor-pointer list-none px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-baseline justify-between gap-3">
          <span>
            <span className="text-isi font-semibold">{title}</span>
            {subtitle && <span className="ml-2 text-meta text-tinta-redup">{subtitle}</span>}
          </span>
          <span className="shrink-0 text-meta text-tinta-redup">buka / tutup</span>
        </span>
      </summary>
      <div className="border-t border-zinc-100 px-5 py-4">{children}</div>
    </details>
  );
}
