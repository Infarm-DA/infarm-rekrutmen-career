import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { KODE_CONTOH } from '@/lib/simulasi-soal';
import { bacaTautanVideo } from '@/lib/video-tautan';
import { videoKosong } from '@/lib/kelengkapan-psikotes';
import { PageHeader } from '../_ui/StatTile';
import SubTabHalaman from '../_ui/SubTabHalaman';
import { IconTes, IconUjian, IconKandidat } from '../_ui/Icons';
import IsiTes from '../tes/IsiTes';
import IsiSimulasi from '../simulasi/IsiSimulasi';
import IsiVideo from './IsiVideo';

export const dynamic = 'force-dynamic';

type Tab = 'tes' | 'video' | 'simulasi';

/**
 * Psikotes (keputusan bagian 9a) — menggabungkan "Test & norma" dan
 * "Simulasi psikotes", ditambah Video instruksi. Kerangka H1 (20 Oktober
 * 2026); isi tab Tes & Video dibangun Tahap H4 (25 Oktober 2026).
 *
 * ## Izin (Tahap H4)
 *
 * **Semua HRD boleh MELIHAT** halaman ini dan memakai Simulasi. **MENGUBAH
 * hanya admin**: saklar aktif tes, tautan video, dan norma (halaman
 * `norma/[kode]`, Tahap H5); gambar CFIT menyusul H6 dengan aturan yang sama.
 * Peran dibaca dari hasil guard —
 * `requireHrd()` membaca database, bukan `session.user` — dan route API-nya
 * memakai `getApiAdminUser()`. Menyembunyikan saklar di sini bukan
 * pengamanannya; route-nya yang menolak. Setiap perubahan dicatat di
 * `catatan_pengaturan` beserta siapa dan kapan.
 *
 * Alamat lama `/hrd/tes` dan `/hrd/simulasi` dialihkan permanen (308) ke sini
 * lewat `next.config.mjs`.
 */
export default async function PsikotesPage({ searchParams }: { searchParams: { tab?: string } }) {
  const user = await requireHrd();
  const bolehUbah = user.role === UserRole.ADMIN;
  const tab: Tab = searchParams.tab === 'video' || searchParams.tab === 'simulasi' ? searchParams.tab : 'tes';

  // Angka di bilah sub-tab — jumlah tes, dan video yang belum punya YouTube
  // (aturan yang sama dengan panel Kelengkapan).
  const [tes, tautan] = await Promise.all([
    prisma.testDefinition.findMany({
      where: { code: { notIn: KODE_CONTOH } },
      select: { isActive: true, type: true, scoringMethod: true },
    }),
    bacaTautanVideo(),
  ]);
  const kosong = videoKosong(
    tautan,
    tes.filter((t) => t.isActive),
  ).length;

  return (
    <div>
      <PageHeader
        judul="Psikotes"
        keterangan="Tes, norma, video instruksi, dan simulasi. Angka psikometri hanya dari dokumen HRD atau psikolog — aplikasi tidak pernah mengisi yang kosong."
      />
      <div className="mt-4">
        <SubTabHalaman<Tab>
          label="Sub-tab psikotes"
          aktif={tab}
          butir={[
            {
              kunci: 'tes',
              teks: 'Tes',
              href: '/hrd/psikotes?tab=tes',
              jumlah: tes.length,
              ikon: <IconTes className="h-4 w-4" />,
            },
            {
              kunci: 'video',
              teks: 'Video instruksi',
              href: '/hrd/psikotes?tab=video',
              ikon: <IconUjian className="h-4 w-4" />,
              ...(kosong > 0 ? { lencana: { teks: `${kosong} kosong`, nada: 'amber' as const } } : {}),
            },
            {
              kunci: 'simulasi',
              teks: 'Simulasi',
              href: '/hrd/psikotes?tab=simulasi',
              ikon: <IconKandidat className="h-4 w-4" />,
            },
          ]}
        />
      </div>
      <div className="mt-6">
        {tab === 'tes' && <IsiTes bolehUbah={bolehUbah} />}
        {tab === 'video' && <IsiVideo bolehUbah={bolehUbah} />}
        {tab === 'simulasi' && <IsiSimulasi />}
      </div>
    </div>
  );
}
