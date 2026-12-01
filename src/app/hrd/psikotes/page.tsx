import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { KODE_CONTOH } from '@/lib/simulasi-soal';
import { bacaTautanVideo } from '@/lib/video-tautan';
import { videoKosong } from '@/lib/kelengkapan-psikotes';
import { PageHeader } from '../_ui/StatTile';
import SubTabHalaman from '../_ui/SubTabHalaman';
import CaraKerja from '../_ui/CaraKerja';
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
export default async function PsikotesPage(props: { searchParams: Promise<{ tab?: string }> }) {
  const searchParams = await props.searchParams;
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
      {/* Kepala mengikuti mockup H-11 (28 November 2026): satu kalimat; kalimat lama
          (angka psikometri hanya dari dokumen) dan "Mematikan tes…" pindah ke Cara kerja. */}
      <PageHeader
        judul="Psikotes"
        lencana="penyiapan"
        keterangan="Tes yang dipakai, video instruksinya, dan simulasi untuk HRD."
        bantuan={
          <CaraKerja>
            <p>
              Tes, norma, video instruksi, dan simulasi. Angka psikometri hanya dari dokumen HRD atau psikolog —
              aplikasi tidak pernah mengisi yang kosong.
            </p>
            <p>
              {bolehUbah
                ? 'Mematikan tes tidak mengubah link yang sudah dikirim. Setiap perubahan dicatat.'
                : 'Hanya admin yang bisa menyalakan atau mematikan tes.'}
            </p>
          </CaraKerja>
        }
      />
      <div className="mt-4">
        <SubTabHalaman<Tab>
          label="Sub-tab psikotes"
          pola
          aktif={tab}
          butir={[
            {
              kunci: 'tes',
              teks: 'Tes',
              href: '/hrd/psikotes?tab=tes',
              jumlah: tes.length,
            },
            {
              kunci: 'video',
              teks: 'Video instruksi',
              href: '/hrd/psikotes?tab=video',
              ...(kosong > 0 ? { lencana: { teks: `${kosong} kosong`, nada: 'amber' as const } } : {}),
            },
            {
              kunci: 'simulasi',
              teks: 'Simulasi',
              href: '/hrd/psikotes?tab=simulasi',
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
