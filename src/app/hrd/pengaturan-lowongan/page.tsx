import { requireHrd } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { KUERI_LOWONGAN_DIBUKA } from '@/lib/lowongan-pilihan';
import { PageHeader } from '../_ui/StatTile';
import SubTabHalaman from '../_ui/SubTabHalaman';
import { IconLowongan, IconPerjanjian } from '../_ui/Icons';
import IsiLowongan, { CaraKerjaLowongan } from '../lowongan/IsiLowongan';
import IsiDokumen, { CaraKerjaDokumen } from '../screening/IsiDokumen';

export const dynamic = 'force-dynamic';

type Tab = 'lowongan' | 'dokumen';

/**
 * Pengaturan lowongan (20 Oktober 2026, keputusan bagian 9a) — menggabungkan
 * menu "Lowongan" dan "Form screening" (Dokumen & Form).
 *
 * TAHAP H2 (23 Oktober 2026): isi kedua tab mengikuti mockup
 * `docs/mockup/halaman-penunjang/PL-*`. `IsiLowongan` dan `IsiDokumen` tidak
 * menggambar judulnya sendiri lagi — h1 halaman ini satu-satunya. Pengaturan
 * satu lowongan ada di `/hrd/pengaturan-lowongan/[id]` (Rincian lowongan),
 * yang menggantikan jendela Rincian lama dan tab Pemetaan lowongan.
 *
 * Alamat lama `/hrd/lowongan` dan `/hrd/screening` DIALIHKAN PERMANEN (308)
 * ke sini lewat `next.config.mjs` — tautannya sudah tersimpan di catatan orang.
 *
 * Tab tinggal di alamat (`?tab=`), dan nilai yang tidak dikenal jatuh ke tab
 * pertama, bukan halaman kosong.
 */
export default async function PengaturanLowonganPage({
  searchParams,
}: {
  searchParams: { tab?: string; jenis?: string };
}) {
  const user = await requireHrd();
  const tab: Tab = searchParams.tab === 'dokumen' ? 'dokumen' : 'lowongan';

  // Angka pada tab: lowongan seluruhnya, dan dokumen = keluarga prescreening,
  // tes teknis, dan formulir data diri yang belum diarsipkan (SoW pustaka
  // tidak dihitung — ia tersembunyi dari tampilan utama).
  const [jumlahLowongan, jumlahDokumen] = await Promise.all([
    // Angka tab = lowongan yang DIBUKA (M1); yang ditutup ada di balik "Tampilkan".
    prisma.position.count({ where: KUERI_LOWONGAN_DIBUKA }),
    prisma.screeningForm.count({ where: { akarId: null, arsipPada: null } }),
  ]);

  return (
    <div>
      <PageHeader
        judul="Pengaturan lowongan"
        lencana="penyiapan"
        keterangan="Lowongan beserta rinciannya, dan dokumen yang dikirim ke pelamarnya."
        bantuan={
          tab === 'lowongan' ? (
            <CaraKerjaLowongan admin={user.role === 'ADMIN'} />
          ) : (
            <CaraKerjaDokumen />
          )
        }
      />
      <div className="mt-4">
        <SubTabHalaman<Tab>
          label="Sub-tab pengaturan lowongan"
          aktif={tab}
          butir={[
            {
              kunci: 'lowongan',
              teks: 'Lowongan',
              jumlah: jumlahLowongan,
              href: '/hrd/pengaturan-lowongan?tab=lowongan',
              ikon: <IconLowongan className="h-4 w-4" />,
            },
            {
              kunci: 'dokumen',
              teks: 'Dokumen',
              jumlah: jumlahDokumen,
              href: '/hrd/pengaturan-lowongan?tab=dokumen',
              ikon: <IconPerjanjian className="h-4 w-4" />,
            },
          ]}
        />
      </div>
      <div className="mt-4">{tab === 'lowongan' ? <IsiLowongan /> : <IsiDokumen jenis={searchParams.jenis} />}</div>
    </div>
  );
}
