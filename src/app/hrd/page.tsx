import Link from 'next/link';
import { AttemptStatus, ResultStatus } from '@prisma/client';
import { LABEL_ALASAN_TIDAK_LOLOS } from '@/lib/alasan-tidak-lolos';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { tahapRekrutmen, type TabLamaran } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { opsiLowongan } from '@/lib/lowongan-pilihan';
import { statusLowongan } from '@/lib/lowongan';
import { daftarDepartemen } from '@/lib/departemen-store';
import { bacaRingkasanKandidat, riwayatLamaran, type Periode } from '@/lib/ringkasan-kandidat';
import { selangLamaran, sesiTesTeknisSaja, tulisDurasi } from '@/lib/durasi-tahap';
import KandidatTable, { type BarisKandidat } from './KandidatTable';
import { PageHeader } from './_ui/StatTile';
import { KELAS_KARTU } from './_ui/Kartu';
import { SaringKandidat } from './_kandidat/SaringKandidat';
import { WaktuTahap } from './_kandidat/WaktuTahap';

export const dynamic = 'force-dynamic';

const BATAS_DAFTAR = 100;

/**
 * Halaman Kandidat (M2b, 24 Oktober 2026 — mockup `Kandidat-Ringkasan`).
 *
 * Saringan → Perlu tindakan → Posisi kandidat sekarang → Keluar dari proses →
 * Waktu per tahap → daftar kandidat dengan "Perjalanan kandidat". Kartu total
 * sepanjang waktu dibuang. Angka "Perlu tindakan" & "Posisi" = fungsi hitung
 * tab & chip Progress rekrutmen (lihat `ringkasan-kandidat.ts`), dan tiap
 * kotak menaut ke tab + chip itu.
 *
 * Halaman ini tetap HANYA MEMANTAU — tidak ada tombol yang mengubah keadaan.
 */
export default async function HrdDashboardPage({
  searchParams,
}: {
  searchParams?: { periode?: string; posisi?: string; departemen?: string };
}) {
  await requireHrd();
  const sekarang = new Date();
  const periode: Periode = searchParams?.periode === '30' || searchParams?.periode === 'TAHUN' ? searchParams.periode : '90';

  const [semuaLowongan, departemen] = await Promise.all([
    prisma.position.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, isActive: true, openAt: true, closeAt: true } }),
    daftarDepartemen(),
  ]);
  const positionId = semuaLowongan.some((l) => l.id === searchParams?.posisi) ? (searchParams?.posisi ?? null) : null;
  const departemenId = !positionId && departemen.some((d) => d.id === searchParams?.departemen) ? (searchParams?.departemen ?? null) : null;

  const [ringkasan, totalSesi, sessions] = await Promise.all([
    bacaRingkasanKandidat({ periode, positionId, departemenId }, sekarang),
    // Ikut saringan lowongan/departemen yang SAMA dengan daftar di bawah (uji Preview
    // 20 November 2026): dulu selalu semua sesi, jadi "100 terbaru dari N" salah
    // begitu saringan aktif.
    prisma.testSession.count({
      where: { simulasi: false, ...(positionId ? { positionId } : departemenId ? { position: { departemenId } } : {}) },
    }),
    /** Simulasi HRD disaring di daftar maupun angkanya (7 September 2026). */
    prisma.testSession.findMany({
      where: {
        simulasi: false,
        ...(positionId ? { positionId } : departemenId ? { position: { departemenId } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: BATAS_DAFTAR,
      include: {
        candidate: true,
        position: { select: { name: true } },
        applications: { select: { id: true }, take: 1 },
        progress: { select: { interviewOutcome: true, offerStatus: true, onboardingStatus: true } },
        attempts: {
          orderBy: { sequence: 'asc' },
          include: {
            testDefinition: { select: { code: true, name: true } },
            result: { select: { id: true, status: true } },
          },
        },
      },
    }),
  ]);

  // "Perjalanan kandidat" — riwayat lamaran tiap sesi di daftar, aturan selang
  // yang SAMA dengan "Waktu per tahap" (`selangLamaran`).
  const riwayat = await riwayatLamaran(sessions.flatMap((s) => s.applications.map((a) => a.id)));
  const jam = (d: Date) =>
    d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' });

  const baris: BarisKandidat[] = sessions.map((s) => {
    const lamaranId = s.applications[0]?.id ?? null;
    // Lowongan tes teknis saja (9i Tahap 10) dibaca dari SESInya, bukan ditebak dari riwayat.
    const h = lamaranId
      ? selangLamaran(riwayat.get(lamaranId) ?? [], sekarang, undefined, {
          tesTeknisSaja: sesiTesTeknisSaja({ alur: s.alur, jumlahTes: s.attempts.length }),
        })
      : null;
    const perjalanan = h
      ? [
          ...h.selang.map((x) => ({
            pada: x.awal.toISOString(),
            teks: `${tabLamaranLabel[x.tahap].text} · ${x.label}: ${jam(x.awal)} → ${jam(x.akhir)}`,
            durasi: tulisDurasi(x.jam, x.pihak),
          })),
          ...h.berjalan.map((x) => ({
            pada: x.awal.toISOString(),
            teks: `${tabLamaranLabel[x.tahap].text} · ${x.label}: sejak ${jam(x.awal)} · belum selesai`,
            durasi: tulisDurasi((sekarang.getTime() - x.awal.getTime()) / 3_600_000, 'KANDIDAT'),
          })),
        ].sort((a, b) => a.pada.localeCompare(b.pada))
      : [];
    return {
      id: s.id,
      nama: s.candidate?.fullName ?? null,
      email: s.candidate?.email ?? s.invitedEmail ?? null,
      telepon: s.candidate?.phone ?? null,
      posisi: s.position?.name ?? s.candidate?.positionApplied ?? null,
      status: s.status,
      hiringDecision: s.hiringDecision,
      tahap: tahapRekrutmen(s),
      perluReview: s.attempts.some((a) => a.result?.status === ResultStatus.CALCULATED),
      skorBermasalah: s.attempts.some(
        (a) => a.result?.status === ResultStatus.PENDING_CALCULATION || a.result?.status === ResultStatus.CALCULATION_FAILED,
      ),
      selesai: s.attempts.filter((a) => a.status !== AttemptStatus.NOT_STARTED && a.status !== AttemptStatus.IN_PROGRESS).length,
      total: s.attempts.length,
      kode: s.attempts.map((a) => a.testDefinition.code),
      terakhirAktif: s.lastAccessAt?.toISOString() ?? null,
      dibuat: s.createdAt.toISOString(),
      mulai: s.startedAt?.toISOString() ?? null,
      tes: s.attempts.map((a) => ({
        kode: a.testDefinition.code,
        nama: a.testDefinition.name,
        status: a.status,
        dikirimPada: a.submittedAt?.toISOString() ?? null,
        hasilId: a.result?.id ?? null,
        hasilStatus: a.result?.status ?? null,
      })),
      perjalanan,
    };
  });

  const q = (tab: TabLamaran, keadaan?: string) => {
    const p = new URLSearchParams();
    if (tab !== 'BELUM_SCREENING') p.set('tab', tab);
    if (keadaan) p.set('keadaan', keadaan);
    if (positionId) p.set('posisi', positionId);
    const s = p.toString();
    return `/hrd/lamaran${s ? `?${s}` : ''}`;
  };
  const t = ringkasan.perluTindakan;
  const kalender = (jamX: number | null) => (jamX === null ? '—' : tulisDurasi(jamX, 'KANDIDAT'));
  const opsi = opsiLowongan(
    semuaLowongan.map((l) => ({
      id: l.id,
      nama: l.name,
      status: statusLowongan({ aktif: l.isActive, openAt: l.openAt, closeAt: l.closeAt }, sekarang),
    })),
    [positionId],
  );

  return (
    <div>
      <PageHeader
        judul="Kandidat"
        keterangan="Pantauan seluruh proses: yang perlu ditindaklanjuti, posisi kandidat sekarang, dan berapa lama tiap tahap berjalan."
      />
      <SaringKandidat lowongan={opsi.map((o) => ({ id: o.id, nama: o.nama }))} departemen={departemen.map((d) => ({ id: d.id, nama: d.nama }))} />
      {departemenId && (
        <p className="mt-2 text-meta text-tinta-redup">
          Saringan departemen tidak ikut ke Progress rekrutmen. Kotak di bawah membuka tab tanpa saringan.
        </p>
      )}

      {/* ---------------- Perlu tindakan ---------------- */}
      <section className="mt-5">
        <h2 className="m-0 text-meta font-medium text-tinta-redup">Perlu tindakan</h2>
        <p className="mt-1 text-meta text-tinta-redup">
          Setiap kotak membuka tab Progress rekrutmen dengan saringan yang sama. Angkanya sama dengan chip di sana.
        </p>
        {/* UX9 (20 November 2026): jumlah yang menunggu dibaca/diputuskan HRD.
            Hitungannya SATU dengan angka di menu Progress rekrutmen
            (`perlu-ditinjau.ts`); menu selalu tanpa saringan, jadi angkanya
            hanya sama selama halaman ini juga tanpa saringan. */}
        <p className="mt-1 text-meta text-tinta">
          <span className="font-semibold tabular-nums">{t.ditinjau.total}</span> perlu ditinjau HRD
          {positionId || departemenId
            ? ' dengan saringan ini (angka di menu Progress rekrutmen menghitung semua lowongan).'
            : ', sama dengan angka di menu Progress rekrutmen.'}
        </p>
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
          <KotakTindakan href={q('BELUM_SCREENING')} judul="Inbox belum disaring" angka={t.inbox.jumlah}
            sub={`tertua ${kalender(t.inbox.tertuaJam)}`} amber={t.inbox.lewat} amberTeks="lebih dari 3 hari kerja" />
          <KotakTindakan href={q('LOLOS_CV', 'SIAP_DITINJAU')} judul="Prescreening perlu ditinjau" angka={t.ditinjau.prescreening}
            sub="jawaban lewat aplikasi sudah masuk" />
          <KotakTindakan href={q('LOLOS_CV', 'MENUNGGU_WA')} judul="Prescreening menunggu jawaban WA" angka={t.wa.jumlah}
            amber={t.wa.lewat} amberTeks="diam lebih dari 3 hari kerja" />
          <KotakTindakan href={q('PSIKOTES', 'SIAP_DITINJAU')} judul="Psikotes perlu ditinjau" angka={t.psikotes.jumlah}
            amber={t.psikotes.lewat} amberTeks="menunggu lebih dari 2 hari kerja"
            sub={t.psikotes.belumMulaiLewat > 0 ? `${t.psikotes.belumMulaiLewat} belum mulai lebih dari 2 hari kerja` : undefined} />
          {/* Alur lama: hanya selama masih ada yang menunggu (angkanya ikut menu). */}
          {t.ditinjau.tesTeknisLama > 0 && (
            <KotakTindakan href={q('TES_TEKNIS')} judul="Tes teknis (alur lama) perlu ditinjau"
              angka={t.ditinjau.tesTeknisLama} />
          )}
          <KotakTindakan href={q('INTERVIEW', 'PERLU_KEPUTUSAN')} judul="Interview menunggu keputusan" angka={t.hasilInterview.jumlah}
            amber={t.hasilInterview.lewat} amberTeks="lebih dari 2 hari kerja" />
          <KotakTindakan href="/hrd/surat" judul="Surat belum terkirim" angka={t.surat} sub="email gagal berangkat" />
          <KotakTindakan href="/hrd/pengaturan-lowongan?tab=lowongan" judul="Pengaturan belum lengkap" angka={t.pengaturan}
            sub="lowongan tanpa template prescreening" />
        </div>
      </section>

      {/* ---------------- Posisi kandidat sekarang ---------------- */}
      <section className={`${KELAS_KARTU} mt-5 p-5`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-meta font-medium text-tinta-redup">Posisi kandidat sekarang</h2>
          <span className="text-meta text-tinta-redup">
            <span className="tabular-nums">{ringkasan.berjalan}</span> berjalan · angka = tab Progress rekrutmen
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {/* Tab "Tes teknis (alur lama)" hanya ada selama masih ada isinya, di
              Progress rekrutmen pun begitu, jadi kotak 0-nya tidak digambar. */}
          {ringkasan.posisi.filter((p) => !(p.tab === 'TES_TEKNIS' && p.jumlah === 0)).map((p) => (
            <Link key={p.tab} href={q(p.tab)} className="rounded-lg border border-zinc-200 p-3 hover:bg-zinc-50">
              <span className="block text-meta text-tinta-redup">{tabLamaranLabel[p.tab].text}</span>
              <span className="block text-judul-modal font-bold tabular-nums text-tinta">{p.jumlah}</span>
              <span className="block text-meta text-tinta-redup">
                {p.tab === 'BERGABUNG' ? 'sepanjang waktu' : p.tertuaJam === null ? '—' : `tertua ${kalender(p.tertuaJam)}`}
              </span>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-meta text-tinta-redup">Baris bawah tiap kotak: kandidat yang paling lama menunggu di tahap itu sekarang.</p>
      </section>

      {/* ---------------- Keluar dari proses ---------------- */}
      <section className={`${KELAS_KARTU} mt-5 p-5`}>
        <h2 className="m-0 text-meta font-medium text-tinta-redup">Keluar dari proses</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          {ringkasan.keluar.map((k) => {
            const maks = Math.max(1, ...k.perTahap.map((x) => x.jumlah));
            return (
              <div key={k.kelompok}>
                <p className="text-isi font-semibold text-tinta">
                  {tabLamaranLabel[k.kelompok].text} <span className="tabular-nums text-tinta-redup">{k.total}</span>
                </p>
                <ul className="mt-1.5 space-y-1">
                  {k.perTahap.length === 0 && <li className="text-meta text-tinta-redup">—</li>}
                  {k.perTahap.map((x) => (
                    <li key={x.tahap ?? 'kosong'} className="text-meta">
                      <div className="flex justify-between gap-2">
                        <span className={x.tahap ? 'text-tinta' : 'text-tinta-redup'}>
                          {x.tahap ? tabLamaranLabel[x.tahap].text : 'tahap tidak tercatat'}
                        </span>
                        <span className="tabular-nums">{x.jumlah}</span>
                      </div>
                      <div className="mt-0.5 h-1.5 rounded-full bg-zinc-100" aria-hidden>
                        <div className="h-full rounded-full bg-zinc-400" style={{ width: `${(x.jumlah / maks) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                {/* Per alasan tidak lolos (26 Oktober 2026) — dari kode dropdown. */}
                {k.perAlasan.length > 0 && (
                  <>
                    <p className="mt-3 text-meta font-medium text-tinta-redup">Alasan</p>
                    <ul className="mt-1 space-y-0.5">
                      {k.perAlasan.map((x) => (
                        <li key={x.alasan} className="flex justify-between gap-2 text-meta">
                          <span className={x.alasan === 'TANPA' ? 'text-tinta-redup' : 'text-tinta'}>
                            {x.alasan === 'TANPA'
                              ? 'alasan tidak tercatat'
                              : x.alasan === 'SESI_DIBATALKAN'
                                ? 'Sesi dibatalkan'
                                : LABEL_ALASAN_TIDAK_LOLOS[x.alasan]}
                          </span>
                          <span className="tabular-nums">{x.jumlah}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {/* E1 (audit 18 November 2026): menolak tawaran dipisah dari
                    mengundurkan diri, masing-masing per alasannya. */}
                {k.rincianMundur.map((r) => (
                  <div key={r.judul}>
                    <p className="mt-3 flex justify-between gap-2 text-meta font-medium text-tinta-redup">
                      <span>{r.judul === 'MENOLAK_TAWARAN' ? 'Menolak tawaran' : 'Mengundurkan diri'}</span>
                      <span className="tabular-nums">{r.jumlah}</span>
                    </p>
                    <ul className="mt-1 space-y-0.5">
                      {r.perAlasan.map((x) => (
                        <li key={x.label ?? 'kosong'} className="flex justify-between gap-2 text-meta">
                          <span className={x.label ? 'text-tinta' : 'text-tinta-redup'}>{x.label ?? 'alasan tidak tercatat'}</span>
                          <span className="tabular-nums">{x.jumlah}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-meta text-tinta-redup">
          Penolakan sebelum 20 Oktober 2026 tidak mencatat tahapnya dan dihitung sebagai “tahap tidak tercatat”.
          {ringkasan.dataUjiDisaring > 0 && ` Data uji/percobaan tidak ikut dihitung (${ringkasan.dataUjiDisaring}).`}
        </p>
      </section>

      <WaktuTahap
        waktu={ringkasan.waktu}
        kaki={
          <>
        <p>
          Lamaran masuk → bergabung:{' '}
          {ringkasan.masukSampaiBergabung.n === 0
            ? 'belum ada yang bergabung dalam periode ini'
            : ringkasan.masukSampaiBergabung.median === null
              ? `data belum cukup (n ${ringkasan.masukSampaiBergabung.n})`
              : `median ${tulisDurasi(ringkasan.masukSampaiBergabung.median, 'KANDIDAT')} (n ${ringkasan.masukSampaiBergabung.n})`}
        </p>
        {positionId && (
          <p>
            Lowongan dibuka → bergabung pertama:{' '}
            {ringkasan.dibukaSampaiBergabungPertama === null ? '—' : tulisDurasi(ringkasan.dibukaSampaiBergabungPertama, 'KANDIDAT')}
          </p>
        )}
        <p>
          Pencatatan jam tiap aksi mulai 23/10/2026 22.19 WIB. Sebelumnya dari perkiraan data lama.
          {ringkasan.tahunTanpaLibur.length > 0 && ` Libur ${ringkasan.tahunTanpaLibur.join(', ')} belum dicatat, jadi hanya akhir pekan yang libur.`}
          {ringkasan.emailTerusanHrd > 0 &&
            ` ${ringkasan.emailTerusanHrd} lamaran beralamat hrd@infarm.co.id (kemungkinan CV terusan). Betulkan email kandidatnya lewat Detail kandidat → Edit.`}
        </p>
          </>
        }
      />

      <KandidatTable baris={baris} totalSesi={totalSesi} batasDaftar={BATAS_DAFTAR} />
    </div>
  );
}

function KotakTindakan({
  href,
  judul,
  angka,
  sub,
  amber = 0,
  amberTeks,
}: {
  href: string;
  judul: string;
  angka: number;
  sub?: string;
  amber?: number;
  amberTeks?: string;
}) {
  return (
    <Link href={href} className={`${KELAS_KARTU} block p-4 hover:bg-zinc-50`}>
      <span className="block text-meta text-tinta-redup">{judul}</span>
      <span className="block text-judul font-bold tabular-nums text-tinta">{angka}</span>
      {amber > 0 && amberTeks && (
        <span className="mt-0.5 block text-meta font-semibold text-amber-800">
          {amber} {amberTeks}
        </span>
      )}
      {sub && <span className="mt-0.5 block text-meta text-tinta-redup">{sub}</span>}
    </Link>
  );
}
