import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { PageHeader } from '../_ui/StatTile';
import LowonganManager, { type BarisLowongan } from './LowonganManager';

export const dynamic = 'force-dynamic';

/**
 * Daftar lowongan.
 *
 * Halaman ini ada untuk satu alasan: selama posisi hanya berupa ketikan bebas,
 * "AI Specialist" dan "Ai specialist" terhitung dua lowongan berbeda, dan
 * laporan per lowongan jadi salah tanpa ada yang tahu. Yang dibereskan di sini
 * bukan kerapian tampilan — melainkan angka yang nanti dibaca orang untuk
 * mengambil keputusan.
 */
export default async function LowonganPage() {
  const user = await requireHrd();

  const posisi = await prisma.position.findMany({
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      isActive: true,
      _count: { select: { applications: true, sessions: true } },
    },
  });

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

  const baris: BarisLowongan[] = posisi.map((p) => ({
    id: p.id,
    nama: p.name,
    aktif: p.isActive,
    lamaran: p._count.applications,
    sesi: p._count.sessions,
  }));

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

      <LowonganManager
        baris={baris}
        belumDipetakan={belumDipetakan
          .filter((b) => b.positionApplied)
          .map((b) => ({ teks: b.positionApplied as string, jumlah: b._count._all }))}
        admin={user.role === 'ADMIN'}
      />
    </main>
  );
}
