import { requireHrd } from '@/lib/guards';
import { PageHeader } from '../_ui/StatTile';
import { Kartu } from '../_ui/Kartu';
import SubTabHalaman from '../_ui/SubTabHalaman';
import { IconTes, IconUjian, IconKandidat } from '../_ui/Icons';
import IsiTes from '../tes/IsiTes';
import IsiSimulasi from '../simulasi/IsiSimulasi';

export const dynamic = 'force-dynamic';

type Tab = 'tes' | 'video' | 'simulasi';

/**
 * Psikotes (20 Oktober 2026, keputusan bagian 9a) — menggabungkan menu
 * "Test & norma" dan "Simulasi psikotes", ditambah Video instruksi.
 *
 * TAHAP H1: KERANGKA SAJA. Tab Tes dan Simulasi adalah halaman lama apa
 * adanya (`IsiTes`, `IsiSimulasi`); tab Video instruksi belum punya isi.
 * Panel Kelengkapan, ubah sel norma, ganti gambar CFIT, dan tautan video di
 * database mengikuti mockup `PS-*` dan dibangun di tahap berikutnya.
 *
 * Bagian 9a menyebut halaman ini "hanya admin". Itu BELUM diterapkan: kedua
 * halaman lamanya terbuka untuk seluruh HRD, dan tahap ini tidak mengubah izin
 * akses apa pun. Kalau diterapkan, terapkan di sini DAN di route API-nya —
 * menyembunyikan menu bukan pengamanan.
 *
 * Alamat lama `/hrd/tes` dan `/hrd/simulasi` dialihkan ke sini lewat
 * `next.config.mjs`.
 */
export default async function PsikotesPage({ searchParams }: { searchParams: { tab?: string } }) {
  await requireHrd();
  const tab: Tab = searchParams.tab === 'video' || searchParams.tab === 'simulasi' ? searchParams.tab : 'tes';

  return (
    <div>
      <PageHeader
        judul="Psikotes"
        lencana="penyiapan"
        keterangan="Bank soal & norma, video instruksi, dan simulasi pengerjaan tes."
      />
      <div className="mt-4">
        <SubTabHalaman<Tab>
          label="Sub-tab psikotes"
          aktif={tab}
          butir={[
            { kunci: 'tes', teks: 'Tes', href: '/hrd/psikotes?tab=tes', ikon: <IconTes className="h-4 w-4" /> },
            {
              kunci: 'video',
              teks: 'Video instruksi',
              href: '/hrd/psikotes?tab=video',
              ikon: <IconUjian className="h-4 w-4" />,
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
        {tab === 'tes' && <IsiTes />}
        {tab === 'simulasi' && <IsiSimulasi />}
        {tab === 'video' && (
          <Kartu className="p-6 text-isi text-tinta">
            <p className="font-semibold">Pengelolaan video instruksi belum dibangun di layar.</p>
            <p className="mt-1 max-w-baca text-meta text-tinta-redup">
              Untuk sekarang tautan YouTube keenam video masih disimpan di berkas data aplikasi, dan
              mengubahnya menuntut deploy. Tab ini nanti menyimpannya di database supaya bisa diganti
              tanpa deploy.
            </p>
          </Kartu>
        )}
      </div>
    </div>
  );
}
