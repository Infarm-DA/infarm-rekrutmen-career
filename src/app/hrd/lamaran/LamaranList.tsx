'use client';

/**
 * Halaman Progress rekrutmen (klien). Sejak 30 November 2026 isinya dipecah tanpa mengubah
 * perilaku maupun tampilan:
 *  - state & fungsi: `useLamaranList.tsx` (satu hook, dipanggil di tempat yang sama);
 *  - bagian layar: `BagianKepala.tsx` (bilah tab, kabar, chip, bilah massal), `BagianTabel.tsx`
 *    (tabel & kaki), `JendelaBaris.tsx` (menu ⋯, Detail, Tinjau jawaban/hasil),
 *    `JendelaTindakan.tsx` (jadwal, pindah, kirim, Tidak lolos, Cadangan, massal, …);
 *  - tipe: `tipe-lamaran.ts`; tombol per tab: `aturan-baris.ts`; komponen kecil: `PanelWa.tsx`,
 *    `SelStatus.tsx`, `bantu-baris.tsx`; jendela yang dimuat belakangan: `jendela-dinamis.tsx`.
 * Bagian layar dipanggil sebagai FUNGSI berurutan (bukan komponen), jadi pohon React dan urutan
 * tumpukan jendela (= urutan pengaman Esc) sama persis dengan sebelum dipecah.
 */
import { useLamaranList, type PropsLamaranList } from './useLamaranList';
import { gambarBagianKepala } from './BagianKepala';
import { gambarBagianTabel } from './BagianTabel';
import { gambarJendelaBaris } from './JendelaBaris';
import { gambarJendelaTindakan } from './JendelaTindakan';
import JendelaDaftarHitam from '../_ui/JendelaDaftarHitam';
import { useRouter } from 'next/navigation';
import { DICEK } from './tipe-lamaran';

export type { LamaranItem, LowonganPilihan } from './tipe-lamaran';

export default function LamaranList(props: PropsLamaranList) {
  const k = useLamaranList(props);
  const router = useRouter();
  // Posisi 201 tuple — Perlu dicek & daftar hitam (putaran 4).
  const dicek = k[DICEK];
  return (
    // Jarak antar-blok 14px, seperti mockup Oktober 2026.
    <div className="flex flex-col gap-3.5">
      {gambarBagianKepala(k)}
      {gambarBagianTabel(k)}
      {gambarJendelaBaris(k)}
      {gambarJendelaTindakan(k)}
      {/* Paling akhir = paling atas: bisa dibuka dari dalam Detail kandidat. */}
      {dicek.dhFor && (
        <JendelaDaftarHitam
          lamaranId={dicek.dhFor.lamaranId}
          tutup={() => dicek.setDhFor(null)}
          selesai={() => {
            dicek.setDhFor(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
