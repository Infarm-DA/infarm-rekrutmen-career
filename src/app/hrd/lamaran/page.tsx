import { ApplicationStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { readMailEnv } from '@/lib/env';
import { formatDateTime } from '@/lib/labels';
import LamaranList, { type LamaranItem, type TestOption } from './LamaranList';
import SyncButton from './SyncButton';
import ImporGlints from './ImporGlints';
import TambahManual from './TambahManual';
import { PageHeader } from '../_ui/StatTile';

export const dynamic = 'force-dynamic';

/**
 * Kotak masuk lamaran.
 *
 * Yang diambil otomatis hanya nama & alamat dari header email — isi CV TIDAK
 * dibaca mesin. Bentuk CV terlalu beragam dan sebagian berupa hasil pindai yang
 * bagi komputer cuma gambar; hasil bacaan yang meleset lebih berbahaya daripada
 * tidak membaca sama sekali. CV tetap dibaca manusia.
 */
export default async function LamaranPage() {
  await requireHrd();

  const mailAktif = readMailEnv() !== null;

  const [applications, state, tests] = await Promise.all([
    prisma.application.findMany({
      orderBy: [{ status: 'asc' }, { receivedAt: 'desc' }],
      take: 200,
      include: {
        attachments: {
          select: { id: true, filename: true, sizeBytes: true, imapPartId: true },
        },
        handledBy: { select: { name: true } },
      },
    }),
    prisma.mailSyncState.findUnique({ where: { id: 'default' } }),
    prisma.testDefinition.findMany({
      where: { isActive: true },
      orderBy: [{ code: 'asc' }, { version: 'desc' }],
      distinct: ['code'],
      select: { code: true, name: true },
    }),
  ]);

  // Berapa kali tiap alamat pernah dibuatkan link — dipakai memperingatkan
  // pelamar berulang saat HRD hendak membuat link baru.
  const sudahBerlink = await prisma.application.groupBy({
    by: ['applicantEmail'],
    where: { status: ApplicationStatus.LINKED },
    _count: { _all: true },
  });
  const hitungan = new Map(sudahBerlink.map((r) => [r.applicantEmail, r._count._all ?? 0]));

  const items: LamaranItem[] = applications.map((a) => ({
    id: a.id,
    source: a.source,
    applicantEmail: a.applicantEmail,
    applicantName: a.applicantName,
    phone: a.phone,
    positionApplied: a.positionApplied,
    subject: a.subject,
    sourceUrl: a.sourceUrl,
    receivedAt: a.receivedAt.toISOString(),
    bodyText: a.bodyText,
    status: a.status,
    testSessionId: a.testSessionId,
    note: a.note,
    handledBy: a.handledBy?.name ?? null,
    attachments: a.attachments.map((l) => ({
      id: l.id,
      filename: l.filename,
      sizeBytes: l.sizeBytes,
      // Hanya berkas yang punya alamat bagian MIME yang bisa diambil aplikasi.
      dariEmail: Boolean(l.imapPartId),
    })),
    // Lamaran yang sedang dilihat tidak dihitung sebagai "sebelumnya".
    linkSebelumnya: Math.max(
      0,
      (hitungan.get(a.applicantEmail) ?? 0) - (a.status === ApplicationStatus.LINKED ? 1 : 0),
    ),
  }));

  const baru = items.filter((i) => i.status === 'NEW').length;

  return (
    <main className="mx-auto max-w-6xl p-6 lg:p-8">
      <PageHeader
        judul="Lamaran masuk"
        keterangan={
          state?.lastRunAt
            ? `${baru} belum ditangani dari ${items.length} tercatat · penarikan terakhir ${formatDateTime(state.lastRunAt)}${state.lastError ? ' (gagal)' : ''}`
            : `${baru} belum ditangani dari ${items.length} tercatat.`
        }
        aksi={<SyncButton aktif={mailAktif} />}
      />

      <div className="mt-4 flex flex-wrap items-start gap-3">
        <TambahManual />
        <ImporGlints />
      </div>

      {!mailAktif && (
        <div className="mt-4 rounded border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Pengaturan mailbox belum diisi</p>
          <p className="mt-1">
            Isi <code>IMAP_HOST</code>, <code>IMAP_USER</code>, dan <code>IMAP_PASSWORD</code> di
            environment variable, lalu muat ulang halaman ini. Selama belum diisi, penarikan email
            tidak bisa dijalankan — bagian aplikasi yang lain tetap berfungsi normal.
          </p>
        </div>
      )}

      {state?.lastError && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Penarikan terakhir gagal: {state.lastError}
        </p>
      )}

      <div className="mt-6">
        <LamaranList items={items} tests={tests as TestOption[]} />
      </div>

      <p className="mt-6 text-xs text-slate-400">
        Isi lampiran tidak disimpan di aplikasi — diambil dari mailbox setiap kali diunduh. Karena
        itu <strong>email lamaran jangan dihapus dari webmail</strong>, atau CV-nya ikut hilang.
        Aplikasi tidak pernah menandai email terbaca atau memindahkannya.
      </p>
    </main>
  );
}
