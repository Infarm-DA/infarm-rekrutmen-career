import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { jumlahPenerimaLink } from '@/lib/kunci-paket-db';
import { LABEL_STATUS_LOWONGAN, statusLowongan, tandaLowonganTutup } from '@/lib/lowongan';
import { lolosCvTanpaJejak, sesiBerjalanLowongan } from '@/lib/lowongan-berjalan';
import { hitungBerjalanPerLowongan } from '@/lib/hitung-tab';
import { paketTahapLowongan } from '@/lib/screening-paket';
import { daftarDepartemen } from '@/lib/departemen-store';
import { Lencana } from '../../_ui/Lencana';
import { susunPustakaDokumen } from '../../screening/pustaka-dokumen';
import RincianLowongan, { type LowonganRinci } from './RincianLowongan';
import KelolaLowongan from './KelolaLowongan';
import { opsiLowongan } from '@/lib/lowongan-pilihan';

export const dynamic = 'force-dynamic';

/** Kolom DATE dibaca sebagai tengah malam UTC; ambil tanggalnya apa adanya. */
function keIsoTanggal(nilai: Date | null): string | null {
  return nilai ? nilai.toISOString().slice(0, 10) : null;
}

/**
 * Kolom yang dibaca halaman ini. Ditulis sebagai konstanta ber-`satisfies` —
 * objek select yang berdiri sendiri tidak diperiksa TypeScript tanpa itu, dan
 * kolom yang hilang dari skema baru ketahuan saat halamannya dibuka.
 *
 * Anggaran gaji IKUT di sini, dan memang hanya di layar HRD seperti ini ia
 * boleh dibaca.
 */
const ISI_RINCIAN = {
  id: true,
  name: true,
  isActive: true,
  // Untuk Hapus (K-L): lowongan yang sudah dipakai tidak bisa dihapus.
  _count: { select: { applications: true, sessions: true } },
  jabatan: true,
  posisi: true,
  departemenId: true,
  openAt: true,
  closeAt: true,
  kuota: true,
  anggaranMin: true,
  anggaranMax: true,
  sowUrl: true,
  naskahId: true,
  modePrescreening: true,
  // Dikirim balik bersama `PAKET` — penjaga dua HRD yang menyunting bersamaan.
  updatedAt: true,
  // Template prescreening WhatsApp lowongan ini — hanya keadaannya yang
  // ditampilkan; ia ditulis di halaman Template pesan.
  templateKiriman: { where: { jenis: 'PRESCREENING_WA', aktif: true }, orderBy: { varian: 'asc' }, select: { isi: true }, take: 1 },
  screeningForms: {
    orderBy: { sequence: 'asc' },
    select: { formId: true, form: { select: { peran: true } } },
  },
  tests: { orderBy: { sequence: 'asc' }, select: { testCode: true } },
  users: {
    orderBy: { nama: 'asc' },
    select: {
      id: true,
      nama: true,
      email: true,
      peran: true,
      isActive: true,
      ikutInterview: true,
      terimaPrescreening: true,
      terimaPsikotes: true,
      terimaUjian: true,
    },
  },
} satisfies Prisma.PositionSelect;

/**
 * Rincian satu lowongan (Tahap H2, 23 Oktober 2026, mockup `PL-Rincian`) —
 * menggantikan jendela Rincian lama DAN tab Pemetaan lowongan.
 *
 * Alamatnya di bawah Pengaturan lowongan, jadi menu bilah atas tetap menyala
 * di sana. Alamat lama `/hrd/lowongan` dialihkan permanen, tapi `/hrd/lowongan/[id]`
 * tidak pernah ada — tidak ada yang perlu dialihkan untuk halaman ini.
 */
export default async function RincianLowonganPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await requireHrd();

  const [p, departemen, pustaka, sesiBerjalan, tanpaJejak, paket, tautanBerlaku, tautanBelumDicabut, semuaLowongan, penerimaLink] = await Promise.all([
    prisma.position.findUnique({ where: { id: params.id }, select: ISI_RINCIAN }),
    daftarDepartemen(),
    susunPustakaDokumen(),
    // Kandidat yang linknya sudah terbit — tidak ikut berubah kalau paket tes
    // diubah, dan itu disebut sebelum Simpan (keputusan HRD 21 Oktober 2026).
    sesiBerjalanLowongan(params.id),
    // P15: kandidat Lolos CV tanpa jejak — mereka yang tabnya ikut berpindah
    // kalau pemetaan diubah. Disebut sebelum Simpan.
    lolosCvTanpaJejak(params.id),
    paketTahapLowongan(params.id),
    // Tautan hasil yang MASIH BISA DIBUKA per user — disebut di penegasan
    // "Nonaktifkan" (H7b): menonaktifkan mencabut semuanya.
    prisma.resultLink.groupBy({
      by: ['positionUserId'],
      where: {
        positionUser: { positionId: params.id },
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      _count: { _all: true },
    }),
    // Izin bagian tiap tautan yang belum dicabut (yang kedaluwarsa ikut) — angka
    // penegasan saat centang "Terima …" dicabut (K1, 22 Oktober 2026). Dihitung
    // di layar dengan `sempitkanIzin()`, aturan yang sama dengan server.
    prisma.resultLink.findMany({
      where: { positionUser: { positionId: params.id }, revokedAt: null },
      select: { positionUserId: true, bagian: true },
    }),
    // Tujuan "Gabungkan" (K-L) — penyaring lowongan ditutup yang sama (M1).
    prisma.position.findMany({
      where: { id: { not: params.id } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, isActive: true, openAt: true, closeAt: true },
    }),
    // Kunci paket psikotes & tes teknis (9i keputusan C) — aturan yang sama dengan route.
    jumlahPenerimaLink(params.id),
  ]);
  if (!p) notFound();
  const jumlahTautan = new Map(tautanBerlaku.map((t) => [t.positionUserId, t._count._all]));
  const bagianTautan = new Map<string, string[][]>();
  for (const t of tautanBelumDicabut) {
    bagianTautan.set(t.positionUserId, [...(bagianTautan.get(t.positionUserId) ?? []), t.bagian]);
  }

  const status = statusLowongan({ aktif: p.isActive, openAt: p.openAt, closeAt: p.closeAt }, new Date());
  const tanda = tandaLowonganTutup(status);
  // Aturan tab yang sama dengan Progress rekrutmen dan kartu lowongan.
  const berjalan =
    (
      await hitungBerjalanPerLowongan(
        [p.id],
        new Map(paket ? [[p.id, paket]] : []),
      )
    ).get(p.id) ?? 0;

  const lowongan: LowonganRinci = {
    id: p.id,
    nama: p.name,
    jabatan: p.jabatan,
    posisi: p.posisi,
    departemenId: p.departemenId,
    openAt: keIsoTanggal(p.openAt),
    closeAt: keIsoTanggal(p.closeAt),
    kuota: p.kuota,
    anggaranMin: p.anggaranMin,
    anggaranMax: p.anggaranMax,
    sowUrl: p.sowUrl,
    naskahId: p.naskahId,
    // Dipisah menurut kolomnya sendiri, bukan dengan mencocokkan ke daftar
    // pilihan: baris yang formnya sudah diarsipkan tidak ada di daftar pilihan
    // mana pun, dan kalau dipisah lewat daftar itu ia jatuh ke kotak yang salah.
    formIds: p.screeningForms.filter((f) => f.form.peran === 'FORM').map((f) => f.formId),
    ujianIds: p.screeningForms.filter((f) => f.form.peran === 'UJIAN').map((f) => f.formId),
    prescreeningIds: p.screeningForms
      .filter((f) => f.form.peran === 'PRESCREENING')
      .map((f) => f.formId),
    testCodes: p.tests.map((t) => t.testCode),
    modePrescreening: p.modePrescreening,
    templatePrescreeningWa: p.templateKiriman[0]?.isi ?? null,
  };

  return (
    <div>
      <nav aria-label="Jejak" className="text-meta text-tinta-redup">
        <Link href="/hrd/pengaturan-lowongan?tab=lowongan" className="hover:text-tinta">
          Pengaturan lowongan
        </Link>{' '}
        / {p.name}
      </nav>
      <h1 className="m-0 mt-1 flex flex-wrap items-center gap-2 font-judul text-judul font-bold text-tinta">
        {p.name}
        <Lencana nada={status === 'BUKA' ? 'hijau' : status === 'LEWAT_TANGGAL' ? 'amber' : 'netral'}>
          {LABEL_STATUS_LOWONGAN[status]}
        </Lencana>
      </h1>
      <p className="mt-1 text-meta text-tinta-redup">
        <Link
          href={`/hrd/lamaran?posisi=${encodeURIComponent(p.id)}`}
          className="font-medium text-brand-700 hover:text-brand-750"
        >
          <span className="tabular-nums">{berjalan}</span> kandidat masih berjalan
        </Link>
        {tanda && berjalan > 0 && (
          <>
            {' '}
            Lowongan ini {tanda.teks === 'lowongan ditutup' ? 'sudah ditutup' : 'lewat tanggal tutupnya'},
            tapi proses mereka tetap jalan. Barisnya di Progress rekrutmen bertanda “{tanda.teks}”.
          </>
        )}
      </p>

      {/* Buka/tutup, Gabungkan, Hapus — pindah dari kartu tab Lowongan (M1b, K-L). */}
      <KelolaLowongan
        id={p.id}
        nama={p.name}
        aktif={p.isActive}
        berjalan={berjalan}
        lamaran={p._count.applications}
        sesi={p._count.sessions}
        admin={user.role === 'ADMIN'}
        daftarLain={opsiLowongan(
          semuaLowongan.map((l) => ({ id: l.id, nama: l.name, aktif: l.isActive, status: statusLowongan({ aktif: l.isActive, openAt: l.openAt, closeAt: l.closeAt }, new Date()) })),
        ).map((l) => ({ id: l.id, nama: l.nama }))}
      />

      <RincianLowongan
        penerimaLink={penerimaLink}
        admin={user.role === 'ADMIN'}
        sesiBerjalan={sesiBerjalan}
        tanpaJejak={tanpaJejak}
        diubahPada={p.updatedAt.toISOString()}
        lowongan={lowongan}
        users={p.users.map((u) => ({
          id: u.id,
          nama: u.nama,
          email: u.email,
          peran: u.peran,
          aktif: u.isActive,
          ikutInterview: u.ikutInterview,
          terimaPrescreening: u.terimaPrescreening,
          terimaPsikotes: u.terimaPsikotes,
          terimaUjian: u.terimaUjian,
          tautanBerlaku: jumlahTautan.get(u.id) ?? 0,
          bagianTautan: bagianTautan.get(u.id) ?? [],
        }))}
        departemen={departemen}
        pilihanNaskah={pustaka.pilihanNaskah}
        pilihanForm={pustaka.pilihanForm}
        pilihanUjian={pustaka.pilihanUjian}
        pilihanPrescreening={pustaka.pilihanPrescreening}
        pilihanTest={pustaka.pilihanTest}
      />
    </div>
  );
}
