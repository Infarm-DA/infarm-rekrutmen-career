import { requireHrd } from '@/lib/guards';
import { PageHeader } from '../_ui/StatTile';
import SubTabHalaman from '../_ui/SubTabHalaman';
import { IconLowongan, IconPerjanjian } from '../_ui/Icons';
import IsiLowongan from '../lowongan/IsiLowongan';
import IsiDokumen from '../screening/IsiDokumen';

export const dynamic = 'force-dynamic';

type Tab = 'lowongan' | 'dokumen';

/**
 * Pengaturan lowongan (20 Oktober 2026, keputusan bagian 9a) — menggabungkan
 * menu "Lowongan" dan "Form screening" (Dokumen & Form).
 *
 * TAHAP H1: KERANGKA SAJA. Isi kedua tab adalah halaman lama apa adanya,
 * dipanggil sebagai komponen (`IsiLowongan`, `IsiDokumen`) — bukan salinan,
 * jadi tidak ada dua layar yang bisa menyimpang. Isi barunya mengikuti mockup
 * `docs/mockup/halaman-penunjang/PL-*` dan dibangun di H2.
 *
 * Alamat lama `/hrd/lowongan` dan `/hrd/screening` DIALIHKAN ke sini lewat
 * `next.config.mjs` — tautannya sudah tersimpan di catatan orang.
 *
 * Tab tinggal di alamat (`?tab=`), dan nilai yang tidak dikenal jatuh ke tab
 * pertama, bukan halaman kosong.
 */
export default async function PengaturanLowonganPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  await requireHrd();
  const tab: Tab = searchParams.tab === 'dokumen' ? 'dokumen' : 'lowongan';

  return (
    <div>
      <PageHeader
        judul="Pengaturan lowongan"
        lencana="penyiapan"
        keterangan="Lowongan beserta rinciannya, dan dokumen yang dikirim ke pelamarnya."
      />
      <div className="mt-4">
        <SubTabHalaman<Tab>
          label="Sub-tab pengaturan lowongan"
          aktif={tab}
          butir={[
            {
              kunci: 'lowongan',
              teks: 'Lowongan',
              href: '/hrd/pengaturan-lowongan?tab=lowongan',
              ikon: <IconLowongan className="h-4 w-4" />,
            },
            {
              kunci: 'dokumen',
              teks: 'Dokumen',
              href: '/hrd/pengaturan-lowongan?tab=dokumen',
              ikon: <IconPerjanjian className="h-4 w-4" />,
            },
          ]}
        />
      </div>
      <div className="mt-6">{tab === 'lowongan' ? <IsiLowongan /> : <IsiDokumen />}</div>
    </div>
  );
}
