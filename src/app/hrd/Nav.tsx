'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Menu utama dashboard HRD — pil di bilah atas (mockup Oktober 2026).
 *
 * Dulu sidebar hijau selebar 288px. Mockup memindahkannya ke bilah atas: tabel
 * Progress rekrutmen yang kolomnya tujuh mendapat kembali lebar itu. Ikon menu
 * ikut dibuang — mockup tidak memakainya.
 *
 * ## Satu baris, tidak pernah membungkus (20 Oktober 2026)
 *
 * Bilah atasnya dikunci satu baris setinggi 56px (keputusan HRD, menggantikan
 * bilah yang membungkus dari mockup). Kalau ruangnya tidak cukup, menu
 * BERGULIR MENDATAR di tempatnya — bukan turun ke baris kedua, yang membuat
 * tinggi bilah atas berubah-ubah menurut lebar layar dan mendorong kepala
 * kolom tabel yang menempel di bawahnya.
 *
 * Dua hal yang menjaga menu yang tersembunyi tetap bisa ditemukan:
 *
 * - **Tepi yang memudar** di sisi yang masih punya menu. Bilah gulirnya
 *   disembunyikan (setinggi itu ia menutupi tulisan pil), jadi pudarnya yang
 *   mengatakan "masih ada di sebelah sini".
 * - **Pil yang aktif digulir ke dalam pandangan** saat halaman dibuka. Tanpa
 *   itu, di ponsel "Simulasi psikotes" yang sedang dibuka bisa berada di luar
 *   layar, dan tidak ada satu pun yang terlihat menyala.
 *
 * "Pengguna", "Akun saya", dan "Keluar" tidak ada di sini — ketiganya di menu
 * tarik pada tombol nama (`MenuPengguna`).
 *
 * Daftar menunya disusun di layout (server component) supaya penyaringan
 * berdasarkan peran tetap di server — komponen ini hanya menggambar dan
 * menentukan menu mana yang sedang aktif.
 */

export type NavKey =
  | 'kandidat'
  | 'lamaran'
  | 'jadwal-interview'
  | 'surat'
  | 'pengaturan-lowongan'
  | 'template-pesan'
  | 'psikotes';

export type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  /**
   * Angka di sebelah kanan menu. Hanya dipakai untuk hal yang MENUNTUT
   * tindakan — surat yang gagal terkirim (merah) dan yang menunggu ditinjau HRD
   * (netral, lihat `lencanaNada`). Kalau dipakai juga untuk sekadar jumlah isi,
   * orang berhenti memperhatikannya.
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
   * Warna lencana (UX9, 20 November 2026). Merah HANYA untuk masalah — surat
   * yang gagal berangkat. Pekerjaan yang menunggu (Progress rekrutmen) netral:
   * kalau keduanya merah, merah berhenti berarti "ada yang rusak".
   */
  lencanaNada?: 'masalah' | 'pekerjaan';
  /**
   * Awalan path yang masih dianggap bagian dari menu ini. Dibutuhkan karena
   * halaman rincian punya alamat sendiri: /hrd/sessions/... dan /hrd/results/...
   * tetap berada di bawah menu "Kandidat". Tanpa ini, menu akan terlihat tidak
   * aktif justru saat HRD sedang menelusuri isinya.
   */
  match: string[];
};

/** Lebar pudar di tepi, dalam piksel — cukup untuk separuh huruf pil. */
const PUDAR = 28;

export default function Nav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const [sisa, setSisa] = useState({ kiri: false, kanan: false });

  // Menu yang paling spesifik menang, supaya "/hrd" tidak ikut menyala saat
  // yang dibuka sebenarnya "/hrd/lamaran".
  //
  // "/hrd" (Kandidat) hanya cocok PERSIS (3 Desember 2026): sebagai awalan ia cocok
  // dengan SEMUA alamat /hrd/…, jadi halaman di luar deretan menu — Pengaturan,
  // Pengguna, Akun saya — ikut menyalakan pil Kandidat. Sesi & hasil tetap lewat
  // `match` Kandidat sendiri ('/hrd/sessions', '/hrd/results').
  const aktifMenurutAlamat = items
    .filter((item) => item.match.some((m) => pathname === m || (m !== '/hrd' && pathname.startsWith(`${m}/`))))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  /**
   * T085 (18 November 2026): halaman sesi yang dibuka dari Progress rekrutmen
   * membawa `?dari=lamaran`, dan di sana menu Progress rekrutmen yang menyala,
   * bukan Kandidat. Dibaca di peramban sesudah terpasang (bukan
   * useSearchParams), supaya layout tidak menuntut batas Suspense saat build.
   */
  const [dariLamaran, setDariLamaran] = useState(false);
  useEffect(() => {
    setDariLamaran(new URLSearchParams(window.location.search).get('dari') === 'lamaran');
  }, [pathname]);
  const hrefLamaran = items.find((i) => i.key === 'lamaran')?.href;
  const aktifHref =
    dariLamaran && hrefLamaran && (pathname.startsWith('/hrd/sessions/') || pathname.startsWith('/hrd/results/')) ? hrefLamaran : aktifMenurutAlamat;

  const ukurSisa = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    setSisa({
      kiri: el.scrollLeft > 1,
      kanan: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    ukurSisa();
    window.addEventListener('resize', ukurSisa);
    return () => window.removeEventListener('resize', ukurSisa);
  }, [ukurSisa]);

  useEffect(() => {
    // `inline: 'nearest'` tidak menggeser apa pun kalau pilnya sudah terlihat,
    // dan `block: 'nearest'` mencegah halaman ikut bergulir ke atas.
    navRef.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    ukurSisa();
  }, [aktifHref, ukurSisa]);

  const mask =
    sisa.kiri || sisa.kanan
      ? `linear-gradient(to right, ${sisa.kiri ? `transparent, black ${PUDAR}px` : 'black'}, ${
          sisa.kanan ? `black calc(100% - ${PUDAR}px), transparent` : 'black'
        })`
      : undefined;

  return (
    <nav
      ref={navRef}
      aria-label="Menu utama"
      onScroll={ukurSisa}
      className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
    >
      {items.map((item) => {
        const aktif = item.href === aktifHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={aktif ? 'page' : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 min-[1500px]:px-2.5 text-isi transition ${
              aktif
                ? 'bg-white font-semibold text-brand-800 hover:text-brand-800'
                : 'text-white/90 hover:bg-brand-700 hover:text-white'
            }`}
          >
            {item.label}
            {/* Bukan warna merek: hijau di atas pil hijau tidak terlihat. Merah
                hanya untuk masalah; pekerjaan yang menunggu abu (zinc). Keterangan
                lewat title (diarahkan/disentuh) DAN aria-label (pembaca layar). */}
            {item.lencana ? (
              <span
                className={`shrink-0 rounded-full px-1.5 text-label font-semibold tabular-nums ${
                  item.lencanaNada === 'masalah' ? 'bg-rose-600 text-white' : 'bg-zinc-200 text-zinc-800'
                }`}
                title={`${item.lencana} ${item.lencanaLabel ?? 'perlu ditangani'}`}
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
