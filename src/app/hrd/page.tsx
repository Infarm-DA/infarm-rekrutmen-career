import Link from 'next/link';
import { AttemptStatus, ResultStatus, UserRole } from '@prisma/client';
import { LABEL_ALASAN_TIDAK_LOLOS } from '@/lib/alasan-tidak-lolos';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { tahapRekrutmen, type TabLamaran } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { opsiLowongan } from '@/lib/lowongan-pilihan';
import { statusLowongan } from '@/lib/lowongan';
import { daftarDepartemen } from '@/lib/departemen-store';
import { awalPeriode, bacaRingkasanKandidat, riwayatLamaran, type Periode } from '@/lib/ringkasan-kandidat';
import { selangLamaran, sesiTesTeknisSaja, tulisDurasi } from '@/lib/durasi-tahap';
import KandidatTable, { type BarisKandidat } from './KandidatTable';
import { PageHeader } from './_ui/StatTile';
import { BagianHalaman, InfoHalaman, KartuAngka, KELAS_KARTU_HALAMAN } from './_ui/PolaHalaman';
import { SaringKandidat } from './_kandidat/SaringKandidat';
import { WaktuTahap } from './_kandidat/WaktuTahap';
import { Pipeline } from './_kandidat/Pipeline';
import { LamaProses } from './_kandidat/LamaProses';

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
  searchParams?: { periode?: string; posisi?: string; departemen?: string; tampil?: string; tahap?: string; cari?: string; kandidat?: string; uji?: string };
}) {
  // Dua tab (23 November 2026, keputusan pemilik — mockup D-02): Pipeline (bawaan) dan Laporan.
  const laporan = searchParams?.tampil === 'laporan';
  const pengguna = await requireHrd();
  const sekarang = new Date();
  const periode: Periode = searchParams?.periode === '30' || searchParams?.periode === 'TAHUN' || searchParams?.periode === 'SEMUA' ? searchParams.periode : '90';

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

  const whereLamaran = positionId ? { positionId } : departemenId ? { position: { departemenId } } : {};
  const kepalaHalaman = (
    <>
      <PageHeader
        judul="Kandidat"
        keterangan="Pantau seluruh proses rekrutmen: posisi tiap kandidat, yang perlu ditinjau, dan riwayatnya. Halaman ini tidak mengubah apa pun."
        aksi={
          <nav aria-label="Tampilan" className="flex gap-1 rounded-[10px] border border-jendela-garis-kartu bg-white p-1">
            {[
              { kunci: 'pipeline', teks: 'Pipeline', aktif: !laporan },
              { kunci: 'laporan', teks: 'Laporan', aktif: laporan },
            ].map((x) => {
              const q = new URLSearchParams();
              if (positionId) q.set('posisi', positionId);
              if (departemenId) q.set('departemen', departemenId);
              if (x.kunci === 'laporan') {
                q.set('tampil', 'laporan');
                if (searchParams?.periode) q.set('periode', searchParams.periode);
              }
              const s = q.toString();
              return (
                <Link
                  key={x.kunci}
                  href={`/hrd${s ? `?${s}` : ''}`}
                  aria-current={x.aktif ? 'page' : undefined}
                  className={`rounded-lg px-3.5 py-1.5 text-isi font-semibold no-underline ${
                    x.aktif ? 'bg-jendela-kartu-aktif text-brand-700' : 'text-jendela-abu hover:text-jendela-teks'
                  }`}
                >
                  {x.teks}
                </Link>
              );
            })}
          </nav>
        }
      />
      <SaringKandidat
        lowongan={opsi.map((o) => ({ id: o.id, nama: o.nama }))}
        departemen={departemen.map((d) => ({ id: d.id, nama: d.nama }))}
        periode={laporan}
      />
      {departemenId && (
        <p className="mt-2 text-meta text-tinta-redup">
          Saringan departemen tidak ikut ke Progress rekrutmen. Tautan ke sana membuka tab tanpa saringan.
        </p>
      )}
    </>
  );

  if (!laporan) {
    return (
      <div>
        {kepalaHalaman}
        <Pipeline where={whereLamaran} ringkasan={ringkasan} sp={{ posisi: positionId ?? undefined, departemen: departemenId ?? undefined, tahap: searchParams?.tahap, cari: searchParams?.cari, kandidat: searchParams?.kandidat }} />
      </div>
    );
  }

  return (
    <div>
      {kepalaHalaman}

      {/* Perlu tindakan & Posisi kandidat sekarang pindah ke tab Pipeline (kartu tahap). */}
      <LamaProses
        where={whereLamaran}
        dari={awalPeriode(periode, sekarang)}
        sertakanUji={searchParams?.uji === '1'}
        admin={pengguna.role === UserRole.ADMIN}
        alamat={(uji) => {
          const q = new URLSearchParams({ tampil: 'laporan' });
          if (searchParams?.periode) q.set('periode', searchParams.periode);
          if (positionId) q.set('posisi', positionId);
          if (departemenId) q.set('departemen', departemenId);
          if (uji) q.set('uji', '1');
          return `/hrd?${q.toString()}`;
        }}
        unduh={`/api/hrd/laporan/lama-proses?${new URLSearchParams({
          periode,
          ...(positionId ? { posisi: positionId } : {}),
          ...(departemenId ? { departemen: departemenId } : {}),
          ...(searchParams?.uji === '1' ? { uji: '1' } : {}),
        }).toString()}`}
      />
      {/* ---------------- Keluar dari proses ---------------- */}
      <BagianHalaman judul="Keluar dari proses">
      <div className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
        {ringkasan.keluar.every((k) => k.total === 0) && (
          <p className="m-0 text-isi text-jendela-abu">Belum ada kandidat yang keluar dalam periode ini.</p>
        )}
        {/* Kelompok bernilai 0 dirangkum satu baris, bukan kolom kosong "—". */}
        {ringkasan.keluar.some((k) => k.total === 0) && ringkasan.keluar.some((k) => k.total > 0) && (
          <p className="m-0 mb-3 text-isi text-jendela-samar">
            {ringkasan.keluar.filter((k) => k.total === 0).map((k) => tabLamaranLabel[k.kelompok].text).join(' · ')}: 0
          </p>
        )}
        {/* Kolom sebanyak kelompok yang berisi — satu kelompok tidak meninggalkan dua kolom kosong. */}
        <div
          className={`grid gap-6 ${
            ringkasan.keluar.filter((k) => k.total > 0).length >= 3
              ? 'md:grid-cols-3'
              : ringkasan.keluar.filter((k) => k.total > 0).length === 2
                ? 'md:grid-cols-2'
                : 'max-w-xl'
          }`}
        >
          {ringkasan.keluar.filter((k) => k.total > 0).map((k) => {
            const maks = Math.max(1, ...k.perTahap.map((x) => x.jumlah));
            return (
              <div key={k.kelompok}>
                <p className="m-0 flex items-baseline justify-between gap-2 text-dasar font-semibold text-jendela-teks">
                  {tabLamaranLabel[k.kelompok].text} <span className="tabular-nums">{k.total}</span>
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
      </div>
        <InfoHalaman>
          Penolakan sebelum 20 Oktober 2026 tidak mencatat tahapnya (&ldquo;tahap tidak tercatat&rdquo;).
          {ringkasan.dataUjiDisaring > 0 && ` Data uji/percobaan tidak ikut dihitung (${ringkasan.dataUjiDisaring}).`}
        </InfoHalaman>
      </BagianHalaman>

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

      {/* Contoh 23 November 2026: daftar diberi judul & kegunaan, dan DILIPAT.
          Mencari & menindaklanjuti kandidat tempatnya Progress rekrutmen; daftar
          ini hanya untuk membaca "perjalanan" satu orang (lama tiap tahap). */}
      <BagianHalaman
        judul="Perjalanan per kandidat"
        inti="Lama tiap tahap yang sudah dilalui satu kandidat. Untuk mencari dan menindaklanjuti kandidat, pakai Progress rekrutmen."
      >
        <details className="group">
          <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-lg border border-jendela-garis-isian bg-white px-3.5 py-2 text-isi font-medium text-jendela-teks hover:bg-jendela-panel [&::-webkit-details-marker]:hidden">
            <span aria-hidden className="transition group-open:rotate-90">›</span>
            <span className="group-open:hidden">Tampilkan daftar ({Math.min(BATAS_DAFTAR, totalSesi)} kandidat terbaru)</span>
            <span className="hidden group-open:inline">Sembunyikan daftar</span>
          </summary>
          <KandidatTable baris={baris} totalSesi={totalSesi} batasDaftar={BATAS_DAFTAR} />
        </details>
      </BagianHalaman>
    </div>
  );
}

type Tindakan = { href: string; judul: string; angka: number; sub?: string; mendesak?: number; mendesakTeks?: string };

/**
 * Urutan kartu "Perlu tindakan" (pola halaman 4): yang punya kandidat lewat batas
 * waktu di depan (terbanyak dulu), lalu yang berisi, lalu yang 0. Urutan aslinya
 * dipertahankan di dalam tiap kelompok, supaya letak kartu tidak melompat-lompat.
 */
function urutTindakan(daftar: Tindakan[]): Tindakan[] {
  const kelas = (k: Tindakan) => ((k.mendesak ?? 0) > 0 ? 0 : k.angka > 0 ? 1 : 2);
  return daftar
    .map((k, i) => ({ k, i }))
    .sort((a, b) => kelas(a.k) - kelas(b.k) || (b.k.mendesak ?? 0) - (a.k.mendesak ?? 0) || a.i - b.i)
    .map((x) => x.k);
}
