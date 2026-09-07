'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  IconAkun,
  IconKandidat,
  IconLamaran,
  IconLowongan,
  IconPerjanjian,
  IconPengguna,
  IconSurat,
  IconTes,
} from './_ui/Icons';

/**
 * Menu sidebar dashboard HRD.
 *
 * Daftar menunya disusun di layout (server component) supaya penyaringan
 * berdasarkan peran tetap di server — komponen ini hanya menggambar dan
 * menentukan menu mana yang sedang aktif.
 */

export type NavKey =
  | 'kandidat'
  | 'lamaran'
  | 'surat'
  | 'lowongan'
  | 'screening'
  | 'tes'
  | 'simulasi'
  | 'pengguna'
  | 'akun';

export type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  /**
   * Angka merah di sebelah kanan menu. Hanya dipakai untuk hal yang MENUNTUT
   * tindakan — sekarang: surat yang gagal terkirim. Kalau dipakai juga untuk
   * sekadar jumlah isi, orang berhenti memperhatikannya.
   */
  lencana?: number;
  /**
   * Apa yang dihitung lencananya, untuk pembaca layar. Wajib diisi kalau
   * `lencana` diisi — angka merah tanpa keterangan tidak bisa dibaca siapa pun
   * yang memakai pembaca layar, dan dulu label ini tertulis "surat belum
   * terkirim" untuk semua menu.
   */
  lencanaLabel?: string;
  /**
   * Awalan path yang masih dianggap bagian dari menu ini. Dibutuhkan karena
   * halaman rincian punya alamat sendiri: /hrd/sessions/... dan /hrd/results/...
   * tetap berada di bawah menu "Kandidat". Tanpa ini, menu akan terlihat tidak
   * aktif justru saat HRD sedang menelusuri isinya.
   */
  match: string[];
};

const ikon: Record<NavKey, (p: { className?: string }) => React.ReactElement> = {
  kandidat: IconKandidat,
  lamaran: IconLamaran,
  surat: IconSurat,
  lowongan: IconLowongan,
  screening: IconPerjanjian,
  tes: IconTes,
  // Ikonnya sama dengan "Test & norma" dengan sengaja: keduanya soal tesnya
  // sendiri, bukan soal orang yang mengerjakannya. Ikon ketiga yang dikarang
  // cuma menambah bentuk baru untuk dihafal tanpa menerangkan apa pun.
  simulasi: IconTes,
  pengguna: IconPengguna,
  akun: IconAkun,
};

export default function Nav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();

  // Menu yang paling spesifik menang, supaya "/hrd" tidak ikut menyala saat
  // yang dibuka sebenarnya "/hrd/pengguna".
  const aktifHref = items
    .filter((item) => item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label="Menu utama" className="space-y-0.5">
      {items.map((item) => {
        const Ikon = ikon[item.key];
        const aktif = item.href === aktifHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={aktif ? 'page' : undefined}
            /* Menu aktif dibalik warnanya jadi ubin putih dengan tulisan hijau
               tua. Di atas latar hijau utama, membedakannya lewat hijau yang
               sedikit lebih tua saja hampir tidak terlihat. */
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              aktif
                ? 'bg-white font-semibold text-brand-700'
                : 'text-white hover:bg-white/15'
            }`}
          >
            <Ikon className={`h-5 w-5 shrink-0 ${aktif ? 'text-brand-600' : 'text-white'}`} />
            <span className="truncate">{item.label}</span>
            {/* Merah, bukan warna merek: ini satu-satunya tempat di sidebar yang
                menuntut tindakan, dan hijau di atas hijau tidak akan terlihat. */}
            {item.lencana ? (
              <span
                className="ml-auto shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white"
                aria-label={`${item.lencana} ${item.lencanaLabel ?? 'perlu ditangani'}`}
              >
                {item.lencana}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
