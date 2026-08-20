import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { statusLowongan } from '@/lib/lowongan';
import { PageHeader } from '../_ui/StatTile';
import LowonganManager, { type BarisLowongan, type PilihanTest } from './LowonganManager';

export const dynamic = 'force-dynamic';

/** Kolom DATE dibaca sebagai tengah malam UTC; ambil tanggalnya apa adanya. */
function keIsoTanggal(nilai: Date | null): string | null {
  return nilai ? nilai.toISOString().slice(0, 10) : null;
}

/**
 * Daftar lowongan.
 *
 * Halaman ini ada untuk satu alasan: selama posisi hanya berupa ketikan bebas,
 * "AI Specialist" dan "Ai specialist" terhitung dua lowongan berbeda, dan
 * laporan per lowongan jadi salah tanpa ada yang tahu. Yang dibereskan di sini
 * bukan kerapian tampilan — melainkan angka yang nanti dibaca orang untuk
 * mengambil keputusan.
 *
 * Sejak 19 Agustus 2026 halaman ini juga menyimpan RINCIAN tiap lowongan:
 * jenjang jabatan, nama posisi, masa buka, jumlah yang dicari, dan paket tes.
 * Dua bagian alur rekrutmen bergantung padanya — daftar pilihan di form
 * screening, dan pengisian otomatis tes saat link dibuat.
 */
export default async function LowonganPage() {
  const user = await requireHrd();

  const [posisi, definisiTest] = await Promise.all([
    prisma.position.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        isActive: true,
        jabatan: true,
        posisi: true,
        openAt: true,
        closeAt: true,
        kuota: true,
        tests: {
          orderBy: { sequence: 'asc' },
          select: { testCode: true, test: { select: { name: true, isActive: true } } },
        },
        _count: { select: { applications: true, sessions: true } },
      },
    }),
    // Yang dimatikan ikut ditampilkan supaya paket lama tetap terbaca utuh —
    // lihat catatan pada paketLowongan().
    prisma.testDefinition.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: { code: true, name: true, isActive: true, durationSeconds: true },
    }),
  ]);

  // Ketikan bebas yang belum punya lowongan bakunya. Inilah sisa dari masa
  // sebelum daftar ini ada — ditampilkan supaya bisa dibereskan, bukan
  // dibiarkan menumpuk diam-diam di kolom yang tidak pernah dilihat lagi.
  const belumDipetakan = await prisma.application.groupBy({
    by: ['positionApplied'],
    where: { positionId: null, positionApplied: { not: null } },
    _count: { _all: true },
    orderBy: { _count: { positionApplied: 'desc' } },
    take: 50,
  });

  const sekarang = new Date();

  const baris: BarisLowongan[] = posisi.map((p) => ({
    id: p.id,
    nama: p.name,
    aktif: p.isActive,
    lamaran: p._count.applications,
    sesi: p._count.sessions,
    jabatan: p.jabatan,
    posisi: p.posisi,
    openAt: keIsoTanggal(p.openAt),
    closeAt: keIsoTanggal(p.closeAt),
    kuota: p.kuota,
    status: statusLowongan(
      { aktif: p.isActive, openAt: p.openAt, closeAt: p.closeAt },
      sekarang,
    ),
    paket: p.tests.map((t) => ({
      kode: t.testCode,
      nama: t.test.name,
      aktif: t.test.isActive,
    })),
  }));

  const pilihanTest: PilihanTest[] = definisiTest.map((t) => ({
    kode: t.code,
    nama: t.name,
    aktif: t.isActive,
    menit: Math.round(t.durationSeconds / 60),
  }));

  const belumRinci = baris.filter((b) => b.aktif && (!b.jabatan || !b.posisi)).length;

  return (
    <main className="w-full px-6 py-6 lg:px-8">
      <PageHeader
        judul="Lowongan"
        keterangan="Daftar posisi yang dibuka. Dipakai mengelompokkan lamaran dan kandidat."
      />

      <p className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
        Posisi masih boleh diketik bebas saat menangani lamaran — lowongan baru memang muncul kapan
        saja, dan memaksa membuatnya dulu akan membuat halaman lamaran macet di saat paling sibuk.
        Yang dikerjakan aplikasi: ketikan itu dicocokkan ke daftar ini dengan mengabaikan besar-kecil
        huruf dan spasi berlebih, jadi ejaan yang sedikit berbeda jatuh ke baris yang sama.
        Perbedaan yang lebih jauh — <strong>“Staff IT”</strong> dan <strong>“IT Support”</strong>,
        misalnya — tetap jadi dua baris, dan hanya orang yang bisa memutuskan keduanya sama.
        Untuk itulah tombol <strong>Gabungkan</strong>.
      </p>

      {belumRinci > 0 && (
        <p className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{belumRinci} lowongan yang masih dibuka belum dirinci.</strong> Daftar ini
          terbentuk sendiri dari ketikan di subjek email, jadi isinya masih berupa nama gabungan
          seperti “Staff IT”. Memecahnya jadi <strong>jenjang jabatan</strong> + <strong>posisi</strong>{' '}
          tidak bisa dilakukan mesin — hanya orang yang tahu keduanya sama atau bukan. Selama belum
          dirinci, form screening tidak punya daftar pilihan yang bisa ditampilkan ke kandidat.
        </p>
      )}

      <LowonganManager
        baris={baris}
        pilihanTest={pilihanTest}
        belumDipetakan={belumDipetakan
          .filter((b) => b.positionApplied)
          .map((b) => ({ teks: b.positionApplied as string, jumlah: b._count._all }))}
        admin={user.role === 'ADMIN'}
      />
    </main>
  );
}
