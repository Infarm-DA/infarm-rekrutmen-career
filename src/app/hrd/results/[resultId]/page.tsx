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
import { TestType, UserRole } from '@prisma/client';
import ReviewActions from './ReviewActions';
import { ProfilHasil } from '../../_ui/ProfilHasil';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { Lencana } from '../../_ui/Lencana';
import { sebutanVersi } from '@/lib/norma';
import { daftarTafsir } from '@/lib/tafsir-simpan';
import { pilihTafsirHasil, type IsiTafsir } from '@/lib/tafsir';
import { hitungKering } from '@/lib/scoring/run';
import { bacaDeskripsiKepribadian } from '../../_ui/ProfilHasil';
import { salinanUntukHasil } from '@/lib/hasil-beku';
import { bacaJawaban as bacaJawabanCfit } from '@/lib/scoring/cfit';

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
export default async function ResultDetailPage({
  params,
  searchParams,
}: {
  params: { resultId: string };
  searchParams?: { banding?: string };
}) {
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
  const summary = (result.summary as Record<string, unknown> | null) ?? null;
  const status = resultStatusLabel[result.status];

  const isBelbin = attempt.testDefinition.type === TestType.BELBIN;
  const isPapi = attempt.testDefinition.type === TestType.PAPI_KOSTICK;
  /// Hanya DISC yang punya tabel tally + skor standar per line.
  const isDisc = attempt.testDefinition.type === TestType.DISC;
  const isCfit = attempt.testDefinition.type === TestType.CFIT;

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
            sebutan: `${n.name} v${n.version}${n.isActive ? ' — berlaku' : ''}${n.id === result.normTableId ? ' — dipakai hasil ini' : ''}`,
          }))}
        />
      </div>

      <p className="mt-3 text-meta text-tinta-redup">
        {sebutanVersi(result.normTable, sebutTafsir(result.tafsirVersiId))}
        {salinan.length > 0 &&
          ` · dikirim ke ${salinan.length} user${salinanBeda.length > 0 ? ' — sebagian melihat versi lain (lihat di bawah)' : ', sama dengan yang dilihat user'}`}
      </p>

      {normaBeda && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
          Hasil ini dihitung dengan norma {result.normTable!.name} versi {result.normTable!.version}. Norma yang
          berlaku sekarang versi {normaBerlaku!.version}. &quot;Hitung ulang&quot; (hanya admin) meminta versi norma
          dipilih tegas dan memakai rumus hasil ini sendiri; angka sebelumnya tetap tercatat di riwayat, dan yang
          sudah dikirim ke user tidak berubah.
        </p>
      )}

      {result.errorMessage && (
        <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-isi text-rose-800">
          Perhitungan gagal: {result.errorMessage}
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
                />
              </div>
            </section>
          )}

          {usang && (
            <section className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-baca text-isi text-tinta">
                  Hasil ini dihitung dengan {normaBeda ? `norma versi ${result.normTable!.version}` : 'norma yang berlaku'}
                  {tafsirBeda ? ` dan tafsir versi ${versiTafsir(result.tafsirVersiId) ?? '—'}` : ''}; yang berlaku sekarang{' '}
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
                  Menyimpan angka terbaru ke hasil ini dilakukan admin lewat &quot;Hitung ulang&quot; di atas, atau lewat
                  hitung ulang rentang di halaman Norma &amp; tafsir. Yang sudah dikirim ke user tidak berubah.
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
                <table className="w-full text-isi">
                  <thead className="border-b border-zinc-200 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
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
                      /**
                       * Dua bentuk jawaban, dan keduanya harus terbaca: satu
                       * huruf (sebelum 2 September 2026) dan daftar huruf.
                       */
                      const isi = (r.answer as { pilihan?: string | string[] | null })?.pilihan;
                      const pilihan =
                        isi === null || isi === undefined ? [] : Array.isArray(isi) ? isi : [isi];
                      const kunci = r.testItem.options
                        .filter((o) => o.weight > 0)
                        .map((o) => o.optionKey);
                      /**
                       * SAMA PERSIS dengan kuncinya — sama seperti `scoreCfit()`.
                       * Soal berkunci dua yang dijawab satu huruf dihitung salah
                       * (aturan HRD, 2 September 2026).
                       *
                       * Aturannya memang ditulis dua kali: di engine dan di sini.
                       * Kalau keduanya menyimpang, tabel ini menampilkan +1 untuk
                       * soal yang engine hitung 0 — dan yang membacanya tidak
                       * punya cara tahu mana yang benar. Ubah keduanya bersamaan.
                       */
                      const benar =
                        pilihan.length > 0 &&
                        pilihan.length === kunci.length &&
                        pilihan.every((h) => kunci.includes(h));
                      const bagian = (r.testItem.payload as { bagian?: number } | null)?.bagian;
                      return (
                        <tr
                          key={r.id}
                          className="border-b border-zinc-100 align-middle last:border-0"
                        >
                          <td className="py-2 pr-3 tabular-nums text-tinta-redup">
                            {r.itemNumber}
                            {bagian && (
                              <span className="ml-1 text-label text-tinta-redup">b{bagian}</span>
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
                                className="h-12 w-auto max-w-[220px] rounded-lg border border-zinc-200 object-contain"
                                loading="lazy"
                              />
                            </a>
                          </td>
                          <td className="py-2 pr-3 font-mono">
                            {pilihan.length > 0 ? (
                              <>
                                {pilihan.map((h) => h.toLowerCase()).join(' + ')}
                                {/* Jawaban yang kurang dari yang diminta ditandai
                                    di barisnya sendiri: tanpa itu, "b" pada soal
                                    berkunci dua terbaca seperti jawaban yang
                                    salah pilih, padahal ia jawaban yang belum
                                    selesai. */}
                                {kunci.length > 1 && pilihan.length < kunci.length && (
                                  <span className="ml-1 text-label font-sans text-amber-700">
                                    ({pilihan.length} dari {kunci.length})
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-zinc-400">— kosong —</span>
                            )}
                          </td>
                          <td className="py-2 pr-3 font-mono text-tinta-redup">
                            {kunci.length === 0
                              ? '—'
                              : kunci.map((k) => k.toLowerCase()).join(' + ')}
                          </td>
                          <td className="py-2 text-right">
                            {pilihan.length === 0 ? (
                              <span className="text-zinc-400">—</span>
                            ) : benar ? (
                              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-label font-semibold text-brand-800">
                                +1
                              </span>
                            ) : (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-label font-semibold text-rose-700">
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
                <table className="w-full text-isi">
                  <thead className="border-b border-zinc-200 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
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
                        <tr key={r.id} className="border-b border-zinc-100 align-top last:border-0">
                          <td className="py-2 pr-3 tabular-nums text-tinta-redup">{r.itemNumber}</td>
                          <td className="py-2 pr-3">
                            {option ? (
                              <>
                                <span className="font-mono text-meta text-tinta-redup">
                                  {option.optionKey}
                                </span>{' '}
                                {option.statement}
                              </>
                            ) : (
                              <span className="text-zinc-400">— tidak dipilih —</span>
                            )}
                          </td>
                          <td className="py-2 pr-3 font-mono text-meta text-tinta-redup">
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
                <table className="w-full text-isi">
                  <thead className="border-b border-zinc-200 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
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
                          <tr key={r.id} className="border-b border-zinc-100 last:border-0">
                            <td className="py-2 pr-3 tabular-nums text-tinta-redup">{r.itemNumber}</td>
                            <td colSpan={3} className="py-2 text-zinc-400">
                              — tidak ada poin diberikan —
                            </td>
                          </tr>
                        );
                      }

                      return rows.map((row, i) => (
                        <tr
                          key={`${r.id}-${row.option?.optionKey ?? i}`}
                          className={`align-top ${
                            i === rows.length - 1 ? 'border-b border-zinc-100' : ''
                          }`}
                        >
                          <td className="py-2 pr-3 tabular-nums text-tinta-redup">
                            {i === 0 && (
                              <>
                                {r.itemNumber}
                                {total !== 10 && (
                                  <span
                                    className="ml-1 rounded-lg bg-amber-100 px-1 text-label text-amber-800"
                                    title={`Total soal ini ${total} poin, seharusnya 10`}
                                  >
                                    {total}
                                  </span>
                                )}
                              </>
                            )}
                          </td>
                          <td className="py-2 pr-3">{row.option?.statement ?? '—'}</td>
                          <td className="py-2 pr-3 font-mono text-meta text-tinta-redup">
                            {row.option?.dimension ?? '—'}
                          </td>
                          <td className="py-2 text-right font-medium tabular-nums">{row.points}</td>
                        </tr>
                      ));
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-isi">
                  <thead className="border-b border-zinc-200 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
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
                        <tr key={r.id} className="border-b border-zinc-100 align-top last:border-0">
                          <td className="py-2 pr-3 tabular-nums text-tinta-redup">{r.itemNumber}</td>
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

      {/* ---------- C · JAWABAN ASLI ---------- */}
      <Section
        title="Jawaban asli kandidat"
        subtitle={`${attempt.responses.length} ${isDisc ? 'blok' : 'soal'} tersimpan, urut sesuai nomor soal.`}
        collapsed
      >
        <div className="overflow-x-auto">
          <table className="w-full text-isi">
            <thead className="border-b border-zinc-200 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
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
                  <td colSpan={4} className="py-6 text-center text-tinta-redup">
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
                    <tr key={r.id} className="border-b border-zinc-100 align-top last:border-0">
                      <td className="py-2 pr-3 tabular-nums text-tinta-redup">{r.itemNumber}</td>
                      <td className="py-2 pr-3 font-mono text-meta" colSpan={2}>
                        {entries.length === 0 ? (
                          <span className="text-zinc-400">— kosong —</span>
                        ) : (
                          entries.map(([k, v]) => `${k}=${v}`).join('  ')
                        )}
                      </td>
                      <td className="py-2 text-meta text-tinta-redup">
                        {formatDateTime(r.answeredAt, true)}
                        {r.isLate && (
                          <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-label font-semibold text-rose-700">
                            setelah waktu habis
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              {isCfit &&
                attempt.responses.map((r) => {
                  // Dua bentuk tersimpan: "B" (sebelum 2 Sep 2026) dan ["B","E"] (bagian
                  // berkunci ganda). Pembacanya SAMA dengan engine penilaian.
                  const jawaban = bacaJawabanCfit(r.answer);
                  return (
                    <tr key={r.id} className="border-b border-zinc-100 align-top last:border-0">
                      <td className="py-2 pr-3 tabular-nums text-tinta-redup">{r.itemNumber}</td>
                      <td className="py-2 pr-3 font-mono" colSpan={2}>
                        {jawaban === null ? (
                          <span className="text-zinc-400">(tidak terbaca)</span>
                        ) : jawaban.pilihan.length > 0 ? (
                          jawaban.pilihan.map((h) => h.toLowerCase()).join(' + ')
                        ) : (
                          <span className="text-zinc-400">— tidak dipilih —</span>
                        )}
                      </td>
                      <td className="py-2 text-meta text-tinta-redup">
                        {formatDateTime(r.answeredAt, true)}
                        {r.isLate && (
                          <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-label font-semibold text-rose-700">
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
                    <tr key={r.id} className="border-b border-zinc-100 align-top last:border-0">
                      <td className="py-2 pr-3 tabular-nums text-tinta-redup">{r.itemNumber}</td>
                      <td className="py-2 pr-3" colSpan={2}>
                        {choice ? (
                          <>
                            <span className="font-mono text-meta text-tinta-redup">{choice}</span>{' '}
                            {option?.statement ?? '—'}
                          </>
                        ) : (
                          <span className="text-zinc-400">— tidak dipilih —</span>
                        )}
                      </td>
                      <td className="py-2 text-meta text-tinta-redup">
                        {formatDateTime(r.answeredAt, true)}
                        {r.isLate && (
                          <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-label font-semibold text-rose-700">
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
                  if (!key) return <span className="text-zinc-400">— tidak dipilih —</span>;
                  const opt = r.testItem.options.find((o) => o.optionKey === key);
                  return (
                    <>
                      <span className="font-mono text-meta text-tinta-redup">{key}</span>{' '}
                      {opt?.statement ?? '—'}
                    </>
                  );
                };
                return (
                  <tr key={r.id} className="border-b border-zinc-100 last:border-0">
                    <td className="py-2 pr-3 tabular-nums text-tinta-redup">{r.itemNumber}</td>
                    <td className="py-2 pr-3">{text(answer.most)}</td>
                    <td className="py-2 pr-3">{text(answer.least)}</td>
                    <td className="py-2 text-meta text-tinta-redup">
                      {formatDateTime(r.answeredAt, true)}
                      {r.isLate && (
                        <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-label font-semibold text-rose-700">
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
        <td className="py-2 pr-3 text-zinc-400">— tidak dipilih —</td>
        <td className="py-2 pr-3 text-center text-zinc-400">—</td>
      </>
    );
  }

  const scores = option.scoreSets.length === 0 || option.scoreSets.includes(scoreSet);

  return (
    <>
      <td className="py-2 pr-3">
        {option.statement}{' '}
        <span className="font-mono text-meta text-tinta-redup">({option.dimension})</span>
      </td>
      <td className="py-2 pr-3 text-center">
        {scores ? (
          <span className="font-medium tabular-nums">+1</span>
        ) : (
          <span
            className="text-zinc-400"
            title={`Pernyataan ini bertanda * pada ${scoreSetLabel[scoreSet]} — tidak menghasilkan nilai.`}
          >
            *
          </span>
        )}
      </td>
    </>
  );
}
