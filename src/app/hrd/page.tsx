import { AttemptStatus, ResultStatus, SessionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import CreateLinkPanel from './CreateLinkPanel';
import KandidatTable, { type BarisKandidat } from './KandidatTable';
import { PageHeader, StatTile } from './_ui/StatTile';
import { IconJam, IconKandidat, IconPeringatan, IconPeriksa } from './_ui/Icons';

export const dynamic = 'force-dynamic';

const BATAS_DAFTAR = 100;

export default async function HrdDashboardPage() {
  await requireHrd();

  const tests = await prisma.testDefinition.findMany({
    where: { isActive: true },
    orderBy: [{ code: 'asc' }, { version: 'desc' }],
    distinct: ['code'],
    select: { code: true, name: true, durationSeconds: true },
  });

  /**
   * Angka ringkasan dihitung dari SELURUH data, bukan dari 100 sesi yang
   * ditampilkan di bawah — kalau tidak, angkanya akan berhenti tumbuh diam-diam
   * begitu sesi melewati seratus.
   */
  const [totalSesi, sedangDikerjakan, perluReview, skorBermasalah, sessions] = await Promise.all([
    prisma.testSession.count(),
    prisma.testSession.count({ where: { status: SessionStatus.IN_PROGRESS } }),
    prisma.testResult.count({ where: { status: ResultStatus.CALCULATED } }),
    prisma.testResult.count({
      where: {
        status: { in: [ResultStatus.PENDING_CALCULATION, ResultStatus.CALCULATION_FAILED] },
      },
    }),
    prisma.testSession.findMany({
      orderBy: { createdAt: 'desc' },
      take: BATAS_DAFTAR,
      include: {
        candidate: true,
        attempts: {
          orderBy: { sequence: 'asc' },
          include: {
            testDefinition: { select: { code: true, name: true } },
            result: { select: { status: true } },
          },
        },
      },
    }),
  ]);

  // Baris disiapkan di server: penyaringan di browser cukup membaca nilai jadi,
  // tidak perlu menelusuri ulang attempt tiap kali huruf pencarian diketik.
  const baris: BarisKandidat[] = sessions.map((s) => ({
    id: s.id,
    nama: s.candidate?.fullName ?? null,
    email: s.candidate?.email ?? s.invitedEmail ?? null,
    posisi: s.candidate?.positionApplied ?? null,
    status: s.status,
    hiringDecision: s.hiringDecision,
    perluReview: s.attempts.some((a) => a.result?.status === ResultStatus.CALCULATED),
    // Skor dihitung otomatis saat submit, jadi dua status ini berarti ada yang
    // tidak beres — bukan sekadar antrean yang belum digarap.
    skorBermasalah: s.attempts.some(
      (a) =>
        a.result?.status === ResultStatus.PENDING_CALCULATION ||
        a.result?.status === ResultStatus.CALCULATION_FAILED,
    ),
    selesai: s.attempts.filter(
      (a) => a.status !== AttemptStatus.NOT_STARTED && a.status !== AttemptStatus.IN_PROGRESS,
    ).length,
    total: s.attempts.length,
    kode: s.attempts.map((a) => a.testDefinition.code),
    terakhirAktif: s.lastAccessAt?.toISOString() ?? null,
  }));

  return (
    <main className="mx-auto max-w-6xl p-6 lg:p-8">
      <PageHeader
        judul="Kandidat"
        keterangan="Sesi test yang sudah dibuat, beserta progres dan hasilnya."
        aksi={<CreateLinkPanel tests={tests} />}
      />

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Total kandidat"
          nilai={totalSesi}
          keterangan="sejak awal"
          icon={<IconKandidat />}
        />
        <StatTile
          label="Sedang mengerjakan"
          nilai={sedangDikerjakan}
          keterangan="test sedang berjalan"
          icon={<IconJam />}
        />
        <StatTile
          label="Perlu review"
          nilai={perluReview}
          keterangan="hasil menunggu dibaca HRD"
          icon={<IconPeriksa />}
          nada={perluReview > 0 ? 'baik' : 'netral'}
        />
        <StatTile
          label="Skor belum jadi"
          nilai={skorBermasalah}
          keterangan={
            skorBermasalah > 0 ? 'perhitungan gagal — perlu diperiksa' : 'semua sudah terhitung'
          }
          icon={<IconPeringatan />}
          nada={skorBermasalah > 0 ? 'genting' : 'netral'}
        />
      </section>

      <KandidatTable baris={baris} totalSesi={totalSesi} batasDaftar={BATAS_DAFTAR} />
    </main>
  );
}
